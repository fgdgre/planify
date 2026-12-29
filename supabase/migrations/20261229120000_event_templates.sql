begin;

alter table public.calendar_events add column recurrence_rule text check (length(recurrence_rule) <= 200);

create function private.series_speaker()
returns text
language sql
stable
set search_path = ''
as $$
  select nullif(current_setting('planify.series', true), '')
$$;

revoke all on function private.series_speaker() from public, anon, authenticated, service_role;

create or replace function public.notify_calendar_events_created()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  event_row record;
  event_source text;
  event_type text;
  event_author_name text;
  event_author_email text;
  account_email text;
  series_rule text;
begin
  for event_row in
    with candidates as (
      select
        i.*,
        row_number() over (
          partition by i.google_account_id, i.calendar_id, i.recurring_event_id
          order by i.start_at, i.id
        ) as series_position,
        count(*) over (partition by i.google_account_id, i.calendar_id, i.recurring_event_id) as series_size
      from inserted_events i
      where i.status <> 'cancelled'
    )
    select c.*
    from candidates c
    where c.recurring_event_id is null
      or (c.google_account_id is null and c.series_position = 1)
      or (
        c.series_position = 1
        and not exists (
          select 1
          from public.calendar_events e
          where e.google_account_id = c.google_account_id
            and e.calendar_id = c.calendar_id
            and e.recurring_event_id = c.recurring_event_id
            and not exists (select 1 from inserted_events x where x.id = e.id)
        )
      )
    order by c.start_at, c.id
  loop
    event_source := case when event_row.google_account_id is not null then 'google' else 'app' end;
    event_type := 'event_created';
    event_author_name := event_row.organizer_name;
    event_author_email := coalesce(event_row.organizer_email, event_row.creator_email);
    series_rule := null;

    if event_source = 'google' then
      if not exists (
        select 1
        from public.google_calendars c
        where c.google_account_id = event_row.google_account_id
          and c.calendar_id = event_row.calendar_id
          and c.last_synced_at is not null
      ) then
        continue;
      end if;

      select a.email into account_email from public.google_accounts a where a.id = event_row.google_account_id;
      if event_row.organizer_email is not null and lower(event_row.organizer_email) <> lower(coalesce(account_email, '')) then
        event_type := 'event_invited';
      end if;

      if event_row.recurring_event_id is not null then
        select s.recurrence_rule into series_rule
        from public.calendar_event_series s
        where s.google_account_id = event_row.google_account_id
          and s.calendar_id = event_row.calendar_id
          and s.recurring_event_id = event_row.recurring_event_id;
      end if;
    else
      select pa.author_name, pa.author_email into event_author_name, event_author_email
      from public.profile_author(event_row.user_id) pa;
      series_rule := event_row.recurrence_rule;
    end if;

    if not public.should_notify(event_row.user_id, event_type, event_source) then
      continue;
    end if;

    insert into public.notifications (
      user_id, type, source, title, description, author_name, author_email, calendar_event_id, event_start_at,
      recurring_event_id, recurrence_rule, occurrence_count
    )
    values (
      event_row.user_id,
      event_type,
      event_source,
      coalesce(nullif(trim(event_row.title), ''), 'Untitled event'),
      nullif(trim(event_row.location), ''),
      coalesce(event_author_name, split_part(event_author_email, '@', 1)),
      event_author_email,
      event_row.id,
      event_row.start_at,
      event_row.recurring_event_id,
      series_rule,
      case when event_row.google_account_id is null and event_row.recurring_event_id is not null then event_row.series_size end
    );
  end loop;

  return null;
end;
$$;

