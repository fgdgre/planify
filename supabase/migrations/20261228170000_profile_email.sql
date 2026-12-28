begin;

create function public.copy_changed_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where profiles.id = new.id;
  return null;
end;
$$;

revoke all on function public.copy_changed_email() from public, anon, authenticated;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.copy_changed_email();

commit;
