begin;

create table public.telegram_links (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  chat_id bigint unique,
  telegram_username text,
  lead_minutes smallint[] not null default '{15}' check (
    cardinality(lead_minutes) between 1 and 3
    and lead_minutes <@ array[5, 10, 15, 30, 60]::smallint[]
  ),
  link_token_hash text unique,
  link_token_expires_at timestamptz,
  linked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint telegram_links_linked_shape check ((chat_id is null) = (linked_at is null)),
  constraint telegram_links_token_shape check ((link_token_hash is null) = (link_token_expires_at is null))
);

alter table public.telegram_links enable row level security;

revoke all on table public.telegram_links from anon, authenticated;
grant all on table public.telegram_links to service_role;

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'event_created',
  'event_invited',
  'event_cancelled',
  'event_deleted',
  'account_connected',
  'account_disconnected',
  'preferences_updated',
  'event_reminder'
));

alter table public.notifications add column reminder_lead_minutes smallint;
alter table public.notifications add constraint notifications_reminder_lead_check
  check ((type = 'event_reminder') = (reminder_lead_minutes is not null));

create unique index notifications_event_reminder_once_idx
  on public.notifications (calendar_event_id, event_start_at, reminder_lead_minutes)
  where type = 'event_reminder';

create or replace function public.due_event_reminders(max_rows integer default 200)
returns table (
  event_id uuid,
  user_id uuid,
  chat_id bigint,
  lead_minutes smallint,
  title text,
  start_at timestamptz,
  end_at timestamptz,
  meeting_url text,
  location text,
  time_zone text,
  note_title text,
  note_text text
)
language sql
stable
set search_path = ''
as $$
  select due.*
  from (
    select distinct on (calendar_events.id)
      calendar_events.id as event_id,
      calendar_events.user_id,
      telegram_links.chat_id,
      reminder.lead_minutes,
      calendar_events.title,
      calendar_events.start_at,
      calendar_events.end_at,
      calendar_events.meeting_url,
      calendar_events.location,
      settings.preferences ->> 'timeZone' as time_zone,
      first_note.title as note_title,
      first_note.content_text as note_text
    from public.calendar_events
    inner join public.telegram_links on telegram_links.user_id = calendar_events.user_id
    cross join lateral unnest(telegram_links.lead_minutes) as reminder(lead_minutes)
    left join public.settings on settings.user_id = calendar_events.user_id
    left join lateral (
      select notes.title, notes.content_text
      from public.note_events
      inner join public.notes on notes.id = note_events.note_id
      where note_events.calendar_event_id = calendar_events.id
      order by note_events.created_at, note_events.id
      limit 1
    ) as first_note on true
    where calendar_events.status != 'cancelled'
      and calendar_events.all_day = false
      and telegram_links.chat_id is not null
      and calendar_events.start_at >= current_timestamp
      and current_timestamp + make_interval(mins => reminder.lead_minutes) >= calendar_events.start_at
      and not exists (
        select 1 from public.notifications
        where notifications.calendar_event_id = calendar_events.id
          and notifications.type = 'event_reminder'
          and notifications.event_start_at = calendar_events.start_at
          and notifications.reminder_lead_minutes <= reminder.lead_minutes
      )
    order by calendar_events.id, reminder.lead_minutes
  ) as due
  order by due.start_at
  limit max_rows
$$;

revoke execute on function public.due_event_reminders(integer) from public, anon, authenticated;
grant execute on function public.due_event_reminders(integer) to service_role;

create or replace function public.claim_telegram_link(token_hash text, telegram_chat_id bigint, username text)
returns table (user_id uuid, lead_minutes smallint[])
language plpgsql
set search_path = ''
as $$
declare
  target uuid;
begin
  select telegram_links.user_id into target
  from public.telegram_links
  where telegram_links.link_token_hash = token_hash
    and telegram_links.link_token_expires_at > now()
  for update;

  if target is null then
    return;
  end if;

  delete from public.telegram_links
  where telegram_links.chat_id = telegram_chat_id
    and telegram_links.user_id <> target;

  return query
  update public.telegram_links
  set chat_id = telegram_chat_id,
      telegram_username = username,
      linked_at = now(),
      link_token_hash = null,
      link_token_expires_at = null
  where telegram_links.user_id = target
  returning telegram_links.user_id, telegram_links.lead_minutes;
end;
$$;

revoke execute on function public.claim_telegram_link(text, bigint, text) from public, anon, authenticated;
grant execute on function public.claim_telegram_link(text, bigint, text) to service_role;

commit;

select cron.unschedule(jobid) from cron.job where jobname = 'telegram-remind';

select cron.schedule(
  'telegram-remind',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/telegram-remind',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  ) as request_id;
  $$
);
