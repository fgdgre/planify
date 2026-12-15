begin;

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  source text not null check (source in ('settings', 'check_in')),
  kind text not null check (kind in ('idea', 'problem', 'other', 'check_in', 'check_in_dismissed')),
  message text not null default '' check (char_length(message) <= 2000),
  rating smallint check (rating between 1 and 3),
  page text check (char_length(page) <= 200),
  context jsonb not null default '{}'::jsonb check (pg_column_size(context) <= 2048),
  may_contact boolean not null default false,
  status text not null default 'new' check (status in ('new', 'read', 'done')),
  created_at timestamptz not null default now(),
  constraint feedback_shape check (
    (source = 'settings' and kind in ('idea', 'problem', 'other') and char_length(btrim(message)) > 0 and rating is null)
    or (source = 'check_in' and kind = 'check_in' and rating is not null)
    or (source = 'check_in' and kind = 'check_in_dismissed' and rating is null and message = '')
  )
);

create index feedback_user_created_idx on public.feedback (user_id, created_at desc);
create index feedback_status_created_idx on public.feedback (status, created_at);

alter table public.feedback enable row level security;

create policy "feedback_insert_own" on public.feedback
  for insert to authenticated with check (auth.uid() = user_id);

revoke all on table public.feedback from anon, authenticated;
grant insert (user_id, source, kind, message, rating, page, context, may_contact)
  on table public.feedback to authenticated;

create or replace function public.enforce_feedback_daily_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recent integer;
begin
  select count(*) into recent
  from public.feedback f
  where f.user_id = new.user_id
    and f.created_at > now() - interval '24 hours';

  if recent >= 5 then
    raise exception 'feedback_daily_limit' using errcode = 'P0001';
  end if;

  new.status := 'new';
  new.created_at := now();
  return new;
end;
$$;

revoke execute on function public.enforce_feedback_daily_limit() from public, anon, authenticated;

create trigger feedback_daily_limit
  before insert on public.feedback
  for each row execute function public.enforce_feedback_daily_limit();

create or replace function public.feedback_check_in_due()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    exists (
      select 1 from public.google_accounts a
      where a.user_id = auth.uid()
        and a.created_at <= now() - interval '7 days'
    )
    and not exists (
      select 1 from public.feedback f
      where f.user_id = auth.uid()
        and f.source = 'check_in'
        and f.created_at > now() - interval '60 days'
    );
$$;

revoke execute on function public.feedback_check_in_due() from public, anon;
grant execute on function public.feedback_check_in_due() to authenticated;

commit;
