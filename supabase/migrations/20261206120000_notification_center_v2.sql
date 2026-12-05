create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

begin;

create table public.notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  event_created boolean not null default true,
  event_invited boolean not null default true,
  event_cancelled boolean not null default true,
  event_deleted boolean not null default true,
  account_connected boolean not null default true,
  account_disconnected boolean not null default true,
  preferences_updated boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.notification_preferences enable row level security;

create policy "notification_preferences_select_own" on public.notification_preferences
  for select to authenticated using (auth.uid() = user_id);

create policy "notification_preferences_insert_own" on public.notification_preferences
  for insert to authenticated with check (auth.uid() = user_id);

create policy "notification_preferences_update_own" on public.notification_preferences
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

revoke all on table public.notification_preferences from anon;
revoke delete on table public.notification_preferences from authenticated;

create or replace function public.should_notify(target_user_id uuid, notification_type text, notification_source text)
returns boolean
language sql
stable
set search_path = public
as $$
  select coalesce(
    (
      select case notification_type
        when 'event_created' then p.event_created
        when 'event_invited' then p.event_invited
        when 'event_cancelled' then p.event_cancelled
        when 'event_deleted' then p.event_deleted
        when 'account_connected' then p.account_connected
        when 'account_disconnected' then p.account_disconnected
        when 'preferences_updated' then p.preferences_updated
        else true
      end
      from public.notification_preferences p
      where p.user_id = target_user_id
    ),
    true
  )
$$;

revoke execute on function public.should_notify(uuid, text, text) from public, anon, authenticated;

create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  action text not null check (action in (
    'event_created',
    'event_updated',
    'event_deleted',
    'note_created',
    'note_updated',
    'note_deleted',
    'account_connected',
    'account_disconnected',
    'preferences_updated',
    'notification_preferences_updated'
  )),
  title text not null,
  details text,
  entity_id uuid,
  created_at timestamptz not null default now()
);

create index activity_log_user_created_idx on public.activity_log (user_id, created_at desc);

alter table public.activity_log enable row level security;

create policy "activity_log_select_own" on public.activity_log
  for select to authenticated using (auth.uid() = user_id);

revoke all on table public.activity_log from anon;
revoke insert, update, delete on table public.activity_log from authenticated;

create or replace function public.log_activity(target_user_id uuid, activity text, activity_title text, activity_details text, activity_entity_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = target_user_id) then
    return;
  end if;

  insert into public.activity_log (user_id, action, title, details, entity_id)
  values (target_user_id, activity, coalesce(nullif(trim(activity_title), ''), 'Untitled'), nullif(trim(activity_details), ''), activity_entity_id);
end;
$$;

revoke execute on function public.log_activity(uuid, text, text, text, uuid) from public, anon, authenticated;

create or replace function public.log_calendar_event_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' and new.google_account_id is null then
    perform public.log_activity(new.user_id, 'event_created', new.title, new.location, new.id);
  elsif tg_op = 'UPDATE' and new.google_account_id is null and (
    new.title is distinct from old.title
    or new.start_at is distinct from old.start_at
    or new.end_at is distinct from old.end_at
    or new.location is distinct from old.location
    or new.description is distinct from old.description
  ) then
    perform public.log_activity(new.user_id, 'event_updated', new.title, new.location, new.id);
  elsif tg_op = 'DELETE' and old.google_account_id is null then
    perform public.log_activity(old.user_id, 'event_deleted', old.title, old.location, null);
  end if;

  return coalesce(new, old);
end;
$$;

create trigger calendar_events_log_activity
  after insert or update or delete on public.calendar_events
  for each row execute function public.log_calendar_event_activity();

create or replace function public.log_note_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(new.user_id, 'note_created', new.title, null, new.id);
  elsif tg_op = 'UPDATE' and (new.title is distinct from old.title or new.content is distinct from old.content) then
    perform public.log_activity(new.user_id, 'note_updated', new.title, null, new.id);
  elsif tg_op = 'DELETE' then
    perform public.log_activity(old.user_id, 'note_deleted', old.title, null, null);
  end if;

  return coalesce(new, old);
end;
$$;

create trigger notes_log_activity
  after insert or update or delete on public.notes
  for each row execute function public.log_note_activity();

create or replace function public.log_google_account_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(new.user_id, 'account_connected', 'Google account connected', new.email, new.id);
  else
    perform public.log_activity(old.user_id, 'account_disconnected', 'Google account disconnected', old.email, null);
  end if;

  return coalesce(new, old);
end;
$$;

create trigger google_accounts_log_activity
  after insert or delete on public.google_accounts
  for each row execute function public.log_google_account_activity();

create or replace function public.log_settings_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.preferences is distinct from old.preferences then
    perform public.log_activity(new.user_id, 'preferences_updated', 'Preferences updated', null, null);
  end if;

  return new;
end;
$$;

create trigger settings_log_activity
  after update on public.settings
  for each row execute function public.log_settings_activity();

create or replace function public.log_notification_preferences_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.log_activity(new.user_id, 'notification_preferences_updated', 'Notification settings updated', null, null);
  return new;
end;
$$;

create trigger notification_preferences_log_activity
  after insert or update on public.notification_preferences
  for each row execute function public.log_notification_preferences_activity();

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'project_url') then
    perform vault.create_secret('https://piqouitlhtmlnvyzvftd.supabase.co', 'project_url');
  end if;

  if not exists (select 1 from vault.secrets where name = 'cron_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'cron_secret');
  end if;
end;
$$;

create or replace function public.verify_cron_secret(candidate text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    candidate = (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret'),
    false
  )
$$;

revoke execute on function public.verify_cron_secret(text) from public, anon, authenticated;
grant execute on function public.verify_cron_secret(text) to service_role;

select cron.unschedule(jobid) from cron.job where jobname = 'google-sync-all';

select cron.schedule(
  'google-sync-all',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/google-sync-all',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  ) as request_id;
  $$
);

commit;
