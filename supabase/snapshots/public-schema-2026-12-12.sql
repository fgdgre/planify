
SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

CREATE SCHEMA IF NOT EXISTS "public";

ALTER SCHEMA "public" OWNER TO "pg_database_owner";

COMMENT ON SCHEMA "public" IS 'standard public schema';

CREATE OR REPLACE FUNCTION "public"."dismiss_cancelled_event"("target_event_id" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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

ALTER FUNCTION "public"."dismiss_cancelled_event"("target_event_id" "uuid") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."enforce_max_google_accounts"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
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

ALTER FUNCTION "public"."enforce_max_google_accounts"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."log_activity"("target_user_id" "uuid", "activity" "text", "activity_title" "text", "activity_details" "text", "activity_entity_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if not exists (select 1 from public.profiles p where p.id = target_user_id) then
    return;
  end if;

  insert into public.activity_log (user_id, action, title, details, entity_id)
  values (target_user_id, activity, coalesce(nullif(trim(activity_title), ''), 'Untitled'), nullif(trim(activity_details), ''), activity_entity_id);
end;
$$;

ALTER FUNCTION "public"."log_activity"("target_user_id" "uuid", "activity" "text", "activity_title" "text", "activity_details" "text", "activity_entity_id" "uuid") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."log_calendar_event_activity"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if tg_op = 'INSERT' and new.google_account_id is null then
    perform public.log_activity(new.user_id, 'event_created', new.title, new.location, new.id);
  elsif tg_op = 'UPDATE' and new.google_account_id is null and (
    new.title is distinct from old.title
    or new.start_at is distinct from old.start_at
    or new.end_at is distinct from old.end_at
    or new.location is distinct from old.location
    or new.description is distinct from old.description
  ) then
    perform public.log_activity(new.user_id, 'event_updated', new.title, new.location, new.id);
  elsif tg_op = 'DELETE' and old.google_account_id is null then
    perform public.log_activity(old.user_id, 'event_deleted', old.title, old.location, null);
  end if;

  return coalesce(new, old);
end;
$$;

ALTER FUNCTION "public"."log_calendar_event_activity"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."log_google_account_activity"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(new.user_id, 'account_connected', 'Google account connected', new.email, new.id);
  else
    perform public.log_activity(old.user_id, 'account_disconnected', 'Google account disconnected', old.email, null);
  end if;

  return coalesce(new, old);
end;
$$;

ALTER FUNCTION "public"."log_google_account_activity"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."log_note_activity"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(new.user_id, 'note_created', new.title, null, new.id);
  elsif tg_op = 'UPDATE' and (new.title is distinct from old.title or new.content is distinct from old.content) then
    perform public.log_activity(new.user_id, 'note_updated', new.title, null, new.id);
  elsif tg_op = 'DELETE' then
    perform public.log_activity(old.user_id, 'note_deleted', old.title, null, null);
  end if;

  return coalesce(new, old);
end;
$$;

ALTER FUNCTION "public"."log_note_activity"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."log_notification_preferences_activity"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  perform public.log_activity(new.user_id, 'notification_preferences_updated', 'Notification settings updated', null, null);
  return new;
end;
$$;

ALTER FUNCTION "public"."log_notification_preferences_activity"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."log_settings_activity"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if new.preferences is distinct from old.preferences then
    perform public.log_activity(new.user_id, 'preferences_updated', 'Preferences updated', null, null);
  end if;

  return new;
end;
$$;

ALTER FUNCTION "public"."log_settings_activity"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."notify_calendar_event_cancelled"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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

ALTER FUNCTION "public"."notify_calendar_event_cancelled"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."notify_calendar_event_created"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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

ALTER FUNCTION "public"."notify_calendar_event_created"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."notify_calendar_event_deleted"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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

ALTER FUNCTION "public"."notify_calendar_event_deleted"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."notify_google_account_change"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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

ALTER FUNCTION "public"."notify_google_account_change"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."notify_preferences_updated"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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

ALTER FUNCTION "public"."notify_preferences_updated"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."profile_author"("target_user_id" "uuid", OUT "author_name" "text", OUT "author_email" "text") RETURNS "record"
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public'
    AS $$
  select nullif(trim(concat_ws(' ', p.first_name, p.last_name)), ''), p.email
  from public.profiles p
  where p.id = target_user_id
$$;

ALTER FUNCTION "public"."profile_author"("target_user_id" "uuid", OUT "author_name" "text", OUT "author_email" "text") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."rls_auto_enable"() RETURNS "event_trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'pg_catalog'
    AS $$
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

ALTER FUNCTION "public"."rls_auto_enable"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."should_notify"("target_user_id" "uuid", "notification_type" "text", "notification_source" "text") RETURNS boolean
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public'
    AS $$
  select coalesce(
    (
      select case notification_type
        when 'event_created' then p.event_created
        when 'event_invited' then p.event_invited
        when 'event_cancelled' then p.event_cancelled
        when 'event_deleted' then p.event_deleted
        when 'account_connected' then p.account_connected
        when 'account_disconnected' then p.account_disconnected
        when 'preferences_updated' then p.preferences_updated
        else true
      end
      from public.notification_preferences p
      where p.user_id = target_user_id
    ),
    true
  )
$$;

ALTER FUNCTION "public"."should_notify"("target_user_id" "uuid", "notification_type" "text", "notification_source" "text") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."verify_cron_secret"("candidate" "text") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select coalesce(
    candidate = (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret'),
    false
  )
$$;

ALTER FUNCTION "public"."verify_cron_secret"("candidate" "text") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";

CREATE TABLE IF NOT EXISTS "public"."activity_log" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "action" "text" NOT NULL,
    "title" "text" NOT NULL,
    "details" "text",
    "entity_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "activity_log_action_check" CHECK (("action" = ANY (ARRAY['event_created'::"text", 'event_updated'::"text", 'event_deleted'::"text", 'note_created'::"text", 'note_updated'::"text", 'note_deleted'::"text", 'account_connected'::"text", 'account_disconnected'::"text", 'preferences_updated'::"text", 'notification_preferences_updated'::"text"])))
);

ALTER TABLE "public"."activity_log" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."calendar_events" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "google_account_id" "uuid",
    "calendar_id" "text",
    "external_event_id" "text",
    "title" "text",
    "description" "text",
    "location" "text",
    "start_at" timestamp with time zone NOT NULL,
    "end_at" timestamp with time zone NOT NULL,
    "all_day" boolean DEFAULT false NOT NULL,
    "status" "text" DEFAULT 'confirmed'::"text" NOT NULL,
    "organizer_email" "text",
    "creator_email" "text",
    "html_link" "text",
    "etag" "text",
    "updated_at_google" timestamp with time zone,
    "synced_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "is_internal" boolean DEFAULT false NOT NULL,
    "organizer_name" "text",
    "meeting_url" "text"
);

ALTER TABLE "public"."calendar_events" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."google_accounts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "google_user_id" "text" NOT NULL,
    "email" "text" NOT NULL,
    "display_name" "text",
    "picture_url" "text",
    "access_token" "text" NOT NULL,
    "refresh_token" "text" NOT NULL,
    "expires_at" timestamp with time zone NOT NULL,
    "scopes" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

ALTER TABLE "public"."google_accounts" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."google_calendars" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "google_account_id" "uuid" NOT NULL,
    "calendar_id" "text" NOT NULL,
    "summary" "text",
    "time_zone" "text",
    "is_primary" boolean DEFAULT false NOT NULL,
    "selected" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "description" "text",
    "last_synced_at" timestamp with time zone
);

