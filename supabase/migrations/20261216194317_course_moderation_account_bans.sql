-- Course moderation and account access enforcement.
create or replace function public.is_active_account()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and account_status = 'active');
$$;
revoke all on function public.is_active_account() from public, anon;
grant execute on function public.is_active_account() to authenticated;

create or replace function public.guard_account_status()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.account_status is distinct from old.account_status
     and (select auth.uid()) is not null and not public.is_admin() then
    raise exception 'Only administrators can change account status';
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_account_status_guard on public.profiles;
create trigger profiles_account_status_guard before update of account_status on public.profiles
for each row execute function public.guard_account_status();

-- Retain existing permissions and require an active account for authenticated requests.
do $$
declare t text;
begin
  foreach t in array array['courses','demo_seed_records','demo_seed_runs','entitlements','learning_progress',
    'lecture_assets','lectures','live_session_links','live_sessions','notifications','purchases',
    'quiz_answer_keys','quiz_attempts','quiz_questions','quizzes','reviews','student_profiles',
    'support_requests','teacher_payout_requests','teacher_profiles']
  loop
    execute pg_catalog.format('drop policy if exists active_account_required on public.%I', t);
    execute pg_catalog.format('create policy active_account_required on public.%I as restrictive for all to authenticated using ((select public.is_active_account())) with check ((select public.is_active_account()))', t);
  end loop;
end;
$$;
drop policy if exists active_profile_updates on public.profiles;
create policy active_profile_updates on public.profiles as restrictive for update to authenticated
using ((select public.is_active_account())) with check ((select public.is_active_account()));

create or replace function public.admin_set_account_status(p_user_id uuid, p_status text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  if p_status not in ('active','suspended') or p_status is null then raise exception 'Invalid account status'; end if;
  if p_user_id = (select auth.uid()) then raise exception 'Administrators cannot change their own account status here'; end if;
  update public.profiles set account_status=p_status, updated_at=pg_catalog.now()
  where id=p_user_id and role in ('student','teacher');
  if not found then raise exception 'Student or teacher account not found'; end if;
  update auth.users set banned_until=case when p_status='suspended' then pg_catalog.now() + interval '100 years' else null end
  where id=p_user_id;
  if not found then raise exception 'Authentication account not found'; end if;
  if p_status='suspended' then
    delete from auth.refresh_tokens where user_id=p_user_id::text;
    delete from auth.sessions where user_id=p_user_id;
  end if;
end;
$$;
revoke all on function public.admin_set_account_status(uuid,text) from public, anon;
grant execute on function public.admin_set_account_status(uuid,text) to authenticated;

create or replace function public.admin_moderate_course(p_course_id uuid, p_action text, p_reason text)
returns public.courses language plpgsql security definer set search_path = ''
as $$
declare
  v_course public.courses;
  v_reason text := pg_catalog.btrim(coalesce(p_reason, ''));
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  if p_action is null or p_action not in ('flag','unflag','remove') then raise exception 'Invalid moderation action'; end if;
  if pg_catalog.length(v_reason) < 4 or pg_catalog.length(v_reason) > 1000 then
    raise exception 'Provide a reason between 4 and 1000 characters';
  end if;
  select * into v_course from public.courses where id=p_course_id for update;
  if not found then raise exception 'Course not found'; end if;
  if v_course.moderation_status='removed' then raise exception 'Course is already removed'; end if;
  if p_action='unflag' and v_course.moderation_status <> 'flagged' then raise exception 'Course is not flagged'; end if;
  if p_action='flag' and v_course.moderation_status='flagged' then raise exception 'Course is already flagged'; end if;
  update public.courses
  set moderation_status=case p_action when 'remove' then 'removed' when 'unflag' then 'clear' else 'flagged' end,
      moderation_reason=case when p_action='unflag' then null else v_reason end,
      moderated_at=pg_catalog.now(), moderated_by=(select auth.uid()),
      status=case when p_action='remove' then 'archived' else status end,
      updated_at=pg_catalog.now()
  where id=p_course_id returning * into v_course;
  insert into public.notifications(user_id,title,body,href)
  values(v_course.teacher_id,
    case p_action when 'remove' then 'Course removed from the catalog' when 'unflag' then 'Course flag cleared' else 'Course flagged for review' end,
    pg_catalog.format('“%s” was %s by the iLearn admin team. Reason: %s',v_course.title,
      case p_action when 'remove' then 'removed from the catalog' when 'unflag' then 'unflagged' else 'flagged' end,v_reason),
    pg_catalog.format('/teacher/courses/%s',v_course.id));
  return v_course;
end;
$$;
revoke all on function public.admin_moderate_course(uuid,text,text) from public, anon;
grant execute on function public.admin_moderate_course(uuid,text,text) to authenticated;
