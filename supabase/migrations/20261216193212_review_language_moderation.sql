-- Screen written reviews before they become visible to students.
create or replace function public.review_has_inappropriate_language(p_body text)
returns boolean
language sql immutable
set search_path = ''
as $$
  select coalesce(p_body, '') ~* '(^|[^[:alnum:]_])(fuck(ed|er|ers|ing|s)?|shit(ty|ting|s)?|bullshit|bitch(es|y)?|asshole(s)?|bastard(s)?|damn(ed)?|idiot(s|ic)?|stupid|غبي|غبية|أحمق|احمق|حقير)([^[:alnum:]_]|$)';
$$;

create or replace function public.screen_review_language()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.review_has_inappropriate_language(new.body) then
    new.moderation_status := 'flagged';
  elsif tg_op = 'INSERT' then
    new.moderation_status := 'approved';
  end if;
  return new;
end;
$$;

drop trigger if exists screen_review_language on public.reviews;
create trigger screen_review_language
before insert or update of body on public.reviews
for each row execute function public.screen_review_language();

alter policy "entitled students publish reviews" on public.reviews
with check (
  student_id = (select auth.uid())
  and moderation_status in ('approved', 'flagged')
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'student' and p.account_status = 'active'
  )
  and exists (
    select 1 from public.entitlements e
    where e.student_id = (select auth.uid()) and e.revoked_at is null
    and (
      e.course_id = reviews.course_id
      or exists (select 1 from public.lectures l where l.id = e.lecture_id and l.course_id = reviews.course_id)
      or exists (select 1 from public.live_sessions s where s.id = e.live_session_id and s.course_id = reviews.course_id)
    )
  )
);

create or replace function public.admin_remove_review(p_review_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator access required';
  end if;
  update public.reviews set moderation_status = 'rejected'
  where id = p_review_id and moderation_status = 'flagged';
  if not found then
    raise exception 'Flagged review not found';
  end if;
end;
$$;
revoke all on function public.admin_remove_review(uuid) from public, anon;
grant execute on function public.admin_remove_review(uuid) to authenticated;

update public.reviews set moderation_status = 'flagged'
where moderation_status = 'approved' and public.review_has_inappropriate_language(body);
