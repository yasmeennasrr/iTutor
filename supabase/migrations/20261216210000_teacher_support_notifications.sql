-- Deliver course support requests to the course's actual teacher.
create or replace function public.notify_teacher_of_support_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_teacher_id uuid;
  v_course_title text;
begin
  select c.teacher_id, c.title into v_teacher_id, v_course_title
  from public.courses c where c.id = new.course_id;

  if not found or new.teacher_id is distinct from v_teacher_id then
    raise exception 'Support request teacher must match the course teacher';
  end if;

  insert into public.notifications (user_id, title, body, href)
  values (
    v_teacher_id,
    'New course support request',
    pg_catalog.format('A student asked about %s: %s', v_course_title, new.subject),
    '/teacher/support'
  );
  return new;
end;
$$;

revoke all on function public.notify_teacher_of_support_request() from public;
drop trigger if exists support_request_teacher_notification on public.support_requests;
create trigger support_request_teacher_notification
after insert on public.support_requests
for each row execute function public.notify_teacher_of_support_request();
