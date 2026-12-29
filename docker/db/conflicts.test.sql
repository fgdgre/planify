begin;

create function pg_temp.expect(what text, got anyelement, wanted anyelement) returns void language plpgsql as $$
begin
  if got is distinct from wanted then
    raise exception '%: found %, wanted %', what, got, wanted;
  end if;
end;
$$;

grant execute on function pg_temp.expect(text, anyelement, anyelement) to authenticated, service_role;

create temp table me as select '00000000-0000-4000-8000-000000000001'::uuid as id, 'a0000000-0000-4000-8000-000000000001'::uuid as client, 'a0000000-0000-4000-8000-000000000002'::uuid as studio;

create function pg_temp.add(event_title text, starts_in interval, lasts interval, account uuid, answer text, series text default null, shared text default null, importance text default null)
returns uuid language sql as $$
  insert into public.calendar_events (user_id, google_account_id, calendar_id, external_event_id, title, start_at, end_at, is_internal, response_status, recurring_event_id, ical_uid, priority)
  select me.id, account,
    case account when me.client then 'demo@acme.example' when me.studio then 'demo@studio.example' end,
    case when account is not null then gen_random_uuid()::text end,
    event_title, date_trunc('hour', now()) + starts_in, date_trunc('hour', now()) + starts_in + lasts, account is null, answer, series, shared, importance
  from me returning id
$$;

create function pg_temp.told() returns bigint language sql as $$
  select count(*) from public.notifications n where n.type = 'event_conflict' and n.user_id = (select id from me)
$$;

create function pg_temp.check_now(tell boolean default true) returns bigint language plpgsql as $$
begin
  delete from public.notifications n where n.user_id = (select id from me) and n.type in ('event_created', 'event_invited', 'event_moved');
  perform private.check_conflicts((select id from me), tell);
  return pg_temp.told();
end;
$$;

delete from public.calendar_events where user_id = (select id from me);
delete from public.event_conflicts where user_id = (select id from me);
delete from public.notifications where user_id = (select id from me);

create temp table made (name text primary key, id uuid);
grant select on made to authenticated;

insert into made select 'call', pg_temp.add('Call', '30 days', '1 hour', client, 'accepted', importance => 'high') from me;
insert into made select 'review', pg_temp.add('Review', '30 days 30 minutes', '1 hour', studio, 'accepted') from me;
select pg_temp.expect('both accepted', pg_temp.check_now(), 1::bigint);
select pg_temp.expect('the title names both', (select title from public.notifications where type = 'event_conflict'), 'Call and Review');
select pg_temp.expect('it opens the less important one', (select calendar_event_id from public.notifications where type = 'event_conflict'), (select id from made where name = 'review'));
select pg_temp.expect('the advice', (select description from public.notifications where type = 'event_conflict'),
  E'You said yes to both. Keep "Call", it has the higher priority.\nCall: high priority, you said yes\nReview: normal priority, you said yes');
select pg_temp.expect('no priority of its own', (select priority from public.notifications where type = 'event_conflict'), null::text);
select pg_temp.expect('the same pair is told once', pg_temp.check_now(), 1::bigint);

update public.calendar_events set start_at = start_at + interval '10 minutes', end_at = end_at + interval '10 minutes' where id = (select id from made where name = 'review');
select pg_temp.expect('a move is told again', pg_temp.check_now(), 2::bigint);
update public.calendar_events set start_at = start_at + interval '1 day', end_at = end_at + interval '1 day' where id in (select id from made);
select pg_temp.expect('both moved together', pg_temp.check_now(), 2::bigint);

update public.calendar_events set start_at = start_at + interval '5 days', end_at = end_at + interval '5 days' where id = (select id from made where name = 'review');
select pg_temp.expect('moved apart', pg_temp.check_now(), 2::bigint);

delete from public.calendar_events where user_id = (select id from me);
delete from public.notifications where user_id = (select id from me);
select pg_temp.add('Touching one', '40 days', '1 hour', client, 'accepted'), pg_temp.add('Touching two', '40 days 1 hour', '1 hour', studio, 'accepted') from me;
select pg_temp.expect('one after the other', pg_temp.check_now(), 0::bigint);
select pg_temp.add('No thanks', '41 days', '1 hour', client, 'declined'), pg_temp.add('Yes', '41 days', '1 hour', studio, 'accepted') from me;
select pg_temp.expect('a declined one', pg_temp.check_now(), 0::bigint);
select pg_temp.add('Shared', '42 days', '1 hour', client, 'accepted', shared => 'same@google'), pg_temp.add('Shared', '42 days', '1 hour', studio, 'accepted', shared => 'same@google') from me;
select pg_temp.expect('the same meeting in two accounts', pg_temp.check_now(), 0::bigint);
select pg_temp.add('Over one', '-5 hours', '1 hour', client, 'accepted'), pg_temp.add('Over two', '-5 hours', '1 hour', studio, 'accepted') from me;
select pg_temp.expect('over already', pg_temp.check_now(), 0::bigint);
insert into made select 'whole day', pg_temp.add('Whole day', '42 days', '24 hours', client, 'accepted') from me;
update public.calendar_events set all_day = true where title = 'Whole day';
select pg_temp.expect('a whole day', pg_temp.check_now(), 0::bigint);

