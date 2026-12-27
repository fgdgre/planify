create extension if not exists pg_trgm with schema public;

alter default privileges for role postgres in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant all on functions to anon, authenticated, service_role;

begin;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz not null default now(),
  first_name text,
  last_name text
);

create table public.settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  preferences jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.google_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  google_user_id text not null,
  email text not null,
  display_name text,
  picture_url text,
  access_token text not null,
  refresh_token text not null,
  expires_at timestamptz not null,
  scopes text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, email),
  unique (user_id, google_user_id)
);

create table public.google_calendars (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  google_account_id uuid not null references public.google_accounts(id) on delete cascade,
  calendar_id text not null,
  summary text,
  time_zone text,
  is_primary boolean not null default false,
  selected boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  description text,
  unique (google_account_id, calendar_id)
);

create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  google_account_id uuid references public.google_accounts(id) on delete cascade,
  calendar_id text,
  external_event_id text,
  title text,
  description text,
  location text,
  start_at timestamptz not null,
  end_at timestamptz not null,
  all_day boolean not null default false,
  status text not null default 'confirmed',
  organizer_email text,
  creator_email text,
  html_link text,
  etag text,
  updated_at_google timestamptz,
  synced_at timestamptz not null default now(),
  is_internal boolean not null default false,
  unique (google_account_id, calendar_id, external_event_id)
);

create index calendar_events_user_range_idx on public.calendar_events (user_id, start_at);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  content_text text generated always as (regexp_replace(coalesce(content, ''), '<[^>]+>', ' ', 'g')) stored,
  calendar_event_id uuid references public.calendar_events(id) on delete set null
);

create index notes_user_created_idx on public.notes (user_id, created_at desc);
create index notes_title_trgm_idx on public.notes using gin (title public.gin_trgm_ops);
create index notes_content_text_trgm_idx on public.notes using gin (content_text public.gin_trgm_ops);

alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.google_accounts enable row level security;
alter table public.google_calendars enable row level security;
alter table public.calendar_events enable row level security;
alter table public.notes enable row level security;

create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
create policy "Policy with table joins" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "User can view own settings" on public.settings for select using (auth.uid() = user_id);
create policy "User can add settigs" on public.settings for insert with check (auth.uid() = user_id);
create policy "User can update own settings" on public.settings for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "google_accounts_manage_own" on public.google_accounts using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "google_calendars_manage_own" on public.google_calendars using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "calendar_events_manage_own" on public.calendar_events using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can read their own events" on public.calendar_events for select using (auth.uid() = user_id);

create policy "user can view notes" on public.notes for select using (auth.uid() = user_id);
create policy "user can add policy" on public.notes for insert with check (auth.uid() = user_id);
create policy "user can update policy" on public.notes for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "user can delete policy" on public.notes for delete using (auth.uid() = user_id);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.enforce_max_google_accounts()
returns trigger
language plpgsql
as $$
declare cnt int;
begin
  select count(*) into cnt
  from public.google_accounts
  where user_id = new.user_id and is_active = true;

  if cnt >= 3 then
    raise exception 'Max 3 Google accounts allowed for this user';
  end if;

  return new;
end;
$$;

create trigger trg_max_google_accounts
  before insert on public.google_accounts
  for each row execute function public.enforce_max_google_accounts();

create function public.rls_auto_enable()
returns event_trigger
language plpgsql
security definer
set search_path to 'pg_catalog'
as $$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$$;

create event trigger ensure_rls on ddl_command_end
  when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  execute function public.rls_auto_enable();

commit;