create or replace function public.log_calendar_event_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if private.series_speaker() is not null then
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' and new.google_account_id is null then
    perform private.record_change(
      new.user_id,
      case when private.is_restoring() then 'event_restored' else 'event_created' end,
      new.title, new.location, new.id
    );
  elsif tg_op = 'UPDATE' and new.google_account_id is null and (
    new.title is distinct from old.title
    or new.start_at is distinct from old.start_at
    or new.end_at is distinct from old.end_at
    or new.all_day is distinct from old.all_day
    or new.location is distinct from old.location
    or new.description is distinct from old.description
  ) then
    perform private.record_change(
      new.user_id,
      case when private.is_restoring() then 'event_restored' else 'event_updated' end,
      new.title, new.location, new.id,
      'updated', jsonb_build_object('events', jsonb_build_array(to_jsonb(old)))
    );
  elsif tg_op = 'DELETE' and old.google_account_id is null then
    perform private.record_change(
      old.user_id, 'event_deleted', old.title, old.location, null,
      'deleted', jsonb_build_object(
        'events', jsonb_build_array(to_jsonb(old)),
        'notes', '[]'::jsonb,
        'links', (
          select coalesce(jsonb_agg(jsonb_build_object('note_id', l.note_id, 'calendar_event_id', l.calendar_event_id)), '[]'::jsonb)
          from public.note_events l
          where l.calendar_event_id = old.id
        )
      )
    );
  end if;

  return coalesce(new, old);
end;
$$;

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
  if old.google_account_id is not null or private.series_speaker() <> old.id::text then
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
    user_id, type, source, title, description, author_name, author_email, calendar_event_id, event_start_at, all_day,
    recurring_event_id, recurrence_rule, occurrence_count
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
    old.all_day,
    case when private.series_speaker() is not null then old.recurring_event_id end,
    case when private.series_speaker() is not null then old.recurrence_rule end,
    nullif(current_setting('planify.series_size', true), '')::integer
  );

  return old;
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
  own_dates integer := (
    select count(*) from jsonb_populate_recordset(null::public.calendar_events, before -> 'events') e where e.google_account_id is null
  );
begin
  if own_dates > 1 then
    perform set_config('planify.series', 'restored', true);
  end if;

  insert into public.calendar_events (
    id, user_id, google_account_id, calendar_id, external_event_id, title, description, location, start_at, end_at, all_day,
    status, organizer_email, creator_email, html_link, etag, updated_at_google, synced_at, is_internal, organizer_name,
    meeting_url, recurring_event_id, priority, recurrence_rule
  )
  select
    e.id, target_user_id, e.google_account_id, e.calendar_id, e.external_event_id, e.title, e.description, e.location, e.start_at, e.end_at, e.all_day,
    e.status, e.organizer_email, e.creator_email, e.html_link, e.etag, e.updated_at_google, e.synced_at, e.is_internal, e.organizer_name,
    e.meeting_url, e.recurring_event_id, e.priority, e.recurrence_rule
  from jsonb_populate_recordset(null::public.calendar_events, before -> 'events') e
  where e.google_account_id is null
    or exists (select 1 from public.google_accounts a where a.id = e.google_account_id and a.user_id = target_user_id)
  on conflict do nothing;

  if own_dates > 1 then
    perform set_config('planify.series', '', true);
    perform private.record_change(
      target_user_id, 'event_restored', before #>> '{events,0,title}', own_dates || ' dates', (before #>> '{events,0,id}')::uuid
    );
  end if;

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

create function public.create_event_series(new_event jsonb, dates jsonb)
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  series_id text := gen_random_uuid()::text;
  created_ids uuid[];
begin
  if owner_id is null or private.is_assistant_request() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;

  if jsonb_typeof(dates) is distinct from 'array' or jsonb_array_length(dates) not between 1 and 200 then
    raise exception 'A repeating event can have up to 200 dates.' using errcode = 'invalid_parameter_value';
  end if;

  perform set_config('planify.series', 'created', true);

  with added as (
    insert into public.calendar_events (
      user_id, title, description, location, all_day, priority, recurrence_rule, recurring_event_id, is_internal, start_at, end_at
    )
    select
      owner_id, new_event ->> 'title', new_event ->> 'description', new_event ->> 'location',
      coalesce((new_event ->> 'all_day')::boolean, false), new_event ->> 'priority', new_event ->> 'recurrence_rule',
      series_id, true, d.start_at, d.end_at
    from jsonb_to_recordset(dates) as d (start_at timestamptz, end_at timestamptz)
    returning id, start_at
  )
  select array_agg(a.id order by a.start_at, a.id) into created_ids from added a;

  perform set_config('planify.series', '', true);
  perform private.record_change(
    owner_id, 'event_created', new_event ->> 'title',
    concat_ws(', ', cardinality(created_ids) || ' dates', nullif(trim(new_event ->> 'location'), '')),
    created_ids[1]
  );

  return created_ids;