select pg_temp.add('Weekly one', week * interval '7 days', '1 hour', client, 'accepted', 'one'), pg_temp.add('Weekly two', week * interval '7 days', '1 hour', studio, 'needsAction', 'two') from me, generate_series(10, 14) week;
select pg_temp.expect('a weekly pair', pg_temp.check_now(), 1::bigint);
select pg_temp.expect('one of them waits', (select split_part(description, E'\n', 1) from public.notifications where type = 'event_conflict'), 'You said yes to "Weekly one". "Weekly two" still waits for your answer. Both have the same priority.');
select pg_temp.expect('it opens the one that waits', (select e.title from public.notifications n join public.calendar_events e on e.id = n.calendar_event_id where n.type = 'event_conflict'), 'Weekly two');
select pg_temp.add('Weekly one', '105 days', '1 hour', client, 'accepted', 'one'), pg_temp.add('Weekly two', '105 days', '1 hour', studio, 'needsAction', 'two') from me;
select pg_temp.expect('new dates of a weekly pair', pg_temp.check_now(), 1::bigint);

delete from public.calendar_events where user_id = (select id from me);
delete from public.notifications where user_id = (select id from me);
insert into made select 'own', pg_temp.add('Focus', '50 days', '2 hours', null, null) from me;
insert into made select 'maybe', pg_temp.add('Workshop', '50 days', '1 hour', client, 'tentative') from me;
select pg_temp.expect('an own event counts as accepted', pg_temp.check_now(), 1::bigint);
select pg_temp.expect('an own event is named so', (select description from public.notifications where type = 'event_conflict'),
  E'"Focus" is your own event. You said maybe to "Workshop". Both have the same priority.\nFocus: normal priority, own event\nWorkshop: normal priority, you said maybe');

select pg_temp.add('Swim', '55 days', '1 hour', null, null), pg_temp.add('Bank', '55 days', '1 hour', null, null, importance => 'low') from me;
select pg_temp.expect('two own events', pg_temp.check_now(), 2::bigint);
select pg_temp.expect('two own events are named so', (select split_part(description, E'\n', 1) from public.notifications where title = 'Bank and Swim'), 'Both are your own events. Keep "Swim", it has the higher priority.');
delete from public.calendar_events where title in ('Swim', 'Bank');
delete from public.notifications where title = 'Bank and Swim';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select pg_temp.expect('keep both', public.keep_both_events((select id from made where name = 'own'), (select id from made where name = 'maybe')), true);
select pg_temp.expect('the choice can be read', (select count(*) from public.event_conflicts where kept_at is not null), 1::bigint);
do $$ begin
  update public.event_conflicts set kept_at = null;
  raise exception 'a person can write to event_conflicts';
exception when insufficient_privilege then null;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000ff","role":"authenticated"}', true);
select pg_temp.expect('a stranger sees nothing', (select count(*) from public.event_conflicts), 0::bigint);
select pg_temp.expect('a stranger cannot decide', public.keep_both_events((select id from made where name = 'own'), (select id from made where name = 'maybe')), false);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","client_id":"00000000-0000-4000-8000-0000000000aa"}', true);
do $$ begin
  perform public.keep_both_events((select id from made where name = 'own'), (select id from made where name = 'maybe'));
  raise exception 'an assistant can keep both';
exception when insufficient_privilege then null;
end $$;
reset role;

update public.calendar_events set start_at = start_at + interval '15 minutes' where id = (select id from made where name = 'maybe');
select pg_temp.expect('a kept pair stays quiet after a move', pg_temp.check_now(), 1::bigint);

select pg_temp.add('Quiet one', '60 days', '1 hour', client, 'accepted'), pg_temp.add('Quiet two', '60 days', '1 hour', studio, 'accepted') from me;
select pg_temp.expect('a quiet check', pg_temp.check_now(false), 1::bigint);
select pg_temp.expect('is remembered', pg_temp.check_now(), 1::bigint);

create function pg_temp.news(wanted_title text) returns text language sql as $$
  select n.type || ': ' || coalesce(n.conflict, 'nothing') from public.notifications n where n.title = wanted_title and n.user_id = (select id from me)
$$;

