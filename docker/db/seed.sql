\set person '00000000-0000-4000-8000-000000000001'
\set client 'a0000000-0000-4000-8000-000000000001'
\set studio 'a0000000-0000-4000-8000-000000000002'

begin;
set local session_replication_role = replica;

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
values (:'person', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'demo@planify.local', extensions.crypt('planify-demo-1', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '')
on conflict (id) do nothing;

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (:'person', :'person', jsonb_build_object('sub', :'person', 'email', 'demo@planify.local', 'email_verified', true), 'email', now(), now(), now())
on conflict do nothing;

insert into public.profiles (id, email, first_name, last_name) values (:'person', 'demo@planify.local', 'Demo', 'Person') on conflict do nothing;
insert into public.settings (user_id, preferences) values (:'person', jsonb_build_object('timeZone', 'Europe/Warsaw', 'accountNames', jsonb_build_object(:'client', 'Acme', :'studio', 'Studio'))) on conflict do nothing;

insert into public.google_accounts (id, user_id, google_user_id, email, display_name, access_token, refresh_token, expires_at) values
  (:'client', :'person', 'local-1', 'demo@acme.example', 'Demo at Acme', 'local', 'local', '2099-01-01'),
  (:'studio', :'person', 'local-2', 'demo@studio.example', 'Demo at Studio', 'local', 'local', '2099-01-01')
on conflict do nothing;

insert into public.google_calendars (user_id, google_account_id, calendar_id, summary, is_primary, selected, last_synced_at) values
  (:'person', :'client', 'demo@acme.example', 'Acme', true, true, now()),
  (:'person', :'studio', 'demo@studio.example', 'Studio', true, true, now())
on conflict do nothing;

create temp table plan (n int, title text, day int, starts time, hours numeric, account uuid, all_day boolean, answer text, place text, link text) on commit drop;
insert into plan values
  (1, 'Acme standup', 0, '09:00', 0.5, :'client', false, 'accepted', null, 'https://meet.google.com/abc-defg-hij'),
  (2, 'Client call', 0, '11:00', 1, :'client', false, 'accepted', null, 'https://meet.google.com/abc-defg-hij'),
  (3, 'Design sync', 0, '11:30', 1, :'studio', false, 'needsAction', 'Office, room 2', null),
  (4, 'Focus time', 0, '14:00', 2, null, false, null, null, null),
  (5, 'Team dinner', 0, '19:00', 2, :'studio', false, 'declined', 'Old Town', null),
  (6, 'Acme standup', 1, '09:00', 0.5, :'client', false, 'accepted', null, 'https://meet.google.com/abc-defg-hij'),
  (7, 'Studio review', 1, '15:00', 1, :'studio', false, 'accepted', null, null),
  (8, 'Conference', 2, '00:00', 48, :'client', true, 'accepted', 'Kraków', null),
  (9, 'Write proposal', 3, '10:00', 3, null, false, null, null, null),
  (10, 'Night deployment', 4, '23:00', 3, :'studio', false, 'accepted', null, null);

insert into public.calendar_events (id, user_id, google_account_id, calendar_id, external_event_id, title, location, meeting_url, start_at, end_at, all_day, is_internal, response_status, organizer_email, organizer_name, creator_email)
select ('e0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, :'person', account, case account when :'client' then 'demo@acme.example' when :'studio' then 'demo@studio.example' end, case when account is not null then 'local-' || n end,
  title, place, link, period.starts_at, period.starts_at + hours * interval '1 hour', all_day, account is null, answer,
  case when account is not null then 'anna@partner.example' end, case when account is not null then 'Anna Partner' end, case when account is not null then 'anna@partner.example' end
from plan, lateral (select case when all_day then (current_date + day)::timestamp at time zone 'UTC' else (current_date + day + starts) at time zone 'Europe/Warsaw' end as starts_at) period
on conflict (id) do update set start_at = excluded.start_at, end_at = excluded.end_at
where public.calendar_events.end_at < current_date;

insert into public.event_guests (event_id, user_id, email, name, response)
select event.id, :'person', guest.email, guest.name, guest.response
from public.calendar_events event, (values ('anna@partner.example', 'Anna Partner', 'accepted'), ('tom@partner.example', 'Tom Partner', 'needsAction')) as guest (email, name, response)
where event.user_id = :'person' and event.google_account_id is not null
on conflict do nothing;

insert into public.notes (id, user_id, title, content) values
  ('d0000000-0000-4000-8000-000000000001', :'person', 'Questions for the client', '<p>Ask about the <strong>budget</strong> and the start date.</p>'),
  ('d0000000-0000-4000-8000-000000000002', :'person', 'Ideas for later', '<ul><li>New landing page</li><li>Newsletter</li></ul>')
on conflict do nothing;
insert into public.note_events (note_id, calendar_event_id, user_id) values ('d0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000002', :'person') on conflict do nothing;

insert into public.notifications (id, user_id, type, source, title, description, author_name, author_email, calendar_event_id, event_start_at, previous_start_at, created_at)
select ('f0000000-0000-4000-8000-' || lpad(row_number() over ()::text, 12, '0'))::uuid, :'person', kind, 'google', event.title, event.location, 'Anna Partner', 'anna@partner.example', event.id, event.start_at, case when kind = 'event_moved' then event.start_at - interval '1 day' end, now() - ago
from (values ('event_moved', 7, interval '20 minutes'), ('event_invited', 3, interval '2 hours'), ('event_invited', 8, interval '1 day')) as news (kind, n, ago)
join public.calendar_events event on event.id = ('e0000000-0000-4000-8000-' || lpad(news.n::text, 12, '0'))::uuid
on conflict do nothing;

commit;
