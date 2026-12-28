begin;

create table public.browser_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) <= 1000),
  p256dh text not null,
  auth text not null,
  label text not null check (char_length(label) between 1 and 40),
  created_at timestamptz not null default now()
);

create index browser_links_user_idx on public.browser_links (user_id);

create table public.browser_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  notification_types text[] not null check (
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
  )
);

create table public.browser_reminders (
  link_id uuid not null references public.browser_links(id) on delete cascade,
  event_id uuid not null references public.calendar_events(id) on delete cascade,
  event_start_at timestamptz not null,
  lead_minutes smallint not null,
  primary key (link_id, event_id, event_start_at, lead_minutes)
);

create index browser_reminders_event_idx on public.browser_reminders (event_id);

create table public.browser_news (
  link_id uuid not null references public.browser_links(id) on delete cascade,
  notification_id uuid not null references public.notifications(id) on delete cascade,
  primary key (link_id, notification_id)
);

create index browser_news_notification_idx on public.browser_news (notification_id);

alter table public.browser_links enable row level security;
alter table public.browser_settings enable row level security;
alter table public.browser_reminders enable row level security;
alter table public.browser_news enable row level security;

create policy assistants_have_no_access on public.browser_links
  as restrictive for all to authenticated using (not (select private.is_assistant_request()));
create policy assistants_have_no_access on public.browser_settings
  as restrictive for all to authenticated using (not (select private.is_assistant_request()));
create policy assistants_have_no_access on public.browser_reminders
  as restrictive for all to authenticated using (not (select private.is_assistant_request()));
create policy assistants_have_no_access on public.browser_news
  as restrictive for all to authenticated using (not (select private.is_assistant_request()));

revoke all on table public.browser_links, public.browser_settings, public.browser_reminders, public.browser_news from anon, authenticated;
grant select, insert, update, delete on table public.browser_links, public.browser_settings, public.browser_reminders, public.browser_news to service_role;

create function public.connect_browser(owner_id uuid, browser_endpoint text, browser_p256dh text, browser_auth text, browser_label text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('browser_links'), hashtext(owner_id::text));

  delete from public.browser_links b where b.endpoint = browser_endpoint and b.user_id <> owner_id;

  if (select count(*) from public.browser_links b where b.user_id = owner_id and b.endpoint <> browser_endpoint) >= 10 then
    raise exception 'too_many_browsers' using errcode = 'P0001';
  end if;

  insert into public.browser_links (user_id, endpoint, p256dh, auth, label)
  values (owner_id, browser_endpoint, browser_p256dh, browser_auth, browser_label)
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, label = excluded.label;
end;
$$;

revoke all on function public.connect_browser(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.connect_browser(uuid, text, text, text, text) to service_role;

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
  message_details text[]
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
      coalesce(t.message_details, '{account_name,account_email,location,meeting,notes}') as message_details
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
  clock text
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
    s.preferences ->> 'clock'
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

revoke all on function public.due_browser_reminders(integer), public.due_browser_news(integer) from public, anon, authenticated;
grant execute on function public.due_browser_reminders(integer), public.due_browser_news(integer) to service_role;

commit;

select cron.unschedule(jobid) from cron.job where jobname = 'browser-remind';

select cron.schedule(
  'browser-remind',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/browser-remind',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  ) as request_id;
  $$
);
