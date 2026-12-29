begin;

alter table public.calendar_events
  add column priority text check (priority in ('low', 'normal', 'high'));

alter table public.notifications
  add column priority text check (priority in ('low', 'normal', 'high'));

create function public.event_priority(preferences jsonb, account_id uuid, own_priority text)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    own_priority,
    (
      select chosen from (select preferences #>> array['priorities', coalesce(account_id::text, 'internal')] as chosen) saved
      where chosen in ('low', 'normal', 'high')
    ),
    'normal'
  )
$$;

revoke execute on function public.event_priority(jsonb, uuid, text) from public, anon;
grant execute on function public.event_priority(jsonb, uuid, text) to authenticated, service_role;

create table private.event_priorities (
  user_id uuid not null references public.profiles (id) on delete cascade,
  google_user_id text not null,
  calendar_id text not null,
  google_event_id text not null,
  priority text not null check (priority in ('low', 'normal', 'high')),
  primary key (user_id, google_user_id, calendar_id, google_event_id)
);

alter table private.event_priorities enable row level security;
revoke all on private.event_priorities from public, anon, authenticated, service_role;

create function private.apply_saved_priority()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select p.priority into new.priority
  from private.event_priorities p
  join public.google_accounts a on a.google_user_id = p.google_user_id
  where a.id = new.google_account_id
    and p.user_id = new.user_id
    and p.calendar_id = new.calendar_id
    and p.google_event_id in (new.external_event_id, new.recurring_event_id)
  order by p.google_event_id = new.external_event_id desc
  limit 1;

  return new;
end;
$$;

revoke all on function private.apply_saved_priority() from public, anon, authenticated, service_role;

create trigger calendar_events_apply_saved_priority
  before insert on public.calendar_events
  for each row
  when (new.google_account_id is not null and new.priority is null)
  execute function private.apply_saved_priority();

create function public.set_event_priority(target_event_id uuid, new_priority text, whole_series boolean default false)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.calendar_events;
  google_person text;
  changed_ids uuid[];
begin
  if private.is_assistant_request() then
    raise exception 'assistants cannot change priorities' using errcode = 'insufficient_privilege';
  end if;

  select e.* into target
  from public.calendar_events e
  where e.id = target_event_id and e.user_id = auth.uid();

  if not found then
    return 0;
  end if;

  whole_series := whole_series and target.recurring_event_id is not null;

  select array_agg(e.id) into changed_ids
  from public.calendar_events e
  where e.user_id = target.user_id
    and (
      e.id = target.id
      or (
        whole_series
        and e.recurring_event_id = target.recurring_event_id
        and e.google_account_id is not distinct from target.google_account_id
        and e.calendar_id is not distinct from target.calendar_id
      )
    );

  if target.google_account_id is not null then
    select a.google_user_id into google_person from public.google_accounts a where a.id = target.google_account_id;

    delete from private.event_priorities p
    where p.user_id = target.user_id
      and p.google_user_id = google_person
      and p.calendar_id = target.calendar_id
      and (
        p.google_event_id = target.external_event_id
        or (whole_series and p.google_event_id = target.recurring_event_id)
        or (whole_series and p.google_event_id in (select e.external_event_id from public.calendar_events e where e.id = any (changed_ids)))
      );

    if new_priority is not null then
      insert into private.event_priorities (user_id, google_user_id, calendar_id, google_event_id, priority)
      values (
        target.user_id, google_person, target.calendar_id,
        case when whole_series then target.recurring_event_id else target.external_event_id end,
        new_priority
      );
    end if;
  end if;

  update public.calendar_events e
  set priority = new_priority
  where e.id = any (changed_ids) and e.priority is distinct from new_priority;

  return cardinality(changed_ids);
end;
$$;

revoke all on function public.set_event_priority(uuid, text, boolean) from public, anon;
grant execute on function public.set_event_priority(uuid, text, boolean) to authenticated;

