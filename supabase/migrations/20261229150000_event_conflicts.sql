begin;

create table public.event_conflicts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  first_key text not null,
  second_key text not null,
  gaps integer[] not null,
  kept_at timestamptz,
  seen_at timestamptz not null default now(),
  primary key (user_id, first_key, second_key)
);

alter table public.event_conflicts enable row level security;
revoke all on table public.event_conflicts from public, anon, authenticated;
grant select on table public.event_conflicts to authenticated;

create policy event_conflicts_select_own on public.event_conflicts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy assistants_have_no_access on public.event_conflicts
  as restrictive for all to authenticated using (not (select private.is_assistant_request()));

create table private.conflict_checks (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  changed_at timestamptz not null default now(),
  is_quiet boolean not null default false
);

alter table private.conflict_checks enable row level security;
revoke all on table private.conflict_checks from public, anon, authenticated, service_role;

alter table public.notifications
  drop constraint notifications_type_check,
  add constraint notifications_type_check check (type in (
    'event_created',
    'event_invited',
    'event_moved',
    'event_cancelled',
    'event_deleted',
    'event_conflict',
    'event_reminder',
    'account_connected',
    'account_disconnected',
    'account_reconnect',
    'preferences_updated'
  )),
  add column conflict text;

alter table public.notification_preferences
  add column event_conflict boolean not null default true;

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
        when 'event_conflict' then p.event_conflict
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
  alter column notification_types set default '{event_created,event_invited,event_moved,event_cancelled,event_conflict,account_reconnect}',
  add constraint telegram_links_notification_types_check check (
    cardinality(notification_types) <= 10
    and notification_types <@ array[
      'event_created',
      'event_invited',
      'event_moved',
      'event_cancelled',
      'event_deleted',
      'event_conflict',
      'account_connected',
      'account_disconnected',
      'account_reconnect',
      'preferences_updated'
    ]
  );

alter table public.browser_settings
  drop constraint browser_settings_notification_types_check,
  add constraint browser_settings_notification_types_check check (
    cardinality(notification_types) <= 10
    and notification_types <@ array[
      'event_created',
      'event_invited',
      'event_moved',
      'event_cancelled',
      'event_deleted',
      'event_conflict',
      'account_connected',
      'account_disconnected',
      'account_reconnect',
      'preferences_updated'
    ]
  );

update public.telegram_links
set notification_types = notification_types || '{event_conflict}'
where 'event_moved' = any (notification_types);

update public.browser_settings
set notification_types = notification_types || '{event_conflict}'
where 'event_moved' = any (notification_types);

create function private.conflict_key(event public.calendar_events)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(event.ical_uid, event.recurring_event_id, event.id::text)
$$;

create function private.current_conflicts(target_user_id uuid)
returns table (first_key text, second_key text, gap integer, first_id uuid, second_id uuid, shared_from timestamptz)
language sql
stable
set search_path = ''
as $$
  with busy as materialized (
    select e.id, private.conflict_key(e) collate "C" as key, e.start_at, e.end_at, e.response_status is not distinct from 'accepted' as is_accepted
    from public.calendar_events e
    where e.user_id = target_user_id
      and e.end_at > now()
      and not e.all_day
      and e.status <> 'cancelled'
      and e.response_status is distinct from 'declined'
  )
  select distinct on (a.key, b.key, gap)
    a.key, b.key, extract(epoch from b.start_at - a.start_at)::integer as gap, a.id, b.id, greatest(a.start_at, b.start_at)
  from busy a
  join busy b on a.key < b.key
    and least(a.end_at, b.end_at) - greatest(a.start_at, b.start_at) >= interval '1 minute'
  order by a.key, b.key, gap, greatest(a.start_at, b.start_at), a.is_accepted desc, b.is_accepted desc, a.id, b.id
$$;

