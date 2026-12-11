-- Teacher applications are automatically verified in the MVP flow.
-- Uploaded credentials remain private and are scoped to the applicant/admin.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'teacher-credentials',
  'teacher-credentials',
  false,
  10485760,
  array[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Applicants upload own credentials" on storage.objects;
create policy "Applicants upload own credentials" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'teacher-credentials'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'student'
        and p.account_status = 'active'
    )
  );

drop policy if exists "Applicants and admins read credentials" on storage.objects;
create policy "Applicants and admins read credentials" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'teacher-credentials'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_admin()
    )
  );

drop policy if exists "Applicants remove own credentials" on storage.objects;
create policy "Applicants remove own credentials" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'teacher-credentials'
    and (storage.foldername(name))[1] = (select auth.uid())::text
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
      and pg_catalog.current_setting('ilearn.auto_verify_teacher_application', true) = 'on'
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

create or replace function public.auto_verify_teacher_application()
returns public.teacher_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_application public.teacher_profiles;
begin
  if v_user_id is null then
    raise exception 'Sign in before verifying a teacher application';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = v_user_id
      and p.role = 'student'
      and p.account_status = 'active'
  ) then
    raise exception 'An active student account is required';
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
    return v_application;
  end if;

  perform pg_catalog.set_config('ilearn.auto_verify_teacher_application', 'on', true);
  update public.profiles
  set role = 'teacher'
  where id = v_user_id and role = 'student';
  perform pg_catalog.set_config('ilearn.auto_verify_teacher_application', 'off', true);

  return v_application;
end;
$$;

revoke all on function public.auto_verify_teacher_application() from public;
grant execute on function public.auto_verify_teacher_application() to authenticated;