create or replace function public.complete_event_notification()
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
  new.priority := public.event_priority(
    (select s.preferences from public.settings s where s.user_id = new.user_id), event.google_account_id, event.priority
  );
  return new;
end;
$$;

create or replace function private.restore_deleted(target_user_id uuid, before jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  link record;
begin
  insert into public.calendar_events (
    id, user_id, google_account_id, calendar_id, external_event_id, title, description, location, start_at, end_at, all_day,
    status, organizer_email, creator_email, html_link, etag, updated_at_google, synced_at, is_internal, organizer_name,
    meeting_url, recurring_event_id, priority
  )
  select
    e.id, target_user_id, e.google_account_id, e.calendar_id, e.external_event_id, e.title, e.description, e.location, e.start_at, e.end_at, e.all_day,
    e.status, e.organizer_email, e.creator_email, e.html_link, e.etag, e.updated_at_google, e.synced_at, e.is_internal, e.organizer_name,
    e.meeting_url, e.recurring_event_id, e.priority
  from jsonb_populate_recordset(null::public.calendar_events, before -> 'events') e
  where e.google_account_id is null
    or exists (select 1 from public.google_accounts a where a.id = e.google_account_id and a.user_id = target_user_id)
  on conflict do nothing;

  insert into public.notes (id, user_id, title, content, created_at, updated_at)
  select n.id, target_user_id, n.title, n.content, n.created_at, n.updated_at
  from jsonb_populate_recordset(null::public.notes, before -> 'notes') n
  on conflict do nothing;

  for link in
    select l.note_id, l.calendar_event_id
    from jsonb_to_recordset(before -> 'links') as l (note_id uuid, calendar_event_id uuid)
  loop
    if exists (select 1 from public.notes n where n.id = link.note_id and n.user_id = target_user_id)
      and exists (select 1 from public.calendar_events e where e.id = link.calendar_event_id and e.user_id = target_user_id)
    then
      insert into public.note_events (note_id, calendar_event_id, user_id)
      values (link.note_id, link.calendar_event_id, target_user_id)
      on conflict (note_id, calendar_event_id) do nothing;
    else
      update private.activity_undo u
      set before = jsonb_set(u.before, '{links}', (u.before -> 'links') || jsonb_build_array(to_jsonb(link)))
      where u.user_id = target_user_id
        and u.kind = 'deleted'
        and (
          u.before -> 'notes' @> jsonb_build_array(jsonb_build_object('id', link.note_id))
          or u.before -> 'events' @> jsonb_build_array(jsonb_build_object('id', link.calendar_event_id))
        )
        and not u.before -> 'links' @> jsonb_build_array(to_jsonb(link));
    end if;
  end loop;
end;
$$;

create or replace function private.restore_updated(target_user_id uuid, before jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  touched integer;
  total integer := 0;
begin
  update public.calendar_events e
  set title = o.title, description = o.description, location = o.location,
      start_at = o.start_at, end_at = o.end_at, all_day = o.all_day, priority = o.priority
  from jsonb_populate_recordset(null::public.calendar_events, coalesce(before -> 'events', '[]'::jsonb)) o
  where e.id = o.id and e.user_id = target_user_id and e.is_internal;
  get diagnostics touched = row_count;
  total := total + touched;

  update public.notes n
  set title = o.title, content = o.content, updated_at = now()
  from jsonb_populate_recordset(null::public.notes, coalesce(before -> 'notes', '[]'::jsonb)) o
  where n.id = o.id and n.user_id = target_user_id;
  get diagnostics touched = row_count;
  total := total + touched;

  return total > 0;
end;
$$;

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
  account_email text,
  priority text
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
      google_accounts.email as account_email,
      public.event_priority(settings.preferences, calendar_events.google_account_id, calendar_events.priority) as priority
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

revoke all on function public.due_event_reminders(integer) from public, anon, authenticated;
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
  previous_start_at timestamptz,
  all_day boolean,
  occurrence_count integer,
  time_zone text,
  message_details text[],
  account_name text,
  account_email text,
  priority text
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
    google_accounts.email,
    notifications.priority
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

revoke all on function public.due_telegram_notifications(integer) from public, anon, authenticated;
grant execute on function public.due_telegram_notifications(integer) to service_role;

drop function public.due_browser_reminders(integer);

create function public.due_browser_reminders(max_rows integer default 500)
returns table (
  link_id uuid,
  endpoint text,
  p256dh text,
  auth text,
  event_id uuid,
  lead_minutes smallint,
  title text,
  start_at timestamptz,
  meeting_url text,
  location text,
  time_zone text,
  clock text,
  account_name text,
  message_details text[],
  priority text
)
language sql
stable
set search_path = ''
as $$
  select due.*
  from (
    select distinct on (b.id, e.id)
      b.id as link_id,
      b.endpoint,
      b.p256dh,
      b.auth,
      e.id as event_id,
      reminder.lead_minutes,
      e.title,
      e.start_at,
      e.meeting_url,
      e.location,
      s.preferences ->> 'timeZone' as time_zone,
      s.preferences ->> 'clock' as clock,
      public.account_label(s.preferences, a.id, a.display_name) as account_name,
      coalesce(t.message_details, '{account_name,account_email,location,meeting,notes}') as message_details,
      public.event_priority(s.preferences, e.google_account_id, e.priority) as priority
    from public.browser_links b
    left join public.telegram_links t on t.user_id = b.user_id
    cross join lateral unnest(coalesce(t.lead_minutes, '{15}'::smallint[])) as reminder(lead_minutes)
    inner join public.calendar_events e on e.user_id = b.user_id
    left join public.settings s on s.user_id = b.user_id
    left join public.google_accounts a on a.id = e.google_account_id
    where e.status <> 'cancelled'
      and e.response_status is distinct from 'declined'
      and not e.all_day
      and e.start_at >= now()
      and e.start_at <= now() + make_interval(mins => reminder.lead_minutes)
      and not exists (
        select 1 from public.browser_reminders r
        where r.link_id = b.id
          and r.event_id = e.id
          and r.event_start_at = e.start_at
          and r.lead_minutes <= reminder.lead_minutes
      )
    order by b.id, e.id, reminder.lead_minutes
  ) as due
  order by due.start_at
  limit max_rows
$$;

revoke all on function public.due_browser_reminders(integer) from public, anon, authenticated;
grant execute on function public.due_browser_reminders(integer) to service_role;

drop function public.due_browser_news(integer);

create function public.due_browser_news(max_rows integer default 500)
returns table (
  link_id uuid,
  endpoint text,
  p256dh text,
  auth text,
  notification_id uuid,
  type text,
  title text,
  description text,
  event_id uuid,
  start_at timestamptz,
  previous_start_at timestamptz,
  all_day boolean,
  occurrence_count integer,
  time_zone text,
  clock text,
  priority text
)
language sql
stable
set search_path = ''
as $$
  select
    b.id,
    b.endpoint,
    b.p256dh,
    b.auth,
    n.id,
    n.type,
    n.title,
    n.description,
    n.calendar_event_id,
    n.event_start_at,
    n.previous_start_at,
    n.all_day,
    n.occurrence_count,
    s.preferences ->> 'timeZone',
    s.preferences ->> 'clock',
    n.priority
  from public.browser_links b
  left join public.browser_settings c on c.user_id = b.user_id
  inner join public.notifications n on n.user_id = b.user_id
  left join public.settings s on s.user_id = b.user_id
  where n.type = any (coalesce(c.notification_types, '{event_created,event_invited,event_moved,event_cancelled,account_reconnect}'))
    and n.read_at is null
    and n.created_at >= greatest(b.created_at, now() - interval '1 hour')
    and not exists (
      select 1 from public.browser_news d
      where d.link_id = b.id and d.notification_id = n.id
    )
  order by n.created_at, n.id
  limit max_rows
$$;

revoke all on function public.due_browser_news(integer) from public, anon, authenticated;
grant execute on function public.due_browser_news(integer) to service_role;

drop function public.filter_events(text, text, uuid, boolean, text, boolean, text, timestamptz, timestamptz, integer);

create function public.filter_events(
  term text default null,
  person text default null,
  account uuid default null,
  own_events boolean default false,
  answer text default null,
  has_note boolean default null,
  kind text default null,
  from_time timestamptz default null,
  to_time timestamptz default null,
  max_rows integer default 300,
  importance text default null
)
returns setof public.calendar_events
language sql
stable
set search_path = ''
as $$
  select e.*
  from public.calendar_events e
  where e.user_id = (select auth.uid())
    and (filter_events.account is null or e.google_account_id = filter_events.account)
    and (not own_events or e.is_internal)
    and (answer is null or e.response_status = answer)
    and (has_note is null or has_note = exists (select 1 from public.note_events n where n.calendar_event_id = e.id))
    and (kind is null
      or (kind = 'call' and e.meeting_url is not null)
      or (kind = 'repeats' and e.recurring_event_id is not null)
      or (kind = 'all_day' and e.all_day)
      or (kind = 'cancelled' and e.status = 'cancelled'))
    and (importance is null or importance = public.event_priority(
      (select s.preferences from public.settings s where s.user_id = (select auth.uid())), e.google_account_id, e.priority
    ))
    and (from_time is null or e.end_at >= from_time)
    and (to_time is null or e.start_at <= to_time)
    and (person is null or e.id in (select p.event_id from private.people_in_events() p where p.email = lower(filter_events.person)))
    and (
      private.has_text(term, e.title, e.description, e.location)
      or e.id in (select p.event_id from private.people_in_events() p where private.has_text(term, p.name, p.email))
    )
  order by abs(extract(epoch from e.start_at - now()))
  limit least(greatest(max_rows, 1), 500);
$$;

revoke all on function public.filter_events(text, text, uuid, boolean, text, boolean, text, timestamptz, timestamptz, integer, text) from public, anon;
grant execute on function public.filter_events(text, text, uuid, boolean, text, boolean, text, timestamptz, timestamptz, integer, text) to authenticated;

create or replace function public.event_filter_options()
returns jsonb
language sql
stable
set search_path = ''
as $$
  with mine as (
    select e.*, exists (select 1 from public.note_events n where n.calendar_event_id = e.id) as has_note,
      public.event_priority(
        (select s.preferences from public.settings s where s.user_id = (select auth.uid())), e.google_account_id, e.priority
      ) as importance
    from public.calendar_events e
    where e.user_id = (select auth.uid())
  ), people as (
    select p.email, max(p.name) as name, count(*) as total
    from private.people_in_events() p
    group by p.email
    order by total desc, p.email
    limit 100
  )
  select jsonb_build_object(
    'people', (select coalesce(jsonb_agg(jsonb_build_object('email', email, 'name', name, 'total', total) order by total desc, email), '[]') from people),
    'accounts', (select coalesce(jsonb_object_agg(id, total), '{}') from (select google_account_id as id, count(*) as total from mine where google_account_id is not null group by 1) a),
    'own', (select count(*) from mine where is_internal),
    'answers', (select coalesce(jsonb_object_agg(response_status, total), '{}') from (select response_status, count(*) as total from mine where response_status is not null group by 1) r),
    'priorities', (select coalesce(jsonb_object_agg(importance, total), '{}') from (select importance, count(*) as total from mine group by 1) i),
    'with_note', (select count(*) from mine where has_note),
    'without_note', (select count(*) from mine where not has_note),
    'call', (select count(*) from mine where meeting_url is not null),
    'repeats', (select count(*) from mine where recurring_event_id is not null),
    'all_day', (select count(*) from mine where all_day),
    'cancelled', (select count(*) from mine where status = 'cancelled')
  );
$$;

commit;