ALTER TABLE "public"."google_calendars" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."note_events" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "note_id" "uuid" NOT NULL,
    "calendar_event_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

ALTER TABLE "public"."note_events" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."notes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "content" "text" DEFAULT ''::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "content_text" "text" GENERATED ALWAYS AS ("regexp_replace"(COALESCE("content", ''::"text"), '<[^>]+>'::"text", ' '::"text", 'g'::"text")) STORED
);

ALTER TABLE "public"."notes" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."notification_preferences" (
    "user_id" "uuid" NOT NULL,
    "event_created" boolean DEFAULT true NOT NULL,
    "event_invited" boolean DEFAULT true NOT NULL,
    "event_cancelled" boolean DEFAULT true NOT NULL,
    "event_deleted" boolean DEFAULT true NOT NULL,
    "account_connected" boolean DEFAULT true NOT NULL,
    "account_disconnected" boolean DEFAULT true NOT NULL,
    "preferences_updated" boolean DEFAULT true NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

ALTER TABLE "public"."notification_preferences" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."notifications" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "type" "text" NOT NULL,
    "source" "text" NOT NULL,
    "title" "text" NOT NULL,
    "description" "text",
    "author_name" "text",
    "author_email" "text",
    "calendar_event_id" "uuid",
    "event_start_at" timestamp with time zone,
    "read_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "notifications_source_check" CHECK (("source" = ANY (ARRAY['app'::"text", 'google'::"text", 'telegram'::"text"]))),
    CONSTRAINT "notifications_type_check" CHECK (("type" = ANY (ARRAY['event_created'::"text", 'event_invited'::"text", 'event_cancelled'::"text", 'event_deleted'::"text", 'account_connected'::"text", 'account_disconnected'::"text", 'preferences_updated'::"text"])))
);

