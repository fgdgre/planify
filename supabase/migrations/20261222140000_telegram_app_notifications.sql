begin;

alter table public.telegram_links
  add column notification_types text[] not null default '{event_created,event_invited,event_cancelled}'
  constraint telegram_links_notification_types_check check (
    cardinality(notification_types) <= 7
    and notification_types <@ array[
      'event_created',
      'event_invited',
      'event_cancelled',
      'event_deleted',
      'account_connected',
      'account_disconnected',
      'preferences_updated'
    ]
  );

create table public.telegram_deliveries (
  notification_id uuid primary key references public.notifications(id) on delete cascade,
  sent_at timestamptz not null default now()
);

alter table public.telegram_deliveries enable row level security;

revoke all on table public.telegram_deliveries from anon, authenticated;
grant all on table public.telegram_deliveries to service_role;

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
  message_details text[]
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
    telegram_links.message_details
  from public.telegram_links
  inner join public.notifications on notifications.user_id = telegram_links.user_id
  left join public.calendar_events on calendar_events.id = notifications.calendar_event_id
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
