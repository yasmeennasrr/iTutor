alter table public.courses
  add column if not exists moderation_status text not null default 'clear'
    check (moderation_status in ('clear', 'flagged', 'removed')),
  add column if not exists moderation_reason text,
  add column if not exists moderated_at timestamptz,
  add column if not exists moderated_by uuid references public.profiles(id);

create index if not exists courses_admin_moderation_idx
  on public.courses (moderation_status, updated_at desc);

create or replace function public.admin_moderate_course(
  p_course_id uuid,
  p_action text,
  p_reason text
)
returns public.courses
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_course public.courses;
  v_reason text := pg_catalog.btrim(coalesce(p_reason, ''));
begin
  if not public.is_admin() then
    raise exception 'Administrator access required';
  end if;
  if p_action not in ('flag', 'remove') then
    raise exception 'Invalid moderation action';
  end if;
  if pg_catalog.length(v_reason) < 4 or pg_catalog.length(v_reason) > 1000 then
    raise exception 'Provide a reason between 4 and 1000 characters';
  end if;

  update public.courses
  set moderation_status = case when p_action = 'remove' then 'removed' else 'flagged' end,
      moderation_reason = v_reason,
      moderated_at = pg_catalog.now(),
      moderated_by = (select auth.uid()),
      status = case when p_action = 'remove' then 'archived' else status end,
      updated_at = pg_catalog.now()
  where id = p_course_id
  returning * into v_course;

  if not found then
    raise exception 'Course not found';
  end if;

  insert into public.notifications (user_id, title, body, href)
  values (
    v_course.teacher_id,
    case when p_action = 'remove' then 'Course removed from the catalog' else 'Course flagged for review' end,
    case when p_action = 'remove'
      then pg_catalog.format('“%s” was removed from the student catalog. Reason: %s', v_course.title, v_reason)
      else pg_catalog.format('“%s” was flagged by the iLearn admin team. Reason: %s', v_course.title, v_reason)
    end,
    pg_catalog.format('/teacher/courses/%s', v_course.id)
  );

  return v_course;
end;
$$;

revoke all on function public.admin_moderate_course(uuid, text, text) from public;
grant execute on function public.admin_moderate_course(uuid, text, text) to authenticated;