delete from public.calendar_events where user_id = (select id from me);
delete from public.notifications where user_id = (select id from me);
insert into made select 'budget', pg_temp.add('Budget', '70 days', '1 hour', client, 'accepted', importance => 'high') from me;
update public.notifications set read_at = now() where title = 'Budget';
insert into made select 'portfolio', pg_temp.add('Portfolio', '70 days 30 minutes', '1 hour', studio, 'needsAction') from me;
select private.check_conflicts((select id from me));
select pg_temp.expect('a new event brings its conflict along', pg_temp.news('Portfolio'), 'event_created: Overlaps "Budget" (you said yes), which has the higher priority.');
select pg_temp.expect('and there is no second message', pg_temp.told(), 0::bigint);
select pg_temp.expect('news that was read stays as it was', pg_temp.news('Budget'), 'event_created: nothing');

select pg_temp.add('Third', '70 days 45 minutes', '1 hour', null, null, importance => 'high') from me;
select private.check_conflicts((select id from me));
select pg_temp.expect('one message holds several conflicts', (select count(*) from regexp_split_to_table(pg_temp.news('Third'), E'\n')), 2::bigint);
select pg_temp.expect('it says when both are equal', position('Overlaps "Budget" (you said yes). Both have the same priority.' in pg_temp.news('Third')) > 0, true);
select pg_temp.expect('or when the new one matters more', position('Overlaps "Portfolio" (no answer yet). This one has the higher priority.' in pg_temp.news('Third')) > 0, true);

delete from public.calendar_events where title = 'Third';
delete from public.notifications where user_id = (select id from me);
update public.calendar_events set start_at = start_at + interval '5 minutes' where title = 'Portfolio';
select private.check_conflicts((select id from me));
select pg_temp.expect('without news there is a message of its own', pg_temp.told(), 1::bigint);

delete from public.notifications where user_id = (select id from me);
select pg_temp.add('Series', '80 days', '1 hour', client, 'accepted', 'long') , pg_temp.add('Series', '87 days', '1 hour', client, 'accepted', 'long') from me;
update public.calendar_events set start_at = start_at + interval '17 days', end_at = end_at + interval '17 days' where title = 'Budget';
select pg_temp.add('Later clash', '87 days', '1 hour', studio, 'accepted') from me;
update public.notifications set read_at = now() where title <> 'Series';
delete from public.event_conflicts;
select private.check_conflicts((select id from me));
select pg_temp.expect('a new series takes the conflict of a later date', position('Overlaps "Later clash"' in pg_temp.news('Series')) > 0, true);

insert into public.telegram_links (user_id, chat_id, linked_at, notification_types) select id, 77, now() - interval '1 day', '{event_moved,event_conflict}' from me
on conflict (user_id) do update set chat_id = 77, linked_at = excluded.linked_at, notification_types = excluded.notification_types;
delete from private.conflict_checks;
select pg_temp.expect('Telegram sends a conflict although new events are off', (select conflict is not null from public.due_telegram_notifications(50) where title = 'Series'), true);
update public.telegram_links set notification_types = '{event_created}' where chat_id = 77;
select pg_temp.expect('Telegram leaves it out when conflicts are off', (select conflict from public.due_telegram_notifications(50) where title = 'Series'), null::text);
insert into private.conflict_checks (user_id) select id from me;
select pg_temp.expect('news waits for the check', (select count(*) from public.due_telegram_notifications(50)), 0::bigint);
update public.notifications set created_at = now() - interval '11 minutes';
select pg_temp.expect('but not forever', (select count(*) > 0 from public.due_telegram_notifications(50)), true);
set local role service_role;
select pg_temp.expect('the function that sends may ask', (select count(*) > 0 from public.due_telegram_notifications(50)), true);
select pg_temp.expect('the one for browsers too', (select count(*) from public.due_browser_news(50)), 0::bigint);
reset role;

insert into public.notification_preferences (user_id, event_conflict) select id, false from me on conflict (user_id) do update set event_conflict = false;
select pg_temp.add('Off one', '61 days', '1 hour', client, 'accepted'), pg_temp.add('Off two', '61 days', '1 hour', studio, 'accepted') from me;
select pg_temp.expect('switched off', pg_temp.check_now(), 1::bigint);

delete from private.conflict_checks;
update public.calendar_events set synced_at = now(), description = 'Another text' where user_id = (select id from me);
select pg_temp.expect('a sync without news needs no check', (select count(*) from private.conflict_checks), 0::bigint);
update public.calendar_events set response_status = 'tentative' where title = 'Series';
select pg_temp.expect('a new answer asks for a check', (select count(*) from private.conflict_checks where not is_quiet), 1::bigint);
select private.check_due_conflicts();
select pg_temp.expect('a fresh change waits', (select count(*) from private.conflict_checks), 1::bigint);
update private.conflict_checks set changed_at = now() - interval '1 minute';
select private.check_due_conflicts();
select pg_temp.expect('then it is done', (select count(*) from private.conflict_checks), 0::bigint);
update public.google_calendars set last_synced_at = null where google_account_id = (select client from me);
select pg_temp.add('First sync', '61 days', '1 hour', client, 'accepted') from me;
select pg_temp.expect('the first sync of an account is quiet', (select is_quiet from private.conflict_checks), true);

rollback;
\echo 'conflicts: all rules hold'
