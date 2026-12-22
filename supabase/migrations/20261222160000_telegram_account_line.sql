begin;

alter table public.telegram_links drop constraint telegram_links_message_details_check;

update public.telegram_links
set message_details = '{account_name,account_email}'::text[] || message_details;

alter table public.telegram_links
  alter column message_details set default '{account_name,account_email,location,meeting,notes}',
  add constraint telegram_links_message_details_check check (
    cardinality(message_details) <= 6
    and message_details <@ array['account_name', 'account_email', 'location', 'meeting', 'organizer', 'notes']
  );

drop function public.due_event_reminders(integer);

create function public.due_event_reminders(max_rows integer default 200)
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
  note_content text,
  organizer text,
  message_details text[],
  account_name text,
  account_email text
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
      first_note.content as note_content,
      coalesce(nullif(btrim(calendar_events.organizer_name), ''), calendar_events.organizer_email, calendar_events.creator_email) as organizer,
      telegram_links.message_details,
      coalesce(
        nullif(btrim(settings.preferences #>> array['accountNames', google_accounts.id::text]), ''),
        nullif(btrim(google_accounts.display_name), '')
      ) as account_name,
      google_accounts.email as account_email
    from public.calendar_events
    inner join public.telegram_links on telegram_links.user_id = calendar_events.user_id
    cross join lateral unnest(telegram_links.lead_minutes) as reminder(lead_minutes)
    left join public.settings on settings.user_id = calendar_events.user_id
    left join public.google_accounts on google_accounts.id = calendar_events.google_account_id
    left join lateral (
      select notes.title, notes.content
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

drop function public.due_telegram_notifications(integer);

create function public.due_telegram_notifications(max_rows integer default 500)
returns table (
  notification_id uuid,
  user_id uuid,
  chat_id bigint,
  type text,
  title text,
  description text,
  author text,
  event_id uuid,
  start_at timestamptz,
  all_day boolean,
  occurrence_count integer,
  time_zone text,
  message_details text[],
  account_name text,
  account_email text
)
language sql
stable
set search_path = ''
as $$
  select
    notifications.id,
    notifications.user_id,
    telegram_links.chat_id,
    notifications.type,
    notifications.title,
    notifications.description,
    coalesce(nullif(btrim(notifications.author_name), ''), notifications.author_email),
    notifications.calendar_event_id,
    notifications.event_start_at,
    coalesce(calendar_events.all_day, false),
    notifications.occurrence_count,
    settings.preferences ->> 'timeZone',
    telegram_links.message_details,
    coalesce(
      nullif(btrim(settings.preferences #>> array['accountNames', google_accounts.id::text]), ''),
      nullif(btrim(google_accounts.display_name), '')
    ),
    google_accounts.email
  from public.telegram_links
  inner join public.notifications on notifications.user_id = telegram_links.user_id
  left join public.calendar_events on calendar_events.id = notifications.calendar_event_id
  left join public.google_accounts on google_accounts.id = calendar_events.google_account_id
  left join public.settings on settings.user_id = telegram_links.user_id
  where telegram_links.chat_id is not null
    and notifications.type = any (telegram_links.notification_types)
    and notifications.read_at is null
    and notifications.created_at >= telegram_links.linked_at
    and notifications.created_at >= current_timestamp - interval '1 hour'
    and not exists (
      select 1 from public.telegram_deliveries
      where telegram_deliveries.notification_id = notifications.id
    )
  order by notifications.created_at, notifications.id
  limit max_rows
$$;

revoke execute on function public.due_telegram_notifications(integer) from public, anon, authenticated;
grant execute on function public.due_telegram_notifications(integer) to service_role;

commit;