ALTER TABLE "public"."notifications" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "email" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "first_name" "text",
    "last_name" "text"
);

ALTER TABLE "public"."profiles" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."settings" (
    "user_id" "uuid" NOT NULL,
    "preferences" "jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

ALTER TABLE "public"."settings" OWNER TO "postgres";

ALTER TABLE ONLY "public"."activity_log"
    ADD CONSTRAINT "activity_log_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."calendar_events"
    ADD CONSTRAINT "calendar_events_google_account_id_calendar_id_external_even_key" UNIQUE ("google_account_id", "calendar_id", "external_event_id");

ALTER TABLE ONLY "public"."calendar_events"
    ADD CONSTRAINT "calendar_events_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."google_accounts"
    ADD CONSTRAINT "google_accounts_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."google_accounts"
    ADD CONSTRAINT "google_accounts_user_id_email_key" UNIQUE ("user_id", "email");

ALTER TABLE ONLY "public"."google_accounts"
    ADD CONSTRAINT "google_accounts_user_id_google_user_id_key" UNIQUE ("user_id", "google_user_id");

ALTER TABLE ONLY "public"."google_calendars"
    ADD CONSTRAINT "google_calendars_google_account_id_calendar_id_key" UNIQUE ("google_account_id", "calendar_id");

ALTER TABLE ONLY "public"."google_calendars"
    ADD CONSTRAINT "google_calendars_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."note_events"
    ADD CONSTRAINT "note_events_note_id_calendar_event_id_key" UNIQUE ("note_id", "calendar_event_id");

ALTER TABLE ONLY "public"."note_events"
    ADD CONSTRAINT "note_events_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."notes"
    ADD CONSTRAINT "notes_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."notification_preferences"
    ADD CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("user_id");

ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."settings"
    ADD CONSTRAINT "settings_pkey" PRIMARY KEY ("user_id");

CREATE INDEX "activity_log_user_created_idx" ON "public"."activity_log" USING "btree" ("user_id", "created_at" DESC);

CREATE INDEX "calendar_events_user_range_idx" ON "public"."calendar_events" USING "btree" ("user_id", "start_at");

CREATE INDEX "note_events_event_idx" ON "public"."note_events" USING "btree" ("calendar_event_id");

CREATE INDEX "note_events_user_idx" ON "public"."note_events" USING "btree" ("user_id");

CREATE INDEX "notes_content_text_trgm_idx" ON "public"."notes" USING "gin" ("content_text" "public"."gin_trgm_ops");

CREATE INDEX "notes_title_trgm_idx" ON "public"."notes" USING "gin" ("title" "public"."gin_trgm_ops");

CREATE INDEX "notes_user_created_idx" ON "public"."notes" USING "btree" ("user_id", "created_at" DESC);

CREATE INDEX "notifications_user_created_idx" ON "public"."notifications" USING "btree" ("user_id", "created_at" DESC);

CREATE INDEX "notifications_user_unread_idx" ON "public"."notifications" USING "btree" ("user_id") WHERE ("read_at" IS NULL);

CREATE OR REPLACE TRIGGER "calendar_events_log_activity" AFTER INSERT OR DELETE OR UPDATE ON "public"."calendar_events" FOR EACH ROW EXECUTE FUNCTION "public"."log_calendar_event_activity"();

CREATE OR REPLACE TRIGGER "calendar_events_notify_cancelled" AFTER UPDATE OF "status" ON "public"."calendar_events" FOR EACH ROW EXECUTE FUNCTION "public"."notify_calendar_event_cancelled"();

CREATE OR REPLACE TRIGGER "calendar_events_notify_created" AFTER INSERT ON "public"."calendar_events" FOR EACH ROW EXECUTE FUNCTION "public"."notify_calendar_event_created"();

CREATE OR REPLACE TRIGGER "calendar_events_notify_deleted" AFTER DELETE ON "public"."calendar_events" FOR EACH ROW EXECUTE FUNCTION "public"."notify_calendar_event_deleted"();

CREATE OR REPLACE TRIGGER "google_accounts_log_activity" AFTER INSERT OR DELETE ON "public"."google_accounts" FOR EACH ROW EXECUTE FUNCTION "public"."log_google_account_activity"();

CREATE OR REPLACE TRIGGER "google_accounts_notify_connected" AFTER INSERT ON "public"."google_accounts" FOR EACH ROW EXECUTE FUNCTION "public"."notify_google_account_change"();

CREATE OR REPLACE TRIGGER "google_accounts_notify_disconnected" AFTER DELETE ON "public"."google_accounts" FOR EACH ROW EXECUTE FUNCTION "public"."notify_google_account_change"();

CREATE OR REPLACE TRIGGER "notes_log_activity" AFTER INSERT OR DELETE OR UPDATE ON "public"."notes" FOR EACH ROW EXECUTE FUNCTION "public"."log_note_activity"();

CREATE OR REPLACE TRIGGER "notification_preferences_log_activity" AFTER INSERT OR UPDATE ON "public"."notification_preferences" FOR EACH ROW EXECUTE FUNCTION "public"."log_notification_preferences_activity"();

CREATE OR REPLACE TRIGGER "settings_log_activity" AFTER UPDATE ON "public"."settings" FOR EACH ROW EXECUTE FUNCTION "public"."log_settings_activity"();

CREATE OR REPLACE TRIGGER "settings_notify_preferences_updated" AFTER UPDATE ON "public"."settings" FOR EACH ROW EXECUTE FUNCTION "public"."notify_preferences_updated"();

CREATE OR REPLACE TRIGGER "trg_max_google_accounts" BEFORE INSERT ON "public"."google_accounts" FOR EACH ROW EXECUTE FUNCTION "public"."enforce_max_google_accounts"();

ALTER TABLE ONLY "public"."activity_log"
    ADD CONSTRAINT "activity_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."calendar_events"
    ADD CONSTRAINT "calendar_events_google_account_id_fkey" FOREIGN KEY ("google_account_id") REFERENCES "public"."google_accounts"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."calendar_events"
    ADD CONSTRAINT "calendar_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."google_accounts"
    ADD CONSTRAINT "google_accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."google_calendars"
    ADD CONSTRAINT "google_calendars_google_account_id_fkey" FOREIGN KEY ("google_account_id") REFERENCES "public"."google_accounts"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."google_calendars"
    ADD CONSTRAINT "google_calendars_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."note_events"
    ADD CONSTRAINT "note_events_calendar_event_id_fkey" FOREIGN KEY ("calendar_event_id") REFERENCES "public"."calendar_events"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."note_events"
    ADD CONSTRAINT "note_events_note_id_fkey" FOREIGN KEY ("note_id") REFERENCES "public"."notes"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."note_events"
    ADD CONSTRAINT "note_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."notes"
    ADD CONSTRAINT "notes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."notification_preferences"
    ADD CONSTRAINT "notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_calendar_event_id_fkey" FOREIGN KEY ("calendar_event_id") REFERENCES "public"."calendar_events"("id") ON DELETE SET NULL;

ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."settings"
    ADD CONSTRAINT "settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;

CREATE POLICY "Policy with table joins" ON "public"."profiles" FOR UPDATE USING (("auth"."uid"() = "id")) WITH CHECK (("auth"."uid"() = "id"));

CREATE POLICY "User can add settigs" ON "public"."settings" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));

