begin;

create table public.event_guests (
  event_id uuid not null references public.calendar_events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  email text not null check (char_length(email) between 3 and 320),
  name text check (char_length(name) <= 200),
  response text check (response in ('needsAction', 'accepted', 'declined', 'tentative')),
  primary key (event_id, email)
);

create index event_guests_person_idx on public.event_guests (user_id, email);

alter table public.event_guests enable row level security;

create policy "People read the guests of their own events" on public.event_guests
  for select to authenticated using ((select auth.uid()) = user_id);

create policy assistants_have_no_access on public.event_guests
  as restrictive for all to authenticated using (not (select private.is_assistant_request()));

grant select on table public.event_guests to authenticated;
grant select, insert, update, delete on table public.event_guests to service_role;

create function public.replace_event_guests(account uuid, events jsonb)
returns void
language sql
set search_path = ''
as $$
  with incoming as (
    select e.id as event_id, e.user_id, item -> 'guests' as guests
    from jsonb_array_elements(events) item
    join public.calendar_events e
      on e.google_account_id = account
      and e.calendar_id = item ->> 'calendar_id'
      and e.external_event_id = item ->> 'external_event_id'
  ), wanted as (
    select distinct on (i.event_id, lower(guest ->> 'email'))
      i.event_id, i.user_id, lower(guest ->> 'email') as email, guest ->> 'name' as name, guest ->> 'response' as response
    from incoming i, jsonb_array_elements(i.guests) guest
  ), gone as (
    delete from public.event_guests g
    using incoming i
    where g.event_id = i.event_id
      and not exists (select 1 from wanted w where w.event_id = g.event_id and w.email = g.email)
  )
  insert into public.event_guests as g (event_id, user_id, email, name, response)
  select event_id, user_id, email, name, response from wanted
  on conflict (event_id, email) do update set name = excluded.name, response = excluded.response
  where (g.name, g.response) is distinct from (excluded.name, excluded.response);
$$;

