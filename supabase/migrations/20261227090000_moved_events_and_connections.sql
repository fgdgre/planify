begin;

alter table public.calendar_events add column response_status text;

alter table public.google_accounts add column reconnect_needed_at timestamptz;
grant select (reconnect_needed_at) on table public.google_accounts to authenticated;

alter table public.notifications
  drop constraint notifications_type_check,
  add constraint notifications_type_check check (type in (
    'event_created',
    'event_invited',
    'event_moved',
    'event_cancelled',
    'event_deleted',
    'event_reminder',
    'account_connected',
    'account_disconnected',
    'account_reconnect',
    'preferences_updated'
  )),
  add column all_day boolean not null default false,
  add column previous_start_at timestamptz;

update public.notifications n
set all_day = true
from public.calendar_events e
where e.id = n.calendar_event_id and e.all_day;

alter table public.notification_preferences
  add column event_moved boolean not null default true,
  add column account_reconnect boolean not null default true;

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
        when 'event_moved' then p.event_moved
        when 'event_cancelled' then p.event_cancelled
        when 'event_deleted' then p.event_deleted
        when 'account_connected' then p.account_connected
        when 'account_disconnected' then p.account_disconnected
        when 'account_reconnect' then p.account_reconnect
        when 'preferences_updated' then p.preferences_updated
        else true
      end
      from public.notification_preferences p
      where p.user_id = target_user_id
    ),
    true
  )
$$;

alter table public.telegram_links
  drop constraint telegram_links_notification_types_check,
  alter column notification_types set default '{event_created,event_invited,event_moved,event_cancelled,account_reconnect}',
  add constraint telegram_links_notification_types_check check (
    cardinality(notification_types) <= 9
    and notification_types <@ array[
      'event_created',
      'event_invited',
      'event_moved',
      'event_cancelled',
      'event_deleted',
      'account_connected',
      'account_disconnected',
      'account_reconnect',
      'preferences_updated'
    ]
  );

update public.telegram_links
set notification_types = notification_types || '{event_moved}'
where 'event_cancelled' = any (notification_types);

update public.telegram_links
set notification_types = notification_types || '{account_reconnect}'
where cardinality(notification_types) > 0;

create or replace function public.enforce_max_google_accounts()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if exists (
    select 1 from public.google_accounts a
    where a.user_id = new.user_id and a.google_user_id = new.google_user_id
  ) then
    return new;
  end if;

  if (select count(*) from public.google_accounts a where a.user_id = new.user_id and a.is_active) >= 3 then
    raise exception 'Max 3 Google accounts allowed for this user';
  end if;

  return new;
end;
$$;

create function public.notify_google_account_reconnect()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.should_notify(new.user_id, 'account_reconnect', 'app') then
    return null;
  end if;

  insert into public.notifications (user_id, type, source, title, description, author_name, author_email)
  values (
    new.user_id,
    'account_reconnect',
    'app',
    'Connect your Google account again',
    new.email,
    coalesce(nullif(trim(new.display_name), ''), split_part(new.email, '@', 1)),
    new.email
  );

  return null;
end;
$$;

revoke execute on function public.notify_google_account_reconnect() from public, anon, authenticated;

create trigger google_accounts_notify_reconnect
  after update of reconnect_needed_at on public.google_accounts
  for each row
  when (old.reconnect_needed_at is null and new.reconnect_needed_at is not null)
  execute function public.notify_google_account_reconnect();

create function public.complete_event_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  event public.calendar_events;
begin
  select e.* into event
  from public.calendar_events e
  where e.id = new.calendar_event_id and e.user_id = new.user_id;

  if not found then
    return new;
  end if;

  if event.response_status = 'declined' and new.type in ('event_created', 'event_invited', 'event_moved', 'event_cancelled') then
    return null;
  end if;

  new.all_day := event.all_day;
  return new;
end;
$$;

revoke execute on function public.complete_event_notification() from public, anon, authenticated;

create trigger notifications_complete_event
  before insert on public.notifications
  for each row
  when (new.calendar_event_id is not null)
  execute function public.complete_event_notification();

create or replace function public.notify_calendar_event_deleted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  event_author_name text;
  event_author_email text;
begin
  if old.google_account_id is not null then
    return old;
  end if;

  if not exists (select 1 from public.profiles p where p.id = old.user_id) then
    return old;
  end if;

  if not public.should_notify(old.user_id, 'event_deleted', 'app') then
    return old;
  end if;

  select pa.author_name, pa.author_email into event_author_name, event_author_email
  from public.profile_author(old.user_id) pa;

  insert into public.notifications (
    user_id, type, source, title, description, author_name, author_email, calendar_event_id, event_start_at, all_day
  )
  values (
    old.user_id,
    'event_deleted',
    'app',
    coalesce(nullif(trim(old.title), ''), 'Untitled event'),
    nullif(trim(old.location), ''),
    coalesce(event_author_name, split_part(event_author_email, '@', 1)),
    event_author_email,
    null,
    old.start_at,
    old.all_day
  );

  return old;
