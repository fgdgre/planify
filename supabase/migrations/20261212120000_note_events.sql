begin;

create table public.note_events (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.notes(id) on delete cascade,
  calendar_event_id uuid not null references public.calendar_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (note_id, calendar_event_id)
);

create index note_events_event_idx on public.note_events (calendar_event_id);
create index note_events_user_idx on public.note_events (user_id);

alter table public.note_events enable row level security;

create policy "note_events_select_own" on public.note_events
  for select to authenticated using (auth.uid() = user_id);

create policy "note_events_insert_own" on public.note_events
  for insert to authenticated with check (
    auth.uid() = user_id
    and exists (select 1 from public.notes n where n.id = note_id and n.user_id = auth.uid())
    and exists (select 1 from public.calendar_events e where e.id = calendar_event_id and e.user_id = auth.uid())
  );

create policy "note_events_delete_own" on public.note_events
  for delete to authenticated using (auth.uid() = user_id);

revoke all on table public.note_events from anon;
revoke update on table public.note_events from authenticated;

insert into public.note_events (note_id, calendar_event_id, user_id)
select id, calendar_event_id, user_id
from public.notes
where calendar_event_id is not null;

alter table public.notes drop column calendar_event_id;

commit;
