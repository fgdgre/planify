begin;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

create or replace function private.is_assistant_request()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'client_id', '') <> '';
$$;

create or replace function private.request_may_read()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not private.is_assistant_request() or exists (
    select 1
    from auth.sessions s
    where s.id = nullif(auth.jwt() ->> 'session_id', '')::uuid
      and s.user_id = auth.uid()
      and s.oauth_client_id::text = auth.jwt() ->> 'client_id'
      and (s.not_after is null or s.not_after > now())
  );
$$;

revoke all on function private.is_assistant_request(), private.request_may_read() from public;
grant execute on function private.is_assistant_request(), private.request_may_read() to authenticated, service_role;

do $$
declare
  target text;
  readable constant text[] := array['calendar_events', 'google_accounts', 'note_events', 'notes', 'settings'];
begin
  for target in
    select c.relname
    from pg_class c
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r', 'p')
  loop
    if target = any (readable) then
      execute format(
        'create policy assistants_read_while_connected on public.%I as restrictive for select to authenticated using ((select private.request_may_read()))',
        target
      );
      execute format(
        'create policy assistants_never_insert on public.%I as restrictive for insert to authenticated with check (not (select private.is_assistant_request()))',
        target
      );
      execute format(
        'create policy assistants_never_update on public.%I as restrictive for update to authenticated using (not (select private.is_assistant_request()))',
        target
      );
      execute format(
        'create policy assistants_never_delete on public.%I as restrictive for delete to authenticated using (not (select private.is_assistant_request()))',
        target
      );
    else
      execute format(
        'create policy assistants_have_no_access on public.%I as restrictive for all to authenticated using (not (select private.is_assistant_request()))',
        target
      );
    end if;
  end loop;
end;
$$;

create or replace function public.dismiss_cancelled_event(target_event_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  removed integer;
begin
  if private.is_assistant_request() then
    raise exception 'assistants cannot change events' using errcode = 'insufficient_privilege';
  end if;

  delete from public.calendar_events e
  where e.id = target_event_id
    and e.user_id = auth.uid()
    and e.status = 'cancelled';

  get diagnostics removed = row_count;
  return removed > 0;
end;
$$;

commit;
