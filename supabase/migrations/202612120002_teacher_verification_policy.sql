-- Keep automatic approval under the applicant's RLS scope, then promote the
-- profile only after the application row has been marked verified.

drop policy if exists "Applicants may complete MVP verification" on public.teacher_profiles;
create policy "Applicants may complete MVP verification" on public.teacher_profiles
  for update to authenticated
  using (
    user_id = (select auth.uid())
    and verification_status = 'pending'
  )
  with check (
    user_id = (select auth.uid())
    and verification_status = 'verified'
  );

create or replace function public.prevent_self_role_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role
    and not public.is_admin()
    and not (
      old.role = 'student'
      and new.role = 'teacher'
      and exists (
        select 1 from public.teacher_profiles t
        where t.user_id = new.id
          and t.verification_status = 'verified'
      )
    )
  then
    raise exception 'Only an administrator can change account roles';
  end if;
  return new;
end;
$$;

create or replace function public.promote_verified_teacher()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.verification_status = 'pending'
    and new.verification_status = 'verified'
  then
    update public.profiles
    set role = 'teacher'
    where id = new.user_id and role = 'student';
  end if;
  return new;
end;
$$;

revoke all on function public.promote_verified_teacher() from public, anon, authenticated;
drop trigger if exists teacher_profiles_promote_verified_teacher on public.teacher_profiles;
create trigger teacher_profiles_promote_verified_teacher
  after update of verification_status on public.teacher_profiles
  for each row execute function public.promote_verified_teacher();

create or replace function public.auto_verify_teacher_application()
returns public.teacher_profiles
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_application public.teacher_profiles;
begin
  if v_user_id is null then
    raise exception 'Sign in before verifying a teacher application';
  end if;

  update public.teacher_profiles
  set verification_status = 'verified',
      reviewed_by = null,
      reviewed_at = pg_catalog.now()
  where user_id = v_user_id
    and verification_status = 'pending'
  returning * into v_application;

  if not found then
    select * into v_application
    from public.teacher_profiles
    where user_id = v_user_id
      and verification_status = 'verified';
    if not found then
      raise exception 'A pending teacher application was not found';
    end if;
  end if;

  return v_application;
end;
$$;

revoke all on function public.auto_verify_teacher_application() from public, anon;
grant execute on function public.auto_verify_teacher_application() to authenticated;

