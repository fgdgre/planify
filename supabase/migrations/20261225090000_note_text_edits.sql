begin;

create function private.escape_note_text(value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(replace(replace(value, '&', '&amp;'), '<', '&lt;'), '>', '&gt;');
$$;

create function public.assistant_replace_in_note(target_note_id uuid, find_text text, new_text text)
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
  next_content text := '';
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
    from regexp_matches(target.content, '(<(?:"[^"]*"|''[^'']*''|[^''">])*>|[^<]+|<)', 'g') with ordinality as t(m, position)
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

    next_content := next_content || token;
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

  perform private.require_length(next_content, 500000);
  perform set_config('planify.change_id', '', true);

  update public.notes n
  set content = next_content,
      updated_at = now()
  where n.id = target.id;

  return jsonb_build_object('id', target.id, 'change_id', private.last_change_id());
end;
$$;

drop function public.assistant_update_note(uuid, text, text, boolean);

create function public.assistant_update_note(
  target_note_id uuid,
  new_title text default null,
  new_content text default null,
  append boolean default false,
  expected_version timestamptz default null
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

  if expected_version is not null and target.updated_at is distinct from expected_version then
    raise exception 'changed_since' using errcode = 'invalid_parameter_value';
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

revoke all on function private.escape_note_text(text) from public, anon, authenticated, service_role;
revoke all on function public.assistant_replace_in_note(uuid, text, text) from public, anon, authenticated, service_role;
revoke all on function public.assistant_update_note(uuid, text, text, boolean, timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.assistant_replace_in_note(uuid, text, text) to authenticated;
grant execute on function public.assistant_update_note(uuid, text, text, boolean, timestamptz) to authenticated;

commit;
