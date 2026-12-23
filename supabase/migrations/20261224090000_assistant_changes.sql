begin;

alter table public.activity_log
  add column assistant_name text,
  add column restorable_until timestamptz,
  add column restored_at timestamptz;

alter table public.activity_log drop constraint activity_log_action_check;
alter table public.activity_log add constraint activity_log_action_check check (action in (
  'event_created', 'event_updated', 'event_deleted', 'event_removed', 'event_restored',
  'note_created', 'note_updated', 'note_deleted', 'note_restored', 'note_links_changed',
  'account_connected', 'account_disconnected',
  'preferences_updated', 'notification_preferences_updated',
  'assistant_changes_allowed', 'assistant_changes_blocked'
));

create table private.assistant_permissions (
  user_id uuid not null references public.profiles (id) on delete cascade,
  client_id uuid not null references auth.oauth_clients (id) on delete cascade,
  allowed_at timestamptz not null default now(),
  primary key (user_id, client_id)
);

create table private.activity_undo (
  activity_id uuid primary key references public.activity_log (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  client_id uuid,
  kind text not null check (kind in ('deleted', 'updated', 'links')),
  before jsonb not null,
  created_at timestamptz not null default now()
);

create index activity_undo_user_idx on private.activity_undo (user_id);
create index activity_undo_created_idx on private.activity_undo (created_at);

alter table private.assistant_permissions enable row level security;
alter table private.activity_undo enable row level security;
revoke all on private.assistant_permissions, private.activity_undo from public, anon, authenticated, service_role;

create function private.assistant_client_id()
returns uuid
language sql
stable
set search_path = ''
as $$
  select nullif(auth.jwt() ->> 'client_id', '')::uuid;
$$;

create function private.assistant_may_change()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_assistant_request() and private.request_may_read() and exists (
    select 1
    from private.assistant_permissions p
    join auth.oauth_consents c on c.user_id = p.user_id and c.client_id = p.client_id
    where p.user_id = auth.uid()
      and p.client_id = private.assistant_client_id()
      and c.revoked_at is null
      and p.allowed_at >= c.granted_at
  );
$$;

create function private.changing_assistant_user()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not private.assistant_may_change() then
    raise exception 'changes_not_allowed' using errcode = 'insufficient_privilege';
  end if;

  return auth.uid();
end;
$$;

create function private.is_restoring()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(current_setting('planify.restoring', true), '') = 'on';
$$;

create function private.record_change(
  target_user_id uuid,
  activity text,
  activity_title text,
  activity_details text,
  activity_entity_id uuid,
  undo_kind text default null,
  undo_before jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  assistant uuid;
  assistant_label text;
  entry_id uuid;
begin
  if not exists (select 1 from public.profiles p where p.id = target_user_id) then
    return null;
  end if;

  if private.is_assistant_request() then
    assistant := private.assistant_client_id();
    assistant_label := coalesce(
      (select nullif(left(trim(c.client_name), 60), '') from auth.oauth_clients c where c.id = assistant),
      'An unnamed app'
    );
  end if;

  insert into public.activity_log (user_id, action, title, details, entity_id, assistant_name, restorable_until)
  values (
    target_user_id,
    activity,
    coalesce(nullif(trim(activity_title), ''), 'Untitled'),
    nullif(trim(activity_details), ''),
    activity_entity_id,
    assistant_label,
    case when undo_kind is not null then now() + interval '30 days' end
  )
  returning id into entry_id;

  if undo_kind is not null then
    insert into private.activity_undo (activity_id, user_id, client_id, kind, before)
    values (entry_id, target_user_id, assistant, undo_kind, undo_before);
  end if;

  perform set_config('planify.change_id', entry_id::text, true);
  return entry_id;
end;
$$;

create function private.last_change_id()
returns text
language sql
stable
set search_path = ''
as $$
  select nullif(current_setting('planify.change_id', true), '');
$$;

create or replace function public.log_calendar_event_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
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

create or replace function public.log_note_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    perform private.record_change(
      new.user_id,
      case when private.is_restoring() then 'note_restored' else 'note_created' end,
      new.title, null, new.id
    );
  elsif tg_op = 'UPDATE' and (new.title is distinct from old.title or new.content is distinct from old.content) then
    perform private.record_change(
      new.user_id,
      case when private.is_restoring() then 'note_restored' else 'note_updated' end,
      new.title, null, new.id,
      'updated', jsonb_build_object('notes', jsonb_build_array(to_jsonb(old) - 'content_text'))
    );
  elsif tg_op = 'DELETE' then
    perform private.record_change(
      old.user_id, 'note_deleted', old.title, null, null,
      'deleted', jsonb_build_object(
        'events', '[]'::jsonb,
        'notes', jsonb_build_array(to_jsonb(old) - 'content_text'),
        'links', (
          select coalesce(jsonb_agg(jsonb_build_object('note_id', l.note_id, 'calendar_event_id', l.calendar_event_id)), '[]'::jsonb)
          from public.note_events l
          where l.note_id = old.id
        )
      )
    );
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger calendar_events_log_activity on public.calendar_events;
create trigger calendar_events_log_activity
  after insert or update on public.calendar_events
  for each row execute function public.log_calendar_event_activity();
create trigger calendar_events_log_deletion
  before delete on public.calendar_events
  for each row execute function public.log_calendar_event_activity();

drop trigger notes_log_activity on public.notes;
create trigger notes_log_activity
  after insert or update on public.notes
  for each row execute function public.log_note_activity();
create trigger notes_log_deletion
  before delete on public.notes
  for each row execute function public.log_note_activity();

drop trigger calendar_events_notify_created on public.calendar_events;
create trigger calendar_events_notify_created
  after insert on public.calendar_events
  referencing new table as inserted_events
  for each statement
  when (coalesce(current_setting('planify.restoring', true), '') <> 'on')
  execute function public.notify_calendar_events_created();

create function private.remove_cancelled_events(target_user_id uuid, target_event_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.calendar_events;
  target_series text;
  removed_ids uuid[];
  own_event boolean;
begin
  select e.* into target
  from public.calendar_events e
  where e.id = target_event_id
    and e.user_id = target_user_id
    and e.status = 'cancelled'
  for update;

  if not found then
    return 0;
  end if;

  target_series := coalesce(target.recurring_event_id, substring(target.external_event_id from '^(.+)_\d{8}(?:T\d{6}Z)?$'));
  own_event := target.google_account_id is null;

  select array_agg(e.id) into removed_ids
  from public.calendar_events e
  where e.user_id = target_user_id
    and e.status = 'cancelled'
    and (
      e.id = target.id
      or (
        e.google_account_id = target.google_account_id
        and e.calendar_id = target.calendar_id
        and coalesce(e.recurring_event_id, substring(e.external_event_id from '^(.+)_\d{8}(?:T\d{6}Z)?$')) = target_series
      )
    );

  if not own_event then
    perform private.record_change(
      target_user_id, 'event_removed', target.title,
      case when cardinality(removed_ids) > 1 then cardinality(removed_ids) || ' cancelled events of the series' end,
      null,
      'deleted', jsonb_build_object(
        'events', (select jsonb_agg(to_jsonb(e)) from public.calendar_events e where e.id = any (removed_ids)),
        'notes', '[]'::jsonb,
        'links', (
          select coalesce(jsonb_agg(jsonb_build_object('note_id', l.note_id, 'calendar_event_id', l.calendar_event_id)), '[]'::jsonb)
          from public.note_events l
          where l.calendar_event_id = any (removed_ids)
        )
      )
    );
  end if;

  delete from public.calendar_events e where e.id = any (removed_ids);
  return cardinality(removed_ids);
end;
$$;

create or replace function public.dismiss_cancelled_event(target_event_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if private.is_assistant_request() then
    raise exception 'assistants cannot change events' using errcode = 'insufficient_privilege';
  end if;

  return private.remove_cancelled_events(auth.uid(), target_event_id) > 0;
end;
$$;

create function private.require_length(value text, longest integer)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if length(value) > longest then
    raise exception 'too_long' using errcode = 'invalid_parameter_value';
  end if;
end;
$$;

create function private.require_note_content(content text)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  perform private.require_length(content, 100000);

  if regexp_replace(content, '</?(p|strong|em|code|pre|ul|ol|li|h2|h3|blockquote)>|<br>', '', 'g') ~ '<' then
    raise exception 'bad_content' using errcode = 'invalid_parameter_value';
  end if;
end;
$$;

create function private.link_note_to_events(target_user_id uuid, note_ids uuid[], event_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  wanted_notes uuid[] := array(select distinct unnest(note_ids));
  wanted_events uuid[] := array(select distinct unnest(event_ids));
begin
  if cardinality(wanted_notes) > 50 or cardinality(wanted_events) > 50 then
    raise exception 'too_many' using errcode = 'invalid_parameter_value';
  end if;

  if (select count(*) from public.notes n where n.user_id = target_user_id and n.id = any (wanted_notes)) <> cardinality(wanted_notes)
    or (select count(*) from public.calendar_events e where e.user_id = target_user_id and e.id = any (wanted_events)) <> cardinality(wanted_events)
  then
    raise exception 'not_found' using errcode = 'no_data_found';
  end if;

  insert into public.note_events (note_id, calendar_event_id, user_id)
  select n, e, target_user_id
  from unnest(wanted_notes) n cross join unnest(wanted_events) e
  on conflict (note_id, calendar_event_id) do nothing;
end;
$$;

create function private.lock_own_event(target_user_id uuid, target_event_id uuid)
returns public.calendar_events
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.calendar_events;
begin
  select e.* into target
  from public.calendar_events e
  where e.id = target_event_id and e.user_id = target_user_id
  for update;

  if not found then
    raise exception 'not_found' using errcode = 'no_data_found';
  end if;

  if not target.is_internal or target.google_account_id is not null then
    raise exception 'google_event' using errcode = 'insufficient_privilege';
  end if;

  return target;
end;
$$;

create function public.assistant_create_event(
  new_title text,
  new_start timestamptz,
  new_end timestamptz,
  new_all_day boolean default false,
  new_location text default null,
  new_description text default null,
  note_ids uuid[] default '{}'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := private.changing_assistant_user();
  created_id uuid;
begin
  perform private.require_length(new_title, 500);
  perform private.require_length(new_location, 1000);
  perform private.require_length(new_description, 10000);

  if new_start is null or new_end is null or new_end < new_start then
    raise exception 'bad_time' using errcode = 'invalid_parameter_value';
  end if;

  insert into public.calendar_events (user_id, title, start_at, end_at, all_day, location, description, is_internal)
  values (
    owner_id, nullif(trim(new_title), ''), new_start, new_end, coalesce(new_all_day, false),
    nullif(trim(new_location), ''), nullif(trim(new_description), ''), true
  )
  returning id into created_id;

  if cardinality(note_ids) > 0 then
    perform private.link_note_to_events(owner_id, note_ids, array[created_id]);
  end if;

  return jsonb_build_object('id', created_id, 'change_id', private.last_change_id());
end;
$$;

create function public.assistant_update_event(target_event_id uuid, changes jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := private.changing_assistant_user();
  target public.calendar_events;
begin
  target := private.lock_own_event(owner_id, target_event_id);

  if changes ? 'title' then target.title := nullif(trim(changes ->> 'title'), ''); end if;
  if changes ? 'location' then target.location := nullif(trim(changes ->> 'location'), ''); end if;
  if changes ? 'description' then target.description := nullif(trim(changes ->> 'description'), ''); end if;
  if changes ? 'start_at' then target.start_at := (changes ->> 'start_at')::timestamptz; end if;
  if changes ? 'end_at' then target.end_at := (changes ->> 'end_at')::timestamptz; end if;
  if changes ? 'all_day' then target.all_day := (changes ->> 'all_day')::boolean; end if;

  perform private.require_length(target.title, 500);
  perform private.require_length(target.location, 1000);
  perform private.require_length(target.description, 10000);

  if target.start_at is null or target.end_at is null or target.all_day is null or target.end_at < target.start_at then
    raise exception 'bad_time' using errcode = 'invalid_parameter_value';
  end if;

  perform set_config('planify.change_id', '', true);

  update public.calendar_events e
  set title = target.title,
      location = target.location,
      description = target.description,
      start_at = target.start_at,
      end_at = target.end_at,
      all_day = target.all_day
  where e.id = target.id;

  return jsonb_build_object('id', target.id, 'change_id', private.last_change_id());
end;
$$;

create function public.assistant_delete_event(target_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := private.changing_assistant_user();
  target public.calendar_events;
begin
  target := private.lock_own_event(owner_id, target_event_id);
  delete from public.calendar_events e where e.id = target.id;

  return jsonb_build_object('id', target.id, 'change_id', private.last_change_id());
end;
$$;

create function public.assistant_remove_cancelled_event(target_event_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := private.changing_assistant_user();
  removed integer;
begin
  removed := private.remove_cancelled_events(owner_id, target_event_id);

  if removed = 0 then
    raise exception 'not_cancelled' using errcode = 'no_data_found';
  end if;

  return jsonb_build_object('id', target_event_id, 'removed', removed, 'change_id', private.last_change_id());
end;
$$;

create function public.assistant_create_note(new_title text, new_content text default '', event_ids uuid[] default '{}')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := private.changing_assistant_user();
  created_id uuid;
begin
  if coalesce(trim(new_title), '') = '' then
    raise exception 'no_title' using errcode = 'invalid_parameter_value';
  end if;

  perform private.require_length(new_title, 500);
  perform private.require_note_content(new_content);

  insert into public.notes (user_id, title, content)
  values (owner_id, trim(new_title), coalesce(new_content, ''))
  returning id into created_id;

  if cardinality(event_ids) > 0 then
    perform private.link_note_to_events(owner_id, array[created_id], event_ids);
  end if;

  return jsonb_build_object('id', created_id, 'change_id', private.last_change_id());
end;
$$;

create function public.assistant_update_note(
  target_note_id uuid,
  new_title text default null,
  new_content text default null,
  append boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := private.changing_assistant_user();
  target public.notes;
  next_content text;
begin
  if new_title is not null and trim(new_title) = '' then
    raise exception 'no_title' using errcode = 'invalid_parameter_value';
  end if;

  perform private.require_length(new_title, 500);
  perform private.require_note_content(new_content);

  select n.* into target
  from public.notes n
  where n.id = target_note_id and n.user_id = owner_id
  for update;

  if not found then
    raise exception 'not_found' using errcode = 'no_data_found';
  end if;

  next_content := case
    when new_content is null then target.content
    when append then target.content || new_content
    else new_content
  end;

  if new_content is not null then
    perform private.require_length(next_content, 500000);
  end if;

  perform set_config('planify.change_id', '', true);

  update public.notes n
  set title = coalesce(trim(new_title), n.title),
      content = next_content,
      updated_at = now()
  where n.id = target.id;

  return jsonb_build_object('id', target.id, 'change_id', private.last_change_id());
end;
$$;

create function public.assistant_delete_note(target_note_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := private.changing_assistant_user();
begin
  delete from public.notes n where n.id = target_note_id and n.user_id = owner_id;

  if not found then
    raise exception 'not_found' using errcode = 'no_data_found';
  end if;

  return jsonb_build_object('id', target_note_id, 'change_id', private.last_change_id());
end;
$$;

create function public.assistant_change_note_links(
  target_note_id uuid,
  add_event_ids uuid[] default '{}',
  remove_event_ids uuid[] default '{}'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := private.changing_assistant_user();
  target public.notes;
  before_ids uuid[];
  after_ids uuid[];
  added text;
  removed text;
  change_id uuid;
begin
  select n.* into target
  from public.notes n
  where n.id = target_note_id and n.user_id = owner_id
  for update;

  if not found then
    raise exception 'not_found' using errcode = 'no_data_found';
  end if;

  before_ids := array(select l.calendar_event_id from public.note_events l where l.note_id = target.id order by 1);

  delete from public.note_events l
  where l.note_id = target.id and l.user_id = owner_id and l.calendar_event_id = any (coalesce(remove_event_ids, '{}'));

  perform private.link_note_to_events(owner_id, array[target.id], coalesce(add_event_ids, '{}'));

  after_ids := array(select l.calendar_event_id from public.note_events l where l.note_id = target.id order by 1);

  if after_ids is distinct from before_ids then
    select
      string_agg(coalesce(nullif(trim(e.title), ''), 'Untitled event'), ', ' order by e.start_at) filter (where not e.id = any (before_ids)),
      string_agg(coalesce(nullif(trim(e.title), ''), 'Untitled event'), ', ' order by e.start_at) filter (where not e.id = any (after_ids))
    into added, removed
    from public.calendar_events e
    where e.id = any (before_ids || after_ids);

    change_id := private.record_change(
      owner_id, 'note_links_changed', target.title,
      left(concat_ws('. ', 'Linked to ' || added, 'Unlinked from ' || removed), 500),
      target.id,
      'links', jsonb_build_object('note_id', target.id, 'event_ids', to_jsonb(before_ids))
    );
  end if;

  return jsonb_build_object('id', target.id, 'change_id', change_id, 'event_ids', to_jsonb(after_ids));
end;
$$;

create function private.restore_deleted(target_user_id uuid, before jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  link record;
begin
  insert into public.calendar_events (
    id, user_id, google_account_id, calendar_id, external_event_id, title, description, location, start_at, end_at, all_day,
    status, organizer_email, creator_email, html_link, etag, updated_at_google, synced_at, is_internal, organizer_name,
    meeting_url, recurring_event_id
  )
  select
    e.id, target_user_id, e.google_account_id, e.calendar_id, e.external_event_id, e.title, e.description, e.location, e.start_at, e.end_at, e.all_day,
    e.status, e.organizer_email, e.creator_email, e.html_link, e.etag, e.updated_at_google, e.synced_at, e.is_internal, e.organizer_name,
    e.meeting_url, e.recurring_event_id
  from jsonb_populate_recordset(null::public.calendar_events, before -> 'events') e
  where e.google_account_id is null
    or exists (select 1 from public.google_accounts a where a.id = e.google_account_id and a.user_id = target_user_id)
  on conflict do nothing;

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

create function private.restore_updated(target_user_id uuid, before jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  touched integer;
  total integer := 0;
begin
  update public.calendar_events e
  set title = o.title, description = o.description, location = o.location,
      start_at = o.start_at, end_at = o.end_at, all_day = o.all_day
  from jsonb_populate_recordset(null::public.calendar_events, coalesce(before -> 'events', '[]'::jsonb)) o
  where e.id = o.id and e.user_id = target_user_id and e.is_internal;
  get diagnostics touched = row_count;
  total := total + touched;

  update public.notes n
  set title = o.title, content = o.content, updated_at = now()
  from jsonb_populate_recordset(null::public.notes, coalesce(before -> 'notes', '[]'::jsonb)) o
  where n.id = o.id and n.user_id = target_user_id;
  get diagnostics touched = row_count;
  total := total + touched;

  return total > 0;
end;
$$;

create function private.restore_links(target_user_id uuid, before jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.notes;
  current_ids uuid[];
  wanted_ids uuid[] := array(select jsonb_array_elements_text(before -> 'event_ids')::uuid);
begin
  select n.* into target
  from public.notes n
  where n.id = (before ->> 'note_id')::uuid and n.user_id = target_user_id
  for update;

  if not found then
    return false;
  end if;

  current_ids := array(select l.calendar_event_id from public.note_events l where l.note_id = target.id order by 1);

  delete from public.note_events l
  where l.note_id = target.id and not l.calendar_event_id = any (wanted_ids);

  insert into public.note_events (note_id, calendar_event_id, user_id)
  select target.id, e.id, target_user_id
  from public.calendar_events e
  where e.user_id = target_user_id and e.id = any (wanted_ids)
  on conflict (note_id, calendar_event_id) do nothing;

  perform private.record_change(
    target_user_id, 'note_restored', target.title, 'Links to events', target.id,
    'links', jsonb_build_object('note_id', target.id, 'event_ids', to_jsonb(current_ids))
  );

  return true;
end;
$$;

create function public.restore_change(entry_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  undo private.activity_undo;
  restored boolean := true;
begin
  if private.is_assistant_request() then
    owner_id := private.changing_assistant_user();
  end if;

  select u.* into undo
  from private.activity_undo u
  where u.activity_id = entry_id
    and u.user_id = owner_id
    and u.created_at > now() - interval '30 days'
    and (not private.is_assistant_request() or u.client_id = private.assistant_client_id())
  for update;

  if not found then
    return 'not_found';
  end if;

  perform set_config('planify.restoring', 'on', true);

  if undo.kind = 'deleted' then
    delete from private.activity_undo u where u.activity_id = entry_id;
    perform private.restore_deleted(owner_id, undo.before);
  elsif undo.kind = 'updated' then
    restored := private.restore_updated(owner_id, undo.before);
  else
    restored := private.restore_links(owner_id, undo.before);
  end if;

  perform set_config('planify.restoring', '', true);

  if not restored then
    return 'gone';
  end if;

  delete from private.activity_undo u where u.activity_id = entry_id;
  update public.activity_log a set restored_at = now(), restorable_until = null where a.id = entry_id;

  return 'restored';
end;
$$;

create function public.assistants_allowed_to_change()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select case when private.is_assistant_request() then '{}'::uuid[] else array(
    select p.client_id
    from private.assistant_permissions p
    join auth.oauth_consents c on c.user_id = p.user_id and c.client_id = p.client_id
    where p.user_id = auth.uid()
      and c.revoked_at is null
      and p.allowed_at >= c.granted_at
  ) end;
$$;

create function public.set_assistant_changes(assistant_id uuid, allowed boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  assistant_label text;
  was_allowed boolean;
begin
  if auth.uid() is null or private.is_assistant_request() then
    raise exception 'only the person can decide this' using errcode = 'insufficient_privilege';
  end if;

  select coalesce(nullif(left(trim(o.client_name), 60), ''), 'An unnamed app') into assistant_label
  from auth.oauth_consents c
  join auth.oauth_clients o on o.id = c.client_id
  where c.user_id = auth.uid() and c.client_id = assistant_id and c.revoked_at is null;

  if not found then
    raise exception 'not_connected' using errcode = 'no_data_found';
  end if;

  was_allowed := assistant_id = any (public.assistants_allowed_to_change());

  if allowed is true then
    insert into private.assistant_permissions (user_id, client_id)
    values (auth.uid(), assistant_id)
    on conflict (user_id, client_id) do update set allowed_at = now();
  else
    delete from private.assistant_permissions p where p.user_id = auth.uid() and p.client_id = assistant_id;
  end if;

  if was_allowed is distinct from (allowed is true) then
    perform private.record_change(
      auth.uid(),
      case when allowed is true then 'assistant_changes_allowed' else 'assistant_changes_blocked' end,
      assistant_label, null, null
    );
  end if;

  return allowed is true;
end;
$$;

create function private.purge_activity_undo()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.activity_undo where created_at <= now() - interval '30 days';
$$;

select cron.schedule('purge-activity-undo', '17 3 * * *', $$select private.purge_activity_undo()$$);

do $$
declare
  target regprocedure;
begin
  for target in
    select p.oid::regprocedure
    from pg_proc p
    where p.pronamespace = 'private'::regnamespace
      and p.proname not in ('is_assistant_request', 'request_may_read')
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', target);
  end loop;

  for target in
    select p.oid::regprocedure
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and (p.proname like 'assistant\_%' or p.proname in ('assistants_allowed_to_change', 'set_assistant_changes', 'restore_change'))
  loop
    execute format('revoke all on function %s from public, anon, service_role', target);
    execute format('grant execute on function %s to authenticated', target);
  end loop;
end;
$$;

commit;
