begin;

revoke execute on function
  public.handle_new_user(),
  public.enforce_max_google_accounts(),
  public.rls_auto_enable(),
  public.log_calendar_event_activity(),
  public.log_google_account_activity(),
  public.log_note_activity(),
  public.log_notification_preferences_activity(),
  public.log_settings_activity(),
  public.notify_calendar_event_deleted(),
  public.notify_google_account_change(),
  public.notify_preferences_updated()
from public, anon, authenticated;

alter function public.enforce_max_google_accounts() set search_path = public;

revoke truncate, references, trigger, maintain on table
  public.activity_log,
  public.calendar_event_series,
  public.calendar_events,
  public.feedback,
  public.google_accounts,
  public.google_calendars,
  public.note_events,
  public.notes,
  public.notification_preferences,
  public.notifications,
  public.profiles,
  public.settings
from authenticated;

commit;
