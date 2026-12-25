begin;

alter table public.notes
  alter column content_text set expression as (regexp_replace(coalesce(content, ''), '<[^<>]+>', ' ', 'g'));

create function private.refuse_over_limit(message text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception '%', message using errcode = 'PT413';
end;
$$;

create function private.check_text_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'notes' then
    if length(new.title) > 1000 then
      perform private.refuse_over_limit('The title is too long. Use up to 1,000 characters.');
    elsif length(new.content) > 500000 then
      perform private.refuse_over_limit('This note is too long. Split it into several notes.');
    end if;
  elsif tg_table_name = 'calendar_events' then
    if new.google_account_id is not null then
      return new;
    elsif length(new.title) > 1000 then
      perform private.refuse_over_limit('The title is too long. Use up to 1,000 characters.');
    elsif length(new.location) > 2000 then
      perform private.refuse_over_limit('The location is too long. Use up to 2,000 characters.');
    elsif length(new.description) > 50000 then
      perform private.refuse_over_limit('The description is too long. Use up to 50,000 characters.');
    end if;
  elsif tg_table_name = 'settings' then
    if length(new.preferences::text) > 100000 then
      perform private.refuse_over_limit('These settings are too large to save.');
    end if;
  elsif tg_table_name = 'profiles' then
    if greatest(length(new.first_name), length(new.last_name)) > 200 then
      perform private.refuse_over_limit('This name is too long. Use up to 200 characters.');
    end if;
  end if;

  return new;
end;
$$;

create function private.check_change_rate(person uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.activity_log a where a.user_id = person and a.created_at > now() - interval '1 hour') > 20000 then
    perform private.refuse_over_limit('Too many changes in a short time. Try again in an hour.');
  end if;
end;
$$;

create function private.check_note_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  person uuid;
  grows boolean := true;
begin
  for person in select distinct n.user_id from changed_rows n loop
    perform pg_advisory_xact_lock(hashtextextended('limits:' || person, 0));
    perform private.check_change_rate(person);

    if tg_op = 'INSERT' and (select count(*) from public.notes n where n.user_id = person) > 5000 then
      perform private.refuse_over_limit('You have reached the limit of 5,000 notes. Delete some to add new ones.');
    end if;

    if tg_op = 'UPDATE' then
      grows := (select coalesce(sum(length(n.content)), 0) from changed_rows n where n.user_id = person)
        > (select coalesce(sum(length(n.content)), 0) from previous_rows n where n.user_id = person);
    end if;

    if grows and (
      select sum(pg_column_size(n.content)::bigint + pg_column_size(n.content_text)) from public.notes n where n.user_id = person
    ) > 20971520 then
      perform private.refuse_over_limit('Your notes take up too much space. Delete or shorten some of them.');
    end if;
  end loop;

  return null;
end;
$$;

create function private.check_event_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  person uuid;
begin
  for person in select distinct e.user_id from changed_rows e where e.google_account_id is null loop
    perform pg_advisory_xact_lock(hashtextextended('limits:' || person, 0));
    perform private.check_change_rate(person);

    if tg_op = 'INSERT' and (
      select count(*) from public.calendar_events e where e.user_id = person and e.google_account_id is null
    ) > 10000 then
      perform private.refuse_over_limit('You have reached the limit of 10,000 events. Delete some to add new ones.');
    end if;
  end loop;

  return null;
end;
$$;

create function private.check_link_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  person uuid;
begin
  for person in select distinct l.user_id from changed_rows l loop
    perform pg_advisory_xact_lock(hashtextextended('limits:' || person, 0));

    if (select count(*) from public.note_events l where l.user_id = person) > 20000 then
      perform private.refuse_over_limit('You have reached the limit of 20,000 links between notes and events.');
    end if;
  end loop;

  return null;
end;
$$;

alter table private.activity_undo add column position bigint generated always as identity;
drop index private.activity_undo_user_idx;
create index activity_undo_user_idx on private.activity_undo (user_id, position desc);

create function private.trim_undo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  outdated uuid[];
begin
  outdated := array(
    select k.activity_id
    from (
      select u.activity_id,
        row_number() over newest as place,
        sum(pg_column_size(u.before)) over newest as space
      from private.activity_undo u
      where u.user_id = new.user_id
      window newest as (order by u.position desc)
    ) k
    where k.place > 1 and (k.place > 1000 or k.space > 20971520)
  );

  if cardinality(outdated) > 0 then
    delete from private.activity_undo u where u.activity_id = any (outdated);
    update public.activity_log a set restorable_until = null where a.id = any (outdated);
  end if;

  return null;
end;
$$;

create function private.trim_history()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.activity_log a
  where a.id = any (array(
    select l.id
    from (select h.id, row_number() over (partition by h.user_id order by h.created_at desc, h.id) as place from public.activity_log h) l
    where l.place > 10000
  ));

  delete from public.notifications n
  where n.id = any (array(
    select l.id
    from (select h.id, row_number() over (partition by h.user_id order by h.created_at desc, h.id) as place from public.notifications h) l
    where l.place > 5000
  ));
$$;

create trigger notes_text_limits before insert or update of title, content on public.notes
  for each row execute function private.check_text_limits();
create trigger calendar_events_text_limits before insert or update of title, location, description on public.calendar_events
  for each row execute function private.check_text_limits();
create trigger settings_text_limits before insert or update of preferences on public.settings
  for each row execute function private.check_text_limits();
create trigger profiles_text_limits before insert or update of first_name, last_name on public.profiles
  for each row execute function private.check_text_limits();

create trigger notes_limits_added after insert on public.notes
  referencing new table as changed_rows
  for each statement execute function private.check_note_limits();
create trigger notes_limits_changed after update on public.notes
  referencing old table as previous_rows new table as changed_rows
  for each statement execute function private.check_note_limits();
create trigger calendar_events_limits_added after insert on public.calendar_events
  referencing new table as changed_rows
  for each statement execute function private.check_event_limits();
create trigger calendar_events_limits_changed after update on public.calendar_events
  referencing new table as changed_rows
  for each statement execute function private.check_event_limits();
create trigger note_events_limits_added after insert on public.note_events
  referencing new table as changed_rows
  for each statement execute function private.check_link_limits();
create trigger activity_undo_trim after insert on private.activity_undo
  for each row execute function private.trim_undo();

create or replace function public.assistant_replace_in_note(target_note_id uuid, find_text text, new_text text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := private.changing_assistant_user();
  blank constant text := E' \t\r\n' || chr(160);
  target public.notes;
  pattern text;
  replacement text;
  token text;
  found_here integer;
  found_total integer := 0;
  in_link boolean := false;
  found_in_link boolean := false;
  parts text[] := '{}';
  next_content text;
begin
  perform private.require_length(find_text, 10000);
  perform private.require_length(new_text, 10000);

  if coalesce(btrim(find_text, blank), '') = '' then
    raise exception 'text_not_found' using errcode = 'no_data_found';
  end if;

  select n.* into target
  from public.notes n
  where n.id = target_note_id and n.user_id = owner_id
  for update;

  if not found then
    raise exception 'not_found' using errcode = 'no_data_found';
  end if;

  pattern := regexp_replace(private.escape_note_text(btrim(find_text, blank)), '([][\\.^$*+?(){}|-])', '\\\1', 'g');
  pattern := regexp_replace(pattern, '[' || blank || ']+', '(?:[' || blank || ']|&nbsp;)+', 'g');
  replacement := regexp_replace(private.escape_note_text(btrim(coalesce(new_text, ''), blank)), '\r?\n', '<br>', 'g');
  replacement := replace(replacement, '\', '\\');

  for token in
    select m[1]
    from regexp_matches(target.content, '(<(?:"[^"]*"|''[^'']*''|[^''"<>])*>|[^<]+|<)', 'g') with ordinality as t(m, position)
    order by position
  loop
    if token ~ '^<.' then
      if token ~* '^<a[\s>]' then in_link := true; end if;
      if token ~* '^</a[\s>]' then in_link := false; end if;
    else
      found_here := regexp_count(token, pattern);
      found_total := found_total + found_here;
      found_in_link := found_in_link or (in_link and found_here > 0);
      if found_here > 0 then
        token := regexp_replace(token, pattern, replacement);
      end if;
    end if;

    parts := array_append(parts, token);
  end loop;

  if found_total = 0 then
    raise exception 'text_not_found' using errcode = 'no_data_found';
  end if;

  if found_total > 1 then
    raise exception 'text_repeats' using errcode = 'invalid_parameter_value';
  end if;

  if found_in_link then
    raise exception 'text_in_link' using errcode = 'invalid_parameter_value';
  end if;

  next_content := array_to_string(parts, '');
  perform private.require_length(next_content, 500000);
  perform set_config('planify.change_id', '', true);

  update public.notes n
  set content = next_content,
      updated_at = now()
  where n.id = target.id;

  return jsonb_build_object('id', target.id, 'change_id', private.last_change_id());
end;
$$;

do $$
declare
  target regprocedure;
begin
  for target in
    select p.oid::regprocedure
    from pg_proc p
    where p.pronamespace = 'private'::regnamespace
      and p.proname in (
        'refuse_over_limit', 'check_text_limits', 'check_change_rate', 'check_note_limits', 'check_event_limits',
        'check_link_limits', 'trim_undo', 'trim_history'
      )
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', target);
  end loop;
end;
$$;

alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated;

select cron.schedule('trim-history', '23 * * * *', $$select private.trim_history()$$);

commit;