CREATE POLICY "User can update own settings" ON "public"."settings" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));

CREATE POLICY "User can view own settings" ON "public"."settings" FOR SELECT USING (("auth"."uid"() = "user_id"));

CREATE POLICY "Users can read their own events" ON "public"."calendar_events" FOR SELECT USING (("auth"."uid"() = "user_id"));

ALTER TABLE "public"."activity_log" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "activity_log_select_own" ON "public"."activity_log" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));

ALTER TABLE "public"."calendar_events" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "calendar_events_manage_own" ON "public"."calendar_events" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));

ALTER TABLE "public"."google_accounts" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "google_accounts_manage_own" ON "public"."google_accounts" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));

ALTER TABLE "public"."google_calendars" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "google_calendars_manage_own" ON "public"."google_calendars" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));

ALTER TABLE "public"."note_events" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "note_events_delete_own" ON "public"."note_events" FOR DELETE TO "authenticated" USING (("auth"."uid"() = "user_id"));

CREATE POLICY "note_events_insert_own" ON "public"."note_events" FOR INSERT TO "authenticated" WITH CHECK ((("auth"."uid"() = "user_id") AND (EXISTS ( SELECT 1
   FROM "public"."notes" "n"
  WHERE (("n"."id" = "note_events"."note_id") AND ("n"."user_id" = "auth"."uid"())))) AND (EXISTS ( SELECT 1
   FROM "public"."calendar_events" "e"
  WHERE (("e"."id" = "note_events"."calendar_event_id") AND ("e"."user_id" = "auth"."uid"()))))));

