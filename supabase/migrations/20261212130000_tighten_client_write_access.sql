begin;

revoke all on table public.google_accounts from anon;
revoke insert, update on table public.google_accounts from authenticated;

drop policy "google_accounts_manage_own" on public.google_accounts;

create policy "google_accounts_select_own" on public.google_accounts
  for select to authenticated using (auth.uid() = user_id);

create policy "google_accounts_delete_own" on public.google_accounts
  for delete to authenticated using (auth.uid() = user_id);

revoke all on table public.google_calendars from anon, authenticated;
grant select on table public.google_calendars to authenticated;

drop policy "google_calendars_manage_own" on public.google_calendars;

create policy "google_calendars_select_own" on public.google_calendars
  for select to authenticated using (auth.uid() = user_id);

revoke all on table public.calendar_events from anon;

drop policy "calendar_events_manage_own" on public.calendar_events;
drop policy "Users can read their own events" on public.calendar_events;

create policy "calendar_events_select_own" on public.calendar_events
  for select to authenticated using (auth.uid() = user_id);

create policy "calendar_events_insert_internal" on public.calendar_events
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and is_internal = true
    and google_account_id is null
    and calendar_id is null
    and external_event_id is null
  );

create policy "calendar_events_update_internal" on public.calendar_events
  for update to authenticated
  using (auth.uid() = user_id and is_internal = true)
  with check (
    auth.uid() = user_id
    and is_internal = true
    and google_account_id is null
    and calendar_id is null
    and external_event_id is null
  );

create policy "calendar_events_delete_internal" on public.calendar_events
  for delete to authenticated
  using (auth.uid() = user_id and is_internal = true);

revoke all on table public.notes from anon;
revoke all on table public.profiles from anon;
revoke all on table public.settings from anon;

commit;
