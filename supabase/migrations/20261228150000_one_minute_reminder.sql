begin;

alter table public.telegram_links
  drop constraint telegram_links_lead_minutes_check,
  add constraint telegram_links_lead_minutes_check check (
    cardinality(lead_minutes) between 1 and 3
    and lead_minutes <@ array[1, 5, 10, 15, 30, 60]::smallint[]
  );

create function private.start_function(name text)
returns bigint
language sql
security definer
set search_path = ''
as $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where decrypted_secrets.name = 'project_url') || '/functions/v1/' || start_function.name,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where decrypted_secrets.name = 'cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 50000
  )
$$;

revoke all on function private.start_function(text) from public, anon, authenticated, service_role;

create function private.is_time_for_news()
returns boolean
language sql
stable
set search_path = ''
as $$
  select extract(minute from now())::integer % 5 = 0
$$;

revoke all on function private.is_time_for_news() from public, anon, authenticated, service_role;

commit;

select cron.schedule(
  'telegram-remind',
  '* * * * *',
  $$
  select private.start_function('telegram-remind')
  where exists (select 1 from public.due_event_reminders(1))
    or (private.is_time_for_news() and exists (select 1 from public.due_telegram_notifications(1)))
  $$
);

select cron.schedule(
  'browser-remind',
  '* * * * *',
  $$
  select private.start_function('browser-remind')
  where exists (select 1 from public.due_browser_reminders(1))
    or (private.is_time_for_news() and exists (select 1 from public.due_browser_news(1)))
  $$
);

select cron.schedule(
  'trim-job-runs',
  '41 3 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '3 days'$$
);
