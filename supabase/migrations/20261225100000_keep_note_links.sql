begin;

create table private.remembered_note_links (
  note_id uuid not null references public.notes (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  google_user_id text not null,
  calendar_id text not null,
  external_event_id text not null,
  created_at timestamptz not null default now(),
  primary key (note_id, google_user_id, calendar_id, external_event_id)
);

create index remembered_note_links_event_idx
  on private.remembered_note_links (user_id, google_user_id, calendar_id, external_event_id);

alter table private.remembered_note_links enable row level security;
revoke all on private.remembered_note_links from public, anon, authenticated, service_role;

create function private.remember_note_links()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = old.user_id) then
    return old;
  end if;

  insert into private.remembered_note_links (note_id, user_id, google_user_id, calendar_id, external_event_id)
  select l.note_id, old.user_id, old.google_user_id, e.calendar_id, e.external_event_id
  from public.calendar_events e
  join public.note_events l on l.calendar_event_id = e.id
  where e.google_account_id = old.id
    and e.user_id = old.user_id
    and e.calendar_id is not null
    and e.external_event_id is not null
  on conflict do nothing;

  return old;
end;
$$;

create function private.restore_note_links()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  with found as (
    delete from private.remembered_note_links r
    using inserted_events e
    join public.google_accounts a on a.id = e.google_account_id
    where r.user_id = e.user_id
      and r.google_user_id = a.google_user_id
      and r.calendar_id = e.calendar_id
      and r.external_event_id = e.external_event_id
    returning r.note_id, r.user_id, e.id as event_id
  )
  insert into public.note_events (note_id, calendar_event_id, user_id)
  select f.note_id, f.event_id, f.user_id
  from found f
  on conflict (note_id, calendar_event_id) do nothing;

  return null;
end;
$$;

revoke all on function private.remember_note_links() from public, anon, authenticated, service_role;
revoke all on function private.restore_note_links() from public, anon, authenticated, service_role;

create trigger google_accounts_remember_note_links
  before delete on public.google_accounts
  for each row execute function private.remember_note_links();

create trigger calendar_events_restore_note_links
  after insert on public.calendar_events
  referencing new table as inserted_events
  for each statement execute function private.restore_note_links();

commit;