end;
$$;

create function public.delete_event_series(target_event_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.calendar_events;
  removed_ids uuid[];
begin
  if private.is_assistant_request() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;

  select e.* into target
  from public.calendar_events e
  where e.id = target_event_id
    and e.user_id = auth.uid()
    and e.is_internal
    and e.google_account_id is null
    and e.recurring_event_id is not null;

  if not found then
    return 0;
  end if;

  select array_agg(e.id) into removed_ids
  from public.calendar_events e
  where e.user_id = target.user_id
    and e.is_internal
    and e.google_account_id is null
    and e.recurring_event_id = target.recurring_event_id
    and e.start_at >= target.start_at;

  perform private.record_change(
    target.user_id, 'event_deleted', target.title,
    concat_ws(', ', case when cardinality(removed_ids) > 1 then cardinality(removed_ids) || ' dates' end, nullif(trim(target.location), '')),
    null,
    'deleted', jsonb_build_object(
      'events', (select jsonb_agg(to_jsonb(e) order by e.start_at) from public.calendar_events e where e.id = any (removed_ids)),
      'notes', '[]'::jsonb,
      'links', (
        select coalesce(jsonb_agg(jsonb_build_object('note_id', l.note_id, 'calendar_event_id', l.calendar_event_id)), '[]'::jsonb)
        from public.note_events l
        where l.calendar_event_id = any (removed_ids)
      )
    )
  );

  perform set_config('planify.series', target.id::text, true);
  perform set_config('planify.series_size', cardinality(removed_ids)::text, true);
  delete from public.calendar_events e where e.id = any (removed_ids);
  perform set_config('planify.series', '', true);
  perform set_config('planify.series_size', '', true);

  return cardinality(removed_ids);
end;
$$;

revoke all on function public.create_event_series(jsonb, jsonb), public.delete_event_series(uuid) from public, anon;
grant execute on function public.create_event_series(jsonb, jsonb), public.delete_event_series(uuid) to authenticated;

create table public.event_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 100),
  title text not null check (length(btrim(title)) between 1 and 1000),
  description text check (length(description) <= 50000),
  location text check (length(location) <= 2000),
  all_day boolean not null default false,
  start_time text check (start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  duration_minutes integer not null default 60 check (duration_minutes between 1 and 44640),
  recurrence_rule text check (length(recurrence_rule) <= 200),
  priority text check (priority in ('low', 'normal', 'high')),
  note_id uuid references public.notes (id) on delete set null,
  note_title text check (length(note_title) <= 1000),
  note_content text check (length(note_content) <= 500000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index event_templates_user_idx on public.event_templates (user_id, name);
create index event_templates_note_idx on public.event_templates (note_id) where note_id is not null;

alter table public.event_templates enable row level security;

create policy "People read their own templates" on public.event_templates
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "People add their own templates" on public.event_templates
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and (note_id is null or exists (select 1 from public.notes n where n.id = note_id and n.user_id = (select auth.uid())))
  );
create policy "People change their own templates" on public.event_templates
  for update to authenticated using ((select auth.uid()) = user_id) with check (
    (select auth.uid()) = user_id
    and (note_id is null or exists (select 1 from public.notes n where n.id = note_id and n.user_id = (select auth.uid())))
  );
create policy "People delete their own templates" on public.event_templates
  for delete to authenticated using ((select auth.uid()) = user_id);
create policy assistants_have_no_access on public.event_templates
  as restrictive for all to authenticated using (not (select private.is_assistant_request()));

grant select, insert, update, delete on table public.event_templates to authenticated;
grant select on table public.event_templates to service_role;

create function private.check_template_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('limits:' || new.user_id, 0));

  if (select count(*) from public.event_templates t where t.user_id = new.user_id) >= 100 then
    perform private.refuse_over_limit('You have reached the limit of 100 templates. Delete some to add new ones.');
  end if;

  return new;
end;
$$;

revoke all on function private.check_template_limit() from public, anon, authenticated, service_role;

create trigger event_templates_limit
  before insert on public.event_templates
  for each row execute function private.check_template_limit();

commit;
