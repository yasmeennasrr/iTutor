create or replace function public.validate_course_mvp_publication()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status <> 'published' then
    return new;
  end if;

  if new.delivery_type in ('recorded', 'hybrid') and not exists (
    select 1 from public.lectures l
    where l.course_id = new.id and l.status = 'published'
  ) then
    raise exception 'Publish at least one lecture before publishing this course';
  end if;

  if new.delivery_type in ('live_only', 'hybrid') and not exists (
    select 1 from public.live_sessions s
    where s.course_id = new.id and s.status = 'scheduled' and s.starts_at > now()
  ) then
    raise exception 'Schedule at least one future live session before publishing this course';
  end if;

  return new;
end;
$$;

drop trigger if exists courses_mvp_content_guard on public.courses;
create trigger courses_mvp_content_guard
  before insert or update of status, delivery_type on public.courses
  for each row execute function public.validate_course_mvp_publication();
