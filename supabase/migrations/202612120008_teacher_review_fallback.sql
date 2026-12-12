create or replace function public.auto_verify_teacher_application()
returns public.teacher_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_application public.teacher_profiles;
  v_degree_valid boolean;
begin
  if v_user_id is null then
    raise exception 'Sign in before verifying a teacher application';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = v_user_id and p.role = 'student' and p.account_status = 'active'
  ) then
    raise exception 'An active student account is required';
  end if;

  select * into v_application from public.teacher_profiles where user_id = v_user_id;
  if not found then raise exception 'A teacher application was not found'; end if;
  if v_application.verification_status in ('under_review', 'verified', 'rejected', 'suspended') then
    return v_application;
  end if;

  select exists (
    select 1
    from pg_catalog.jsonb_array_elements(
      case when pg_catalog.jsonb_typeof(v_application.credentials) = 'array'
        then v_application.credentials else '[]'::jsonb end
    ) as credentials(item)
    where item ->> 'kind' = 'degree'
      and coalesce(item ->> 'file_name', '') <> ''
      and coalesce(item ->> 'object_path', '') like v_user_id::text || '/%'
      and item ->> 'content_type' in (
        'application/pdf', 'image/png', 'image/jpeg', 'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      )
  ) into v_degree_valid;

  if not v_degree_valid then
    update public.teacher_profiles
    set verification_status = 'under_review', reviewed_by = null, reviewed_at = null
    where user_id = v_user_id returning * into v_application;
    insert into public.notifications (user_id, title, body, href)
    values (v_user_id, 'Teacher application needs review',
      'The automatic credential check could not verify your degree document. An administrator will review it.',
      '/teacher/apply');
    return v_application;
  end if;

  update public.teacher_profiles
  set verification_status = 'verified', reviewed_by = null, reviewed_at = pg_catalog.now()
  where user_id = v_user_id returning * into v_application;
  perform pg_catalog.set_config('ilearn.auto_verify_teacher_application', 'on', true);
  update public.profiles set role = 'teacher' where id = v_user_id and role = 'student';
  perform pg_catalog.set_config('ilearn.auto_verify_teacher_application', 'off', true);
  return v_application;
end;
$$;
revoke all on function public.auto_verify_teacher_application() from public;
grant execute on function public.auto_verify_teacher_application() to authenticated;
