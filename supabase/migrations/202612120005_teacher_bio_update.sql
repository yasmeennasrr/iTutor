create or replace function public.update_teacher_bio(p_bio text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to update your teacher profile';
  end if;
  if p_bio is null or length(btrim(p_bio)) = 0 or length(p_bio) > 1200 then
    raise exception 'About me must contain 1 to 1200 characters';
  end if;

  update public.teacher_profiles
  set bio = btrim(p_bio)
  where user_id = auth.uid();

  if not found then
    raise exception 'Teacher profile not found';
  end if;
end;
$$;

revoke all on function public.update_teacher_bio(text) from public;
grant execute on function public.update_teacher_bio(text) to authenticated;