CREATE POLICY "note_events_select_own" ON "public"."note_events" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));

ALTER TABLE "public"."notes" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."notification_preferences" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "notification_preferences_insert_own" ON "public"."notification_preferences" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));

CREATE POLICY "notification_preferences_select_own" ON "public"."notification_preferences" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));

CREATE POLICY "notification_preferences_update_own" ON "public"."notification_preferences" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));

ALTER TABLE "public"."notifications" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "notifications_delete_own" ON "public"."notifications" FOR DELETE TO "authenticated" USING (("auth"."uid"() = "user_id"));

CREATE POLICY "notifications_select_own" ON "public"."notifications" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));

CREATE POLICY "notifications_update_own" ON "public"."notifications" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));

ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_insert_own" ON "public"."profiles" FOR INSERT WITH CHECK (("auth"."uid"() = "id"));

CREATE POLICY "profiles_select_own" ON "public"."profiles" FOR SELECT USING (("auth"."uid"() = "id"));

ALTER TABLE "public"."settings" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user can add policy" ON "public"."notes" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));

CREATE POLICY "user can delete policy" ON "public"."notes" FOR DELETE USING (("auth"."uid"() = "user_id"));

CREATE POLICY "user can update policy" ON "public"."notes" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));

CREATE POLICY "user can view notes" ON "public"."notes" FOR SELECT USING (("auth"."uid"() = "user_id"));

GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";

