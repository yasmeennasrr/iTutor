create or replace function public.admin_set_account_status(
  p_user_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator access required';
  end if;
  if p_status not in ('active', 'suspended') then
    raise exception 'Account status must be active or suspended';
  end if;
  if p_user_id = (select auth.uid()) then
    raise exception 'Administrators cannot change their own account status here';
  end if;

  update public.profiles
  set account_status = p_status,
      updated_at = pg_catalog.now()
  where id = p_user_id
    and role in ('student', 'teacher');

  if not found then
    raise exception 'Student or teacher account not found';
  end if;
end;
$$;

revoke all on function public.admin_set_account_status(uuid, text) from public, anon;
grant execute on function public.admin_set_account_status(uuid, text) to authenticated;
