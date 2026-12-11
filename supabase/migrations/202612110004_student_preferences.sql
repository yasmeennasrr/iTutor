create table public.student_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  curriculum text,
  grade text,
  subjects text[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.student_profiles enable row level security;
create policy "students manage own preferences" on public.student_profiles
  for all using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = user_id and p.role = 'student' and p.account_status = 'active'
    )
  )
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = user_id and p.role = 'student' and p.account_status = 'active'
    )
  );

grant select, insert, update on public.student_profiles to authenticated;
grant select on public.courses, public.live_sessions to anon;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;

  insert into public.student_profiles (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

