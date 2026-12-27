alter table public.calendar_events add column ical_uid text;

alter table public.calendar_events disable trigger user;

update public.calendar_events
set ical_uid = coalesce(recurring_event_id, external_event_id) || '@google.com'
where not is_internal
  and coalesce(recurring_event_id, external_event_id) not like '\_%';

alter table public.calendar_events enable trigger user;
