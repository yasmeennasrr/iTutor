-- Keep the chosen teacher persona when creating an account.
-- Teacher permissions still cannot publish courses until a teacher application is verified.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := case
    when new.raw_user_meta_data ->> 'signup_persona' = 'teacher' then 'teacher'
    else 'student'
  end;
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    v_role
  )
  on conflict (id) do nothing;

  if v_role = 'student' then
    insert into public.student_profiles (user_id)
    values (new.id)
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$$;

drop policy if exists "students apply to teach" on public.teacher_profiles;
create policy "applicants create own teacher profile" on public.teacher_profiles
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and verification_status = 'pending'
    and exists (
      select 1 from public.profiles p
      where p.id = user_id
        and p.role in ('student', 'teacher')
        and p.account_status = 'active'
    )
  );

drop policy if exists "Applicants upload own credentials" on storage.objects;
create policy "Applicants upload own credentials" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'teacher-credentials'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('student', 'teacher')
        and p.account_status = 'active'
    )
  );

