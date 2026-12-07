begin;

create or replace function public.notify_calendar_event_cancelled()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.google_account_id is null
    or new.status <> 'cancelled'
    or old.status = 'cancelled' then
    return new;
  end if;

  if not public.should_notify(new.user_id, 'event_cancelled', 'google') then
    return new;
  end if;

  insert into public.notifications (
    user_id, type, source, title, description, author_name, author_email, calendar_event_id, event_start_at
  )
  values (
    new.user_id,
    'event_cancelled',
    'google',
    coalesce(nullif(trim(new.title), ''), 'Untitled event'),
    nullif(trim(new.location), ''),
    coalesce(new.organizer_name, split_part(coalesce(new.organizer_email, new.creator_email), '@', 1)),
    coalesce(new.organizer_email, new.creator_email),
    new.id,
    new.start_at
  );

  return new;
end;
$$;

create trigger calendar_events_notify_cancelled
  after update of status on public.calendar_events
  for each row execute function public.notify_calendar_event_cancelled();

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
    user_id, type, source, title, description, author_name, author_email, calendar_event_id, event_start_at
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
    old.start_at
  );

  return old;
end;
$$;

create or replace function public.dismiss_cancelled_event(target_event_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  removed integer;
begin
  delete from public.calendar_events e
  where e.id = target_event_id
    and e.user_id = auth.uid()
    and e.status = 'cancelled';

  get diagnostics removed = row_count;
  return removed > 0;
end;
$$;

revoke execute on function public.dismiss_cancelled_event(uuid) from public, anon;
grant execute on function public.dismiss_cancelled_event(uuid) to authenticated;

commit;
