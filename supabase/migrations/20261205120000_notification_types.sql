begin;

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'event_created',
  'event_invited',
  'event_cancelled',
  'event_deleted',
  'account_connected',
  'account_disconnected',
  'preferences_updated'
));

alter table public.notifications drop constraint notifications_calendar_event_id_fkey;
alter table public.notifications add constraint notifications_calendar_event_id_fkey
  foreign key (calendar_event_id) references public.calendar_events(id) on delete set null;

create or replace function public.should_notify(target_user_id uuid, notification_type text, notification_source text)
returns boolean
language sql
stable
set search_path = public
as $$
  -- TODO: read per-user preferences (which types and sources notify) once Settings has a notifications section
  select true
$$;

create or replace function public.profile_author(target_user_id uuid, out author_name text, out author_email text)
language sql
stable
set search_path = public
as $$
  select nullif(trim(concat_ws(' ', p.first_name, p.last_name)), ''), p.email
  from public.profiles p
  where p.id = target_user_id
$$;

revoke execute on function public.profile_author(uuid) from public, anon, authenticated;

create or replace function public.notify_calendar_event_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  event_source text := case when new.google_account_id is not null then 'google' else 'app' end;
  event_type text := 'event_created';
  event_author_name text := new.organizer_name;
  event_author_email text := coalesce(new.organizer_email, new.creator_email);
  account_email text;
begin
  if new.status = 'cancelled' then
    return new;
  end if;

  if event_source = 'google' then
    if not exists (
      select 1
      from public.google_calendars c
      where c.google_account_id = new.google_account_id
        and c.calendar_id = new.calendar_id
        and c.last_synced_at is not null
    ) then
      return new;
    end if;

    select a.email into account_email from public.google_accounts a where a.id = new.google_account_id;
    if new.organizer_email is not null and lower(new.organizer_email) <> lower(coalesce(account_email, '')) then
      event_type := 'event_invited';
    end if;
  else
    select pa.author_name, pa.author_email into event_author_name, event_author_email
    from public.profile_author(new.user_id) pa;
  end if;

  if not public.should_notify(new.user_id, event_type, event_source) then
    return new;
  end if;

  insert into public.notifications (
    user_id, type, source, title, description, author_name, author_email, calendar_event_id, event_start_at
  )
  values (
    new.user_id,
    event_type,
    event_source,
    coalesce(nullif(trim(new.title), ''), 'Untitled event'),
    nullif(trim(new.location), ''),
    coalesce(event_author_name, split_part(event_author_email, '@', 1)),
    event_author_email,
    new.id,
    new.start_at
  );

  return new;
end;
$$;

create or replace function public.notify_calendar_event_deleted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  event_source text := case when old.google_account_id is not null then 'google' else 'app' end;
  event_type text := case when old.google_account_id is not null then 'event_cancelled' else 'event_deleted' end;
  event_author_name text := old.organizer_name;
  event_author_email text := coalesce(old.organizer_email, old.creator_email);
begin
  if not exists (select 1 from public.profiles p where p.id = old.user_id) then
    return old;
  end if;

  if event_source = 'google' and not exists (
    select 1 from public.google_accounts a where a.id = old.google_account_id
  ) then
    return old;
  end if;

  if event_source = 'app' then
    select pa.author_name, pa.author_email into event_author_name, event_author_email
    from public.profile_author(old.user_id) pa;
  end if;

  if not public.should_notify(old.user_id, event_type, event_source) then
    return old;
  end if;

  insert into public.notifications (
    user_id, type, source, title, description, author_name, author_email, calendar_event_id, event_start_at
  )
  values (
    old.user_id,
    event_type,
    event_source,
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

create trigger calendar_events_notify_deleted
  after delete on public.calendar_events
  for each row execute function public.notify_calendar_event_deleted();

create or replace function public.notify_google_account_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  account public.google_accounts := case when tg_op = 'DELETE' then old else new end;
  event_type text := case when tg_op = 'DELETE' then 'account_disconnected' else 'account_connected' end;
begin
  if not exists (select 1 from public.profiles p where p.id = account.user_id) then
    return account;
  end if;

  if not public.should_notify(account.user_id, event_type, 'app') then
    return account;
  end if;

  insert into public.notifications (user_id, type, source, title, description, author_name, author_email)
  values (
    account.user_id,
    event_type,
    'app',
    case when tg_op = 'DELETE' then 'Google account disconnected' else 'Google account connected' end,
    account.email,
    coalesce(nullif(trim(account.display_name), ''), split_part(account.email, '@', 1)),
    account.email
  );

  return account;
end;
$$;

create trigger google_accounts_notify_connected
  after insert on public.google_accounts
  for each row execute function public.notify_google_account_change();

create trigger google_accounts_notify_disconnected
  after delete on public.google_accounts
  for each row execute function public.notify_google_account_change();

create or replace function public.notify_preferences_updated()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  author record;
begin
  if new.preferences is not distinct from old.preferences then
    return new;
  end if;

  if not public.should_notify(new.user_id, 'preferences_updated', 'app') then
    return new;
  end if;

  select pa.author_name, pa.author_email into author from public.profile_author(new.user_id) pa;

  insert into public.notifications (user_id, type, source, title, author_name, author_email)
  values (
    new.user_id,
    'preferences_updated',
    'app',
    'Preferences updated',
    coalesce(author.author_name, split_part(author.author_email, '@', 1)),
    author.author_email
  );

  return new;
end;
$$;

create trigger settings_notify_preferences_updated
  after update on public.settings
  for each row execute function public.notify_preferences_updated();

commit;
