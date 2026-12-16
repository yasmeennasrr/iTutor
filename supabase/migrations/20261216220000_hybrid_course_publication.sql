create or replace function public.validate_course_mvp_publication()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  has_lecture boolean;
  has_live_session boolean;
begin
  if new.status <> 'published' then
    return new;
  end if;

  select exists (
    select 1 from public.lectures l
    where l.course_id = new.id and l.status = 'published'
  ) into has_lecture;

  select exists (
    select 1 from public.live_sessions s
    where s.course_id = new.id and s.status = 'scheduled' and s.starts_at > now()
  ) into has_live_session;

  if new.delivery_type = 'recorded' and not has_lecture then
    raise exception 'Publish at least one lecture before publishing this course';
  elsif new.delivery_type = 'live_only' and not has_live_session then
    raise exception 'Schedule at least one future live session before publishing this course';
  elsif new.delivery_type = 'hybrid' and not (has_lecture or has_live_session) then
    raise exception 'Publish a lecture or schedule a future live session before publishing this hybrid course';
  end if;

  return new;
end;
$$;
