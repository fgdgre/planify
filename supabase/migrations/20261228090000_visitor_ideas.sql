begin;

create table public.visitor_ideas (
  id uuid primary key default gen_random_uuid(),
  message text not null check (char_length(message) <= 2000 and char_length(btrim(message, E' \t\r\n')) > 0),
  status text not null default 'new' check (status in ('new', 'read', 'done')),
  created_at timestamptz not null default now()
);

create index visitor_ideas_created_idx on public.visitor_ideas (created_at desc);

alter table public.visitor_ideas enable row level security;

revoke all on table public.visitor_ideas from anon, authenticated;
grant insert (message) on table public.visitor_ideas to anon;

create policy visitors_add_ideas on public.visitor_ideas
  for insert to anon with check (true);

create policy assistants_have_no_access on public.visitor_ideas
  as restrictive for all to authenticated
  using (not (select private.is_assistant_request()))
  with check (not (select private.is_assistant_request()));

create or replace function private.limit_visitor_ideas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('visitor_ideas'));

  if (select count(*) from public.visitor_ideas where created_at > now() - interval '1 hour') >= 20 then
    raise exception 'visitor_ideas_limit' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function private.limit_visitor_ideas() from public, anon, authenticated;

create trigger visitor_ideas_limit
  before insert on public.visitor_ideas
  for each row execute function private.limit_visitor_ideas();

commit;