revoke all on function public.replace_event_guests(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.replace_event_guests(uuid, jsonb) to service_role;

create function private.people_in_events()
returns table (event_id uuid, email text, name text)
language sql
stable
set search_path = ''
as $$
  with own as (
    select lower(a.email) as email from public.google_accounts a where a.user_id = (select auth.uid())
  ), everybody as (
    select e.id as event_id, lower(e.organizer_email) as email, e.organizer_name as name
    from public.calendar_events e
    where e.user_id = (select auth.uid()) and e.organizer_email is not null
    union all
    select g.event_id, g.email, g.name from public.event_guests g where g.user_id = (select auth.uid())
  )
  select p.event_id, p.email, max(nullif(btrim(p.name), ''))
  from everybody p
  where p.email not in (select own.email from own)
    and p.email not like '%.calendar.google.com'
  group by p.event_id, p.email;
$$;

create function private.has_text(term text, variadic fields text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(btrim(term), '') = '' or exists (
    select 1 from unnest(fields) field
    where field ilike '%' || replace(replace(replace(btrim(term), '\', '\\'), '%', '\%'), '_', '\_') || '%'
  );
$$;

create function public.filter_events(
  term text default null,
  person text default null,
  account uuid default null,
  own_events boolean default false,
  answer text default null,
  has_note boolean default null,
  kind text default null,
  from_time timestamptz default null,
  to_time timestamptz default null,
  max_rows integer default 300
)
returns setof public.calendar_events
language sql
stable
set search_path = ''
as $$
  select e.*
  from public.calendar_events e
  where e.user_id = (select auth.uid())
    and (filter_events.account is null or e.google_account_id = filter_events.account)
    and (not own_events or e.is_internal)
    and (answer is null or e.response_status = answer)
    and (has_note is null or has_note = exists (select 1 from public.note_events n where n.calendar_event_id = e.id))
    and (kind is null
      or (kind = 'call' and e.meeting_url is not null)
      or (kind = 'repeats' and e.recurring_event_id is not null)
      or (kind = 'all_day' and e.all_day)
      or (kind = 'cancelled' and e.status = 'cancelled'))
    and (from_time is null or e.end_at >= from_time)
    and (to_time is null or e.start_at <= to_time)
    and (person is null or e.id in (select p.event_id from private.people_in_events() p where p.email = lower(filter_events.person)))
    and (
      private.has_text(term, e.title, e.description, e.location)
      or e.id in (select p.event_id from private.people_in_events() p where private.has_text(term, p.name, p.email))
    )
  order by abs(extract(epoch from e.start_at - now()))
  limit least(greatest(max_rows, 1), 500);
$$;

create function public.event_filter_options()
returns jsonb
language sql
stable
set search_path = ''
as $$
  with mine as (
    select e.*, exists (select 1 from public.note_events n where n.calendar_event_id = e.id) as has_note
    from public.calendar_events e
    where e.user_id = (select auth.uid())
  ), people as (
    select p.email, max(p.name) as name, count(*) as total
    from private.people_in_events() p
    group by p.email
    order by total desc, p.email
    limit 100
  )
  select jsonb_build_object(
    'people', (select coalesce(jsonb_agg(jsonb_build_object('email', email, 'name', name, 'total', total) order by total desc, email), '[]') from people),
    'accounts', (select coalesce(jsonb_object_agg(id, total), '{}') from (select google_account_id as id, count(*) as total from mine where google_account_id is not null group by 1) a),
    'own', (select count(*) from mine where is_internal),
    'answers', (select coalesce(jsonb_object_agg(response_status, total), '{}') from (select response_status, count(*) as total from mine where response_status is not null group by 1) r),
    'with_note', (select count(*) from mine where has_note),
    'without_note', (select count(*) from mine where not has_note),
    'call', (select count(*) from mine where meeting_url is not null),
    'repeats', (select count(*) from mine where recurring_event_id is not null),
    'all_day', (select count(*) from mine where all_day),
    'cancelled', (select count(*) from mine where status = 'cancelled')
  );
$$;

create function private.grouped_notes(term text, person text, account uuid)
returns table (note_id uuid, section text, event_id uuid, event_count bigint, sort_at timestamptz)
language sql
stable
set search_path = ''
as $$
  with linked as (
    select l.note_id, e.id as event_id, e.start_at, e.google_account_id,
      e.end_at > now() and e.status <> 'cancelled' as is_coming,
      count(*) over (partition by l.note_id) as event_count
    from public.note_events l
    join public.calendar_events e on e.id = l.calendar_event_id
    where l.user_id = (select auth.uid())
  ), shown as (
    select distinct on (l.note_id) l.*
    from linked l
    order by l.note_id, l.is_coming desc,
      case when l.is_coming then l.start_at end asc nulls last,
      l.start_at desc
  )
  select n.id,
    case when s.note_id is null then 'alone' when s.is_coming then 'coming' else 'past' end,
    s.event_id,
    coalesce(s.event_count, 0),
    coalesce(s.start_at, n.updated_at)
  from public.notes n
  left join shown s on s.note_id = n.id
  where n.user_id = (select auth.uid())
    and (grouped_notes.account is null or exists (select 1 from linked l where l.note_id = n.id and l.google_account_id = grouped_notes.account))
    and (grouped_notes.person is null or exists (
      select 1 from linked l join private.people_in_events() p on p.event_id = l.event_id
      where l.note_id = n.id and p.email = lower(grouped_notes.person)
    ))
    and (
      private.has_text(term, n.title, n.content_text)
      or exists (
        select 1 from linked l join private.people_in_events() p on p.event_id = l.event_id
        where l.note_id = n.id and private.has_text(term, p.name, p.email)
      )
    );
$$;

create function public.note_sections(term text default null, person text default null, account uuid default null)
returns table (section text, total bigint)
language sql
stable
set search_path = ''
as $$
  select g.section, count(*) from private.grouped_notes(term, person, account) g group by g.section;
$$;

create function public.filter_notes(
  in_section text,
  term text default null,
  person text default null,
  account uuid default null,
  page_size integer default 20,
  page_start integer default 0
)
returns table (
  id uuid, user_id uuid, title text, content text, content_text text, created_at timestamptz, updated_at timestamptz,
  event_id uuid, event_title text, event_start_at timestamptz, event_all_day boolean, event_account_id uuid, event_count bigint
)
language sql
stable
set search_path = ''
as $$
  select n.id, n.user_id, n.title, n.content, n.content_text, n.created_at, n.updated_at,
    e.id, e.title, e.start_at, e.all_day, e.google_account_id, g.event_count
  from private.grouped_notes(term, person, account) g
  join public.notes n on n.id = g.note_id
  left join public.calendar_events e on e.id = g.event_id
  where g.section = in_section
  order by case when in_section = 'coming' then g.sort_at end asc, case when in_section <> 'coming' then g.sort_at end desc, n.id
  limit least(greatest(page_size, 1), 100)
  offset greatest(page_start, 0);
$$;

revoke all on function private.people_in_events(), private.has_text(text, text[]), private.grouped_notes(text, text, uuid) from public, anon;
grant execute on function private.people_in_events(), private.has_text(text, text[]), private.grouped_notes(text, text, uuid) to authenticated;
revoke all on function
  public.filter_events(text, text, uuid, boolean, text, boolean, text, timestamptz, timestamptz, integer),
  public.event_filter_options(),
  public.note_sections(text, text, uuid),
  public.filter_notes(text, text, text, uuid, integer, integer)
from public, anon;
grant execute on function
  public.filter_events(text, text, uuid, boolean, text, boolean, text, timestamptz, timestamptz, integer),
  public.event_filter_options(),
  public.note_sections(text, text, uuid),
  public.filter_notes(text, text, text, uuid, integer, integer)
to authenticated;

commit;
