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
    p.id::uuid,
    coalesce(u.email::text, ''::text)::text,
    p.full_name::text,
    p.role::text,
    p.account_status::text,
    p.created_at::timestamptz,
    tp.verification_status::text,
    tp.bio::text,
    sp.curriculum::text,
    sp.grade::text,
    sp.subjects::text[]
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