create function private.priority_rank(priority text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select array_position(array['low', 'normal', 'high'], priority)
$$;

create function private.answer_in_words(is_own boolean, answer text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when is_own then 'own event'
    when answer = 'accepted' then 'you said yes'
    when answer = 'tentative' then 'you said maybe'
    else 'no answer yet'
  end
$$;

create function private.waits_for_conflict_check(target_user_id uuid, notification_type text, notified_at timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select notification_type in ('event_created', 'event_invited', 'event_moved')
    and notified_at > now() - interval '10 minutes'
    and exists (select 1 from private.conflict_checks c where c.user_id = target_user_id)
$$;

create function private.notify_conflict(target_user_id uuid, first_id uuid, second_id uuid, shared_from timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved jsonb := (select s.preferences from public.settings s where s.user_id = target_user_id);
  pair record;
  keep record;
  other record;
  names text;
  advice text;
  news record;
  concerned record;
  clashing record;
begin
  for pair in
    select
      e.id,
      private.conflict_key(e) as key,
      e.start_at,
      left(coalesce(nullif(btrim(e.title), ''), 'Untitled event'), 80) as title,
      e.google_account_id is null as is_own,
      coalesce(e.response_status, 'accepted') as answer,
      public.event_priority(saved, e.google_account_id, e.priority) as priority
    from public.calendar_events e
    where e.id in (first_id, second_id)
    order by private.priority_rank(public.event_priority(saved, e.google_account_id, e.priority)) desc,
      coalesce(e.response_status, 'accepted') = 'accepted' desc,
      e.google_account_id is null desc,
      e.start_at, e.id
  loop
    if keep is null then
      keep := pair;
    else
      other := pair;
    end if;
  end loop;

  if other is null then
    return;
  end if;

  select n.id, private.conflict_key(e) as key into news
  from public.notifications n
  join public.calendar_events e on e.id = n.calendar_event_id
  where n.user_id = target_user_id
    and n.type in ('event_created', 'event_invited', 'event_moved')
    and n.read_at is null
    and n.created_at > now() - interval '15 minutes'
    and private.conflict_key(e) in (keep.key, other.key)
    and not exists (select 1 from public.telegram_deliveries d where d.notification_id = n.id)
    and not exists (select 1 from public.browser_news d where d.notification_id = n.id)
  order by n.created_at desc, e.start_at desc, n.id
  limit 1;

  if news.id is not null then
    if news.key = keep.key then
      concerned := keep;
      clashing := other;
    else
      concerned := other;
      clashing := keep;
    end if;

    advice := format('Overlaps "%s" (%s)', clashing.title, private.answer_in_words(clashing.is_own, clashing.answer)) || case
      when keep.priority = other.priority then '. Both have the same priority.'
      when concerned.id = keep.id then '. This one has the higher priority.'
      else ', which has the higher priority.'
    end;

    update public.notifications n
    set conflict = concat_ws(E'\n', n.conflict, advice)
    where n.id = news.id;
    return;
  end if;

  select string_agg(part.title, ' and ' order by part.start_at, part.title) into names
  from (values (keep.title, keep.start_at), (other.title, other.start_at)) as part (title, start_at);

  if keep.answer = 'accepted' and other.answer = 'accepted' and not keep.is_own and not other.is_own then
    advice := 'You said yes to both.';
  elsif keep.is_own and other.is_own then
    advice := 'Both are your own events.';
  else
    select string_agg(
      case
        when part.is_own then format('"%s" is your own event.', part.title)
        when part.answer = 'accepted' then format('You said yes to "%s".', part.title)
        when part.answer = 'tentative' then format('You said maybe to "%s".', part.title)
        else format('"%s" still waits for your answer.', part.title)
      end,
      ' ' order by part.is_own desc, part.answer = 'accepted' desc, part.start_at, part.title
    ) into advice
    from (values (keep.title, keep.is_own, keep.answer, keep.start_at), (other.title, other.is_own, other.answer, other.start_at)) as part (title, is_own, answer, start_at);
  end if;

  advice := advice || case
    when keep.priority = other.priority then ' Both have the same priority.'
    else format(' Keep "%s", it has the higher priority.', keep.title)
  end;

  select advice || E'\n' || string_agg(
    format('%s: %s priority, %s', part.title, part.priority, private.answer_in_words(part.is_own, part.answer)),
    E'\n' order by part.start_at, part.title
  ) into advice
  from (values (keep.title, keep.priority, keep.is_own, keep.answer, keep.start_at), (other.title, other.priority, other.is_own, other.answer, other.start_at)) as part (title, priority, is_own, answer, start_at);

  insert into public.notifications (user_id, type, source, title, description, calendar_event_id, event_start_at)
  values (target_user_id, 'event_conflict', 'app', names, advice, other.id, shared_from);
end;
$$;

create function private.check_conflicts(target_user_id uuid, tell boolean default true)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  found_pair record;
  known public.event_conflicts;
begin
  tell := tell and public.should_notify(target_user_id, 'event_conflict', 'app');

  for found_pair in
    select c.first_key, c.second_key, array_agg(c.gap) as gaps,
      jsonb_agg(jsonb_build_object('gap', c.gap, 'first', c.first_id, 'second', c.second_id, 'from', c.shared_from) order by c.shared_from) as dates
    from private.current_conflicts(target_user_id) c
    group by c.first_key, c.second_key
    order by min(c.shared_from)
  loop
    select c.* into known
    from public.event_conflicts c
    where c.user_id = target_user_id and c.first_key = found_pair.first_key and c.second_key = found_pair.second_key;

    insert into public.event_conflicts as c (user_id, first_key, second_key, gaps)
    values (target_user_id, found_pair.first_key, found_pair.second_key, found_pair.gaps)
    on conflict (user_id, first_key, second_key) do update
    set seen_at = now(), gaps = array(select distinct unnest(c.gaps || excluded.gaps));

    if tell and known.kept_at is null then
      perform private.notify_conflict(target_user_id, (d.date ->> 'first')::uuid, (d.date ->> 'second')::uuid, (d.date ->> 'from')::timestamptz)
      from jsonb_array_elements(found_pair.dates) with ordinality as d (date, place)
      where known.gaps is null or (d.date ->> 'gap')::integer <> all (known.gaps)
      order by d.place
      limit 1;
    end if;
  end loop;

  delete from public.event_conflicts c
  where c.user_id = target_user_id and c.seen_at < now() - interval '90 days';
end;
$$;

create function private.ask_for_conflict_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into private.conflict_checks as c (user_id, is_quiet)
    select e.user_id, bool_or(e.google_account_id is not null and not exists (
      select 1 from public.google_calendars g
      where g.google_account_id = e.google_account_id and g.calendar_id = e.calendar_id and g.last_synced_at is not null
    ))
    from changed_events e
    where e.end_at > now() and not e.all_day and e.status <> 'cancelled'
    group by e.user_id
    on conflict (user_id) do update set changed_at = now(), is_quiet = c.is_quiet or excluded.is_quiet;
  else
    insert into private.conflict_checks as c (user_id)
    select distinct n.user_id
    from changed_events n
    join previous_events o on o.id = n.id
    where n.end_at > now()
      and (n.start_at, n.end_at, n.all_day, n.status, n.response_status, n.ical_uid)
        is distinct from (o.start_at, o.end_at, o.all_day, o.status, o.response_status, o.ical_uid)
    on conflict (user_id) do update set changed_at = now();
  end if;

  return null;
end;
$$;

create trigger calendar_events_check_conflicts_after_insert
  after insert on public.calendar_events
  referencing new table as changed_events
  for each statement
  execute function private.ask_for_conflict_check();

create trigger calendar_events_check_conflicts_after_update
  after update on public.calendar_events
  referencing old table as previous_events new table as changed_events
  for each statement
  execute function private.ask_for_conflict_check();

create function private.check_due_conflicts()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  due private.conflict_checks;
begin
  for due in
    delete from private.conflict_checks c
    where c.user_id in (
      select w.user_id from private.conflict_checks w
      where w.changed_at < now() - interval '30 seconds'
      order by w.changed_at
      limit 200
      for update skip locked
    )
    returning c.*
  loop
    perform private.check_conflicts(due.user_id, not due.is_quiet);
  end loop;
end;
$$;

create function public.keep_both_events(first_event_id uuid, second_event_id uuid, keep boolean default true)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  keys text[];
  gap integer;
begin
  if private.is_assistant_request() then
    raise exception 'assistants cannot decide about conflicts' using errcode = 'insufficient_privilege';
  end if;

  select array_agg(private.conflict_key(e) order by private.conflict_key(e) collate "C"),
    extract(epoch from
      (array_agg(e.start_at order by private.conflict_key(e) collate "C"))[2] - (array_agg(e.start_at order by private.conflict_key(e) collate "C"))[1]
    )::integer
  into keys, gap
  from public.calendar_events e
  where e.user_id = owner_id and e.id in (first_event_id, second_event_id);

  if coalesce(cardinality(keys), 0) <> 2 or keys[1] = keys[2] then
    return false;
  end if;

  insert into public.event_conflicts (user_id, first_key, second_key, gaps, kept_at)
  values (owner_id, keys[1], keys[2], array[gap], case when keep then now() end)
  on conflict (user_id, first_key, second_key) do update set kept_at = excluded.kept_at;

  if keep then
    update public.notifications n
    set read_at = now()
    where n.user_id = owner_id
      and n.type = 'event_conflict'
      and n.read_at is null
      and n.calendar_event_id in (first_event_id, second_event_id);
  end if;

  return true;
end;
$$;

revoke all on function
  private.conflict_key(public.calendar_events),
  private.current_conflicts(uuid),
  private.priority_rank(text),
  private.answer_in_words(boolean, text),
  private.waits_for_conflict_check(uuid, text, timestamptz),
  private.notify_conflict(uuid, uuid, uuid, timestamptz),
  private.check_conflicts(uuid, boolean),
  private.ask_for_conflict_check(),
  private.check_due_conflicts()
from public, anon, authenticated, service_role;

grant execute on function private.waits_for_conflict_check(uuid, text, timestamptz) to service_role;

revoke all on function public.keep_both_events(uuid, uuid, boolean) from public, anon;
grant execute on function public.keep_both_events(uuid, uuid, boolean) to authenticated;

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
  new.priority := case when new.type <> 'event_conflict' then public.event_priority(
    (select s.preferences from public.settings s where s.user_id = new.user_id), event.google_account_id, event.priority
  ) end;
  return new;
end;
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
  account_email text,
  priority text,
  event_link text,
  conflict text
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
    notifications.priority,
    case when notifications.type = 'event_conflict' or notifications.conflict is not null then calendar_events.html_link end,
    case when 'event_conflict' = any (telegram_links.notification_types) then notifications.conflict end
  from public.telegram_links
  inner join public.notifications on notifications.user_id = telegram_links.user_id
  left join public.calendar_events on calendar_events.id = notifications.calendar_event_id
  left join public.google_accounts on google_accounts.id = calendar_events.google_account_id
  left join public.settings on settings.user_id = telegram_links.user_id
  where telegram_links.chat_id is not null
    and (
      notifications.type = any (telegram_links.notification_types)
      or (notifications.conflict is not null and 'event_conflict' = any (telegram_links.notification_types))
    )
    and not private.waits_for_conflict_check(notifications.user_id, notifications.type, notifications.created_at)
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
  priority text,
  conflict text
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
    n.priority,
    case when 'event_conflict' = any (coalesce(c.notification_types, '{event_created,event_invited,event_moved,event_cancelled,event_conflict,account_reconnect}')) then n.conflict end
  from public.browser_links b
  left join public.browser_settings c on c.user_id = b.user_id
  inner join public.notifications n on n.user_id = b.user_id
  left join public.settings s on s.user_id = b.user_id
  where (
      n.type = any (coalesce(c.notification_types, '{event_created,event_invited,event_moved,event_cancelled,event_conflict,account_reconnect}'))
      or (n.conflict is not null and 'event_conflict' = any (coalesce(c.notification_types, '{event_created,event_invited,event_moved,event_cancelled,event_conflict,account_reconnect}')))
    )
    and not private.waits_for_conflict_check(n.user_id, n.type, n.created_at)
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

select private.check_conflicts(p.id, false) from public.profiles p;

commit;

select cron.schedule('check-conflicts', '* * * * *', 'select private.check_due_conflicts() where exists (select 1 from private.conflict_checks)');