REVOKE ALL ON FUNCTION "public"."dismiss_cancelled_event"("target_event_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."dismiss_cancelled_event"("target_event_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."dismiss_cancelled_event"("target_event_id" "uuid") TO "service_role";

GRANT ALL ON FUNCTION "public"."enforce_max_google_accounts"() TO "anon";
GRANT ALL ON FUNCTION "public"."enforce_max_google_accounts"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."enforce_max_google_accounts"() TO "service_role";

GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."log_activity"("target_user_id" "uuid", "activity" "text", "activity_title" "text", "activity_details" "text", "activity_entity_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."log_activity"("target_user_id" "uuid", "activity" "text", "activity_title" "text", "activity_details" "text", "activity_entity_id" "uuid") TO "service_role";

GRANT ALL ON FUNCTION "public"."log_calendar_event_activity"() TO "anon";
GRANT ALL ON FUNCTION "public"."log_calendar_event_activity"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_calendar_event_activity"() TO "service_role";

GRANT ALL ON FUNCTION "public"."log_google_account_activity"() TO "anon";
GRANT ALL ON FUNCTION "public"."log_google_account_activity"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_google_account_activity"() TO "service_role";

GRANT ALL ON FUNCTION "public"."log_note_activity"() TO "anon";
GRANT ALL ON FUNCTION "public"."log_note_activity"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_note_activity"() TO "service_role";

GRANT ALL ON FUNCTION "public"."log_notification_preferences_activity"() TO "anon";
GRANT ALL ON FUNCTION "public"."log_notification_preferences_activity"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_notification_preferences_activity"() TO "service_role";

GRANT ALL ON FUNCTION "public"."log_settings_activity"() TO "anon";
GRANT ALL ON FUNCTION "public"."log_settings_activity"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_settings_activity"() TO "service_role";

GRANT ALL ON FUNCTION "public"."notify_calendar_event_cancelled"() TO "anon";
GRANT ALL ON FUNCTION "public"."notify_calendar_event_cancelled"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."notify_calendar_event_cancelled"() TO "service_role";

GRANT ALL ON FUNCTION "public"."notify_calendar_event_created"() TO "anon";
GRANT ALL ON FUNCTION "public"."notify_calendar_event_created"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."notify_calendar_event_created"() TO "service_role";

GRANT ALL ON FUNCTION "public"."notify_calendar_event_deleted"() TO "anon";
GRANT ALL ON FUNCTION "public"."notify_calendar_event_deleted"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."notify_calendar_event_deleted"() TO "service_role";

GRANT ALL ON FUNCTION "public"."notify_google_account_change"() TO "anon";
GRANT ALL ON FUNCTION "public"."notify_google_account_change"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."notify_google_account_change"() TO "service_role";

GRANT ALL ON FUNCTION "public"."notify_preferences_updated"() TO "anon";
GRANT ALL ON FUNCTION "public"."notify_preferences_updated"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."notify_preferences_updated"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."profile_author"("target_user_id" "uuid", OUT "author_name" "text", OUT "author_email" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."profile_author"("target_user_id" "uuid", OUT "author_name" "text", OUT "author_email" "text") TO "service_role";

GRANT ALL ON FUNCTION "public"."rls_auto_enable"() TO "anon";
GRANT ALL ON FUNCTION "public"."rls_auto_enable"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."rls_auto_enable"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."should_notify"("target_user_id" "uuid", "notification_type" "text", "notification_source" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."should_notify"("target_user_id" "uuid", "notification_type" "text", "notification_source" "text") TO "service_role";

REVOKE ALL ON FUNCTION "public"."verify_cron_secret"("candidate" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."verify_cron_secret"("candidate" "text") TO "service_role";

GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."activity_log" TO "authenticated";
GRANT ALL ON TABLE "public"."activity_log" TO "service_role";

GRANT ALL ON TABLE "public"."calendar_events" TO "anon";
GRANT ALL ON TABLE "public"."calendar_events" TO "authenticated";
GRANT ALL ON TABLE "public"."calendar_events" TO "service_role";

GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "public"."google_accounts" TO "anon";
GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "public"."google_accounts" TO "authenticated";
GRANT ALL ON TABLE "public"."google_accounts" TO "service_role";

GRANT SELECT("id") ON TABLE "public"."google_accounts" TO "authenticated";

GRANT SELECT("user_id") ON TABLE "public"."google_accounts" TO "authenticated";

GRANT SELECT("google_user_id") ON TABLE "public"."google_accounts" TO "authenticated";

GRANT SELECT("email") ON TABLE "public"."google_accounts" TO "authenticated";

GRANT SELECT("display_name") ON TABLE "public"."google_accounts" TO "authenticated";

GRANT SELECT("picture_url") ON TABLE "public"."google_accounts" TO "authenticated";

GRANT SELECT("expires_at") ON TABLE "public"."google_accounts" TO "authenticated";

GRANT SELECT("scopes") ON TABLE "public"."google_accounts" TO "authenticated";

GRANT SELECT("is_active") ON TABLE "public"."google_accounts" TO "authenticated";

GRANT SELECT("created_at") ON TABLE "public"."google_accounts" TO "authenticated";

GRANT SELECT("updated_at") ON TABLE "public"."google_accounts" TO "authenticated";

GRANT ALL ON TABLE "public"."google_calendars" TO "anon";
GRANT ALL ON TABLE "public"."google_calendars" TO "authenticated";
GRANT ALL ON TABLE "public"."google_calendars" TO "service_role";

GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."note_events" TO "authenticated";
GRANT ALL ON TABLE "public"."note_events" TO "service_role";

GRANT ALL ON TABLE "public"."notes" TO "anon";
GRANT ALL ON TABLE "public"."notes" TO "authenticated";
GRANT ALL ON TABLE "public"."notes" TO "service_role";

GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "public"."notification_preferences" TO "authenticated";
GRANT ALL ON TABLE "public"."notification_preferences" TO "service_role";

GRANT SELECT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."notifications" TO "authenticated";
GRANT ALL ON TABLE "public"."notifications" TO "service_role";

GRANT UPDATE("read_at") ON TABLE "public"."notifications" TO "authenticated";

GRANT ALL ON TABLE "public"."profiles" TO "anon";
GRANT ALL ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";

GRANT ALL ON TABLE "public"."settings" TO "anon";
GRANT ALL ON TABLE "public"."settings" TO "authenticated";
GRANT ALL ON TABLE "public"."settings" TO "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";