end;
$$;

create function public.notify_calendar_events_moved()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  event_row record;
begin
  for event_row in
    with moved as (
      select n.*, o.start_at as old_start_at, s.recurrence_rule
      from updated_events n
      join previous_events o on o.id = n.id
      join public.google_accounts a on a.id = n.google_account_id
      left join public.calendar_event_series s
        on s.google_account_id = n.google_account_id
        and s.calendar_id = n.calendar_id
        and s.recurring_event_id = n.recurring_event_id
      where n.status <> 'cancelled'
        and o.status <> 'cancelled'
        and n.response_status is distinct from 'declined'
        and (n.start_at <> o.start_at or n.all_day <> o.all_day)
        and greatest(n.start_at, o.start_at) >= now()
        and lower(coalesce(n.organizer_email, n.creator_email, a.email)) <> lower(a.email)
    ),
    ranked as (
      select
        m.*,
        count(*) over series as series_size,
        row_number() over (series order by (m.start_at < now()), m.start_at, m.id) as series_position
      from moved m
      window series as (
        partition by m.google_account_id, m.calendar_id, coalesce(m.recurring_event_id, m.id::text)
      )
    )
    select r.* from ranked r where r.series_position = 1 order by r.start_at, r.id
  loop
    if not public.should_notify(event_row.user_id, 'event_moved', 'google') then
      continue;
    end if;

    insert into public.notifications (
      user_id, type, source, title, description, author_name, author_email, calendar_event_id, event_start_at,
      previous_start_at, recurring_event_id, recurrence_rule, occurrence_count
    )
    values (
      event_row.user_id,
      'event_moved',
      'google',
      coalesce(nullif(trim(event_row.title), ''), 'Untitled event'),
      nullif(trim(event_row.location), ''),
      coalesce(event_row.organizer_name, split_part(coalesce(event_row.organizer_email, event_row.creator_email), '@', 1)),
      coalesce(event_row.organizer_email, event_row.creator_email),
      event_row.id,
      event_row.start_at,
      event_row.old_start_at,
      event_row.recurring_event_id,
      event_row.recurrence_rule,
      case when event_row.recurring_event_id is not null then event_row.series_size end
    );
  end loop;

  return null;
end;
$$;

revoke execute on function public.notify_calendar_events_moved() from public, anon, authenticated;

create trigger calendar_events_notify_moved
  after update on public.calendar_events
  referencing old table as previous_events new table as updated_events
  for each statement
  execute function public.notify_calendar_events_moved();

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
      public.account_label(settings.preferences, google_accounts.id, google_accounts.display_name) as account_name,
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
      and calendar_events.response_status is distinct from 'declined'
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
  previous_start_at timestamptz,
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
    notifications.previous_start_at,
    notifications.all_day,
    notifications.occurrence_count,
    settings.preferences ->> 'timeZone',
    telegram_links.message_details,
    public.account_label(settings.preferences, google_accounts.id, google_accounts.display_name),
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

create function private.can_restore_deleted(target_user_id uuid, before jsonb)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_array_length(before -> 'notes'), 0) > 0
    or exists (
      select 1
      from jsonb_populate_recordset(null::public.calendar_events, coalesce(before -> 'events', '[]'::jsonb)) e
      where e.google_account_id is null
        or exists (select 1 from public.google_accounts a where a.id = e.google_account_id and a.user_id = target_user_id)
    )
$$;

revoke all on function private.can_restore_deleted(uuid, jsonb) from public, anon, authenticated, service_role;

create or replace function public.restore_change(entry_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  undo private.activity_undo;
  restored boolean := true;
begin
  if private.is_assistant_request() then
    owner_id := private.changing_assistant_user();
  end if;

  select u.* into undo
  from private.activity_undo u
  where u.activity_id = entry_id
    and u.user_id = owner_id
    and u.created_at > now() - interval '30 days'
    and (not private.is_assistant_request() or u.client_id = private.assistant_client_id())
  for update;

  if not found then
    return 'not_found';
  end if;

  if undo.kind = 'deleted' and not private.can_restore_deleted(owner_id, undo.before) then
    return 'account_gone';
  end if;

  perform set_config('planify.restoring', 'on', true);

  if undo.kind = 'deleted' then
    delete from private.activity_undo u where u.activity_id = entry_id;
    perform private.restore_deleted(owner_id, undo.before);
  elsif undo.kind = 'updated' then
    restored := private.restore_updated(owner_id, undo.before);
  else
    restored := private.restore_links(owner_id, undo.before);
  end if;

  perform set_config('planify.restoring', '', true);

  if not restored then
    return 'gone';
  end if;

  delete from private.activity_undo u where u.activity_id = entry_id;
  update public.activity_log a set restored_at = now(), restorable_until = null where a.id = entry_id;

  return 'restored';
end;
$$;

commit;
