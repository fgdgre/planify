begin;

create table public.calendar_event_series (
  google_account_id uuid not null references public.google_accounts(id) on delete cascade,
  calendar_id text not null,
  recurring_event_id text not null,
  recurrence_rule text,
  created_at timestamptz not null default now(),
  primary key (google_account_id, calendar_id, recurring_event_id)
);

alter table public.calendar_event_series enable row level security;
revoke all on table public.calendar_event_series from anon, authenticated;

alter table public.calendar_events add column recurring_event_id text;

create index calendar_events_series_idx
  on public.calendar_events (google_account_id, calendar_id, recurring_event_id)
  where recurring_event_id is not null;

alter table public.notifications
  add column recurring_event_id text,
  add column recurrence_rule text,
  add column occurrence_count integer;

drop trigger calendar_events_notify_created on public.calendar_events;
drop trigger calendar_events_notify_cancelled on public.calendar_events;
drop function public.notify_calendar_event_created();
drop function public.notify_calendar_event_cancelled();

create function public.notify_calendar_events_created()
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
        ) as series_position
      from inserted_events i
      where i.status <> 'cancelled'
    )
    select c.*
    from candidates c
    where c.google_account_id is null
      or c.recurring_event_id is null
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
    end if;

    if not public.should_notify(event_row.user_id, event_type, event_source) then
      continue;
    end if;

    insert into public.notifications (
      user_id, type, source, title, description, author_name, author_email, calendar_event_id, event_start_at,
      recurring_event_id, recurrence_rule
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
      series_rule
    );
  end loop;

  return null;
end;
$$;

create function public.notify_calendar_events_cancelled()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  event_row record;
  series_rule text;
begin
  for event_row in
    with newly_cancelled as (
      select n.*
      from updated_events n
      join previous_events o on o.id = n.id
      where n.google_account_id is not null
        and n.status = 'cancelled'
        and o.status <> 'cancelled'
    ),
    ranked as (
      select
        c.*,
        count(*) over series as series_size,
        row_number() over (series order by (c.start_at < now()), c.start_at, c.id) as series_position
      from newly_cancelled c
      window series as (
        partition by c.google_account_id, c.calendar_id, coalesce(c.recurring_event_id, c.id::text)
      )
    )
    select r.*
    from ranked r
    where r.series_position = 1
    order by r.start_at, r.id
  loop
    if not public.should_notify(event_row.user_id, 'event_cancelled', 'google') then
      continue;
    end if;

    series_rule := null;
    if event_row.recurring_event_id is not null then
      select s.recurrence_rule into series_rule
      from public.calendar_event_series s
      where s.google_account_id = event_row.google_account_id
        and s.calendar_id = event_row.calendar_id
        and s.recurring_event_id = event_row.recurring_event_id;
    end if;

    insert into public.notifications (
      user_id, type, source, title, description, author_name, author_email, calendar_event_id, event_start_at,
      recurring_event_id, recurrence_rule, occurrence_count
    )
    values (
      event_row.user_id,
      'event_cancelled',
      'google',
      coalesce(nullif(trim(event_row.title), ''), 'Untitled event'),
      nullif(trim(event_row.location), ''),
      coalesce(event_row.organizer_name, split_part(coalesce(event_row.organizer_email, event_row.creator_email), '@', 1)),
      coalesce(event_row.organizer_email, event_row.creator_email),
      event_row.id,
      event_row.start_at,
      event_row.recurring_event_id,
      series_rule,
      case when event_row.recurring_event_id is not null then event_row.series_size end
    );
  end loop;

  return null;
end;
$$;

revoke execute on function public.notify_calendar_events_created() from public, anon, authenticated;
revoke execute on function public.notify_calendar_events_cancelled() from public, anon, authenticated;

create trigger calendar_events_notify_created
  after insert on public.calendar_events
  referencing new table as inserted_events
  for each statement
  execute function public.notify_calendar_events_created();

create trigger calendar_events_notify_cancelled
  after update on public.calendar_events
  referencing old table as previous_events new table as updated_events
  for each statement
  execute function public.notify_calendar_events_cancelled();

commit;
