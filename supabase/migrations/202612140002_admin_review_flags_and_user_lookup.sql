alter table public.reviews
  drop constraint if exists reviews_moderation_status_check;

alter table public.reviews
  add constraint reviews_moderation_status_check
  check (moderation_status in ('pending', 'approved', 'rejected', 'flagged'));

update public.reviews
set moderation_status = 'approved'
where moderation_status = 'pending';

drop policy if exists "admins moderate reviews" on public.reviews;
drop policy if exists "entitled students submit pending reviews" on public.reviews;
drop policy if exists "entitled students publish reviews" on public.reviews;
create policy "entitled students publish reviews" on public.reviews
  for insert with check (
    student_id = (select auth.uid())
    and moderation_status = 'approved'
    and exists (
      select 1 from public.entitlements e
      where e.student_id = (select auth.uid())
        and e.course_id = course_id
        and e.revoked_at is null
    )
  );

create or replace function public.report_course_review(p_review_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_id uuid;
  v_status text;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in before reporting a review';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('student', 'teacher')
      and p.account_status = 'active'
  ) then
    raise exception 'An active student or teacher account is required';
  end if;

  select r.student_id, r.moderation_status
  into v_student_id, v_status
  from public.reviews r
  where r.id = p_review_id
  for update;

  if not found then
    raise exception 'Review not found';
  end if;
  if v_student_id = (select auth.uid()) then
    raise exception 'You cannot report your own review';
  end if;
  if v_status = 'flagged' then
    return;
  end if;
  if v_status <> 'approved' then
    raise exception 'Only published reviews can be reported';
  end if;

  update public.reviews
  set moderation_status = 'flagged'
  where id = p_review_id;
end;
$$;

create or replace function public.admin_list_accounts(
  p_search text default null,
  p_role text default null
)
returns table (
  id uuid,
  email text,
  full_name text,
  role text,
  account_status text,
  created_at timestamptz,
  verification_status text,
  bio text,
  curriculum text,
  grade text,
  subjects text[]
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator access required';
  end if;
  if p_role is not null and p_role not in ('student', 'teacher') then
    raise exception 'Role must be student or teacher';
  end if;

  return query
  select
    p.id,
    coalesce(u.email, ''),
    p.full_name,
    p.role,
    p.account_status,
    p.created_at,
    tp.verification_status,
    tp.bio,
    sp.curriculum,
    sp.grade,
    sp.subjects
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.teacher_profiles tp on tp.user_id = p.id
  left join public.student_profiles sp on sp.user_id = p.id
  where p.role in ('student', 'teacher')
    and (p_role is null or p.role = p_role)
    and (
      nullif(pg_catalog.btrim(coalesce(p_search, '')), '') is null
      or p.full_name ilike '%' || pg_catalog.btrim(p_search) || '%'
      or u.email ilike '%' || pg_catalog.btrim(p_search) || '%'
    )
  order by p.role, p.full_name, p.created_at desc;
end;
$$;

revoke all on function public.report_course_review(uuid) from public, anon;
grant execute on function public.report_course_review(uuid) to authenticated;
revoke all on function public.admin_list_accounts(text, text) from public, anon;
grant execute on function public.admin_list_accounts(text, text) to authenticated;
