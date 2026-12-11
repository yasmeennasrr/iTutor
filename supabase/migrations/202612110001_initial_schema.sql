create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null default 'student' check (role in ('student', 'teacher', 'admin')),
  account_status text not null default 'active' check (account_status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.teacher_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  verification_status text not null default 'pending'
    check (verification_status in ('pending', 'under_review', 'verified', 'rejected', 'suspended')),
  bio text not null default '',
  credentials jsonb not null default '[]'::jsonb,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id),
  title text not null,
  description text not null default '',
  subject text not null,
  curriculum text not null,
  grade text not null,
  delivery_type text not null check (delivery_type in ('recorded', 'live_only', 'hybrid')),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  course_price numeric(10,2) not null default 0 check (course_price >= 0),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table public.lectures (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  description text not null default '',
  sequence_number integer not null check (sequence_number > 0),
  published_at timestamptz,
  completion_window_hours integer not null default 168 check (completion_window_hours > 0),
  video_url text,
  materials jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  unique (course_id, sequence_number)
);

create table public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  meeting_url text,
  session_price numeric(10,2) not null default 0 check (session_price >= 0),
  status text not null default 'scheduled' check (status in ('scheduled', 'cancelled', 'completed')),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  lecture_id uuid references public.lectures(id) on delete cascade,
  title text not null,
  is_prerequisite boolean not null default false,
  passing_score numeric(5,2) not null default 60 check (passing_score between 0 and 100),
  retakes_allowed integer not null default 0 check (retakes_allowed >= 0),
  published boolean not null default false,
  created_at timestamptz not null default now(),
  check (lecture_id is null or course_id is not null)
);

create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  prompt text not null,
  options jsonb not null,
  correct_option integer not null check (correct_option >= 0),
  points numeric(7,2) not null default 1 check (points > 0),
  sequence_number integer not null check (sequence_number > 0),
  unique (quiz_id, sequence_number)
);

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id),
  course_id uuid references public.courses(id),
  lecture_id uuid references public.lectures(id),
  live_session_id uuid references public.live_sessions(id),
  purchase_type text not null check (purchase_type in ('course', 'lecture', 'live_session')),
  amount numeric(10,2) not null check (amount >= 0),
  currency text not null default 'EGP',
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'paid', 'failed', 'refunded')),
  provider text not null default 'simulated',
  provider_reference text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  check (
    (purchase_type = 'course' and course_id is not null and lecture_id is null and live_session_id is null)
    or (purchase_type = 'lecture' and course_id is null and lecture_id is not null and live_session_id is null)
    or (purchase_type = 'live_session' and course_id is null and lecture_id is null and live_session_id is not null)
  )
);

create table public.entitlements (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null unique references public.purchases(id),
  student_id uuid not null references public.profiles(id),
  course_id uuid references public.courses(id),
  lecture_id uuid references public.lectures(id),
  live_session_id uuid references public.live_sessions(id),
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  check (num_nonnulls(course_id, lecture_id, live_session_id) = 1)
);

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  student_id uuid not null references public.profiles(id),
  score numeric(5,2) not null check (score between 0 and 100),
  passed boolean not null,
  answers jsonb not null default '{}'::jsonb,
  attempted_at timestamptz not null default now()
);

create table public.learning_progress (
  student_id uuid not null references public.profiles(id) on delete cascade,
  lecture_id uuid not null references public.lectures(id) on delete cascade,
  watched_seconds integer not null default 0 check (watched_seconds >= 0),
  video_duration_seconds integer not null default 0 check (video_duration_seconds >= 0),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (student_id, lecture_id)
);

create table public.support_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id),
  course_id uuid not null references public.courses(id),
  teacher_id uuid not null references public.profiles(id),
  subject text not null,
  message text not null,
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  student_id uuid not null references public.profiles(id),
  rating integer not null check (rating between 1 and 5),
  body text not null default '',
  moderation_status text not null default 'pending'
    check (moderation_status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  unique (course_id, student_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  href text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index courses_discovery_idx on public.courses(status, curriculum, grade, subject);
create index lectures_course_order_idx on public.lectures(course_id, sequence_number);
create index sessions_calendar_idx on public.live_sessions(starts_at) where status = 'scheduled';
create index purchases_student_idx on public.purchases(student_id, created_at desc);
create index entitlements_student_idx on public.entitlements(student_id, granted_at desc);
create index quiz_attempts_student_idx on public.quiz_attempts(student_id, quiz_id, attempted_at desc);
create index support_teacher_idx on public.support_requests(teacher_id, status, created_at desc);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin' and account_status = 'active'
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.prevent_self_role_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'Only an administrator can change account roles';
  end if;
  return new;
end;
$$;

create trigger profiles_role_guard
  before update of role on public.profiles
  for each row execute procedure public.prevent_self_role_change();

create or replace function public.simulate_payment(p_purchase_id uuid, p_succeeds boolean)
returns public.purchases
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_purchase public.purchases;
begin
  select * into v_purchase
  from public.purchases
  where id = p_purchase_id and student_id = (select auth.uid())
  for update;

  if not found or v_purchase.payment_status <> 'pending' then
    raise exception 'Purchase is unavailable for payment';
  end if;

  update public.purchases
  set payment_status = case when p_succeeds then 'paid' else 'failed' end,
      paid_at = case when p_succeeds then now() else null end,
      provider_reference = 'SIM-' || replace(p_purchase_id::text, '-', '')
  where id = p_purchase_id
  returning * into v_purchase;

  if p_succeeds then
    insert into public.entitlements (
      purchase_id, student_id, course_id, lecture_id, live_session_id
    )
    values (
      v_purchase.id, v_purchase.student_id, v_purchase.course_id,
      v_purchase.lecture_id, v_purchase.live_session_id
    )
    on conflict (purchase_id) do nothing;
  end if;

  return v_purchase;
end;
$$;

create or replace function public.simulate_refund(p_purchase_id uuid)
returns public.purchases
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_purchase public.purchases;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required';
  end if;

  update public.purchases
  set payment_status = 'refunded'
  where id = p_purchase_id and payment_status = 'paid'
  returning * into v_purchase;

  if not found then
    raise exception 'Paid purchase not found';
  end if;

  update public.entitlements
  set revoked_at = now()
  where purchase_id = p_purchase_id;

  return v_purchase;
end;
$$;

create or replace function public.lecture_deadline(p_student_id uuid, p_lecture_id uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select least(
    c.ends_at,
    coalesce(l.published_at, c.starts_at)
      + make_interval(hours => l.completion_window_hours)
      + greatest(
          coalesce(e.granted_at, now()) - coalesce(l.published_at, c.starts_at),
          interval '0'
        )
  )
  from public.lectures l
  join public.courses c on c.id = l.course_id
  left join lateral (
    select e.granted_at
    from public.entitlements e
    where e.student_id = p_student_id
      and e.revoked_at is null
      and (e.course_id = c.id or e.lecture_id = l.id)
    order by e.granted_at
    limit 1
  ) e on true
  where l.id = p_lecture_id;
$$;

create or replace function public.can_access_lecture(p_lecture_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.lectures l
    join public.courses c on c.id = l.course_id
    where l.id = p_lecture_id
      and (
        public.is_admin()
        or c.teacher_id = (select auth.uid())
        or (
          c.status = 'published'
          and l.status = 'published'
          and exists (
            select 1 from public.entitlements e
            where e.student_id = (select auth.uid())
              and e.revoked_at is null
              and (e.course_id = c.id or e.lecture_id = l.id)
              and (e.course_id is null or now() <= c.ends_at)
              and now() <= public.lecture_deadline((select auth.uid()), l.id)
          )
        )
      )
  );
$$;

create or replace function public.can_access_live_session(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.live_sessions s
    join public.courses c on c.id = s.course_id
    where s.id = p_session_id
      and (
        public.is_admin()
        or c.teacher_id = (select auth.uid())
        or exists (
          select 1 from public.entitlements e
          where e.student_id = (select auth.uid())
            and e.revoked_at is null
            and (e.course_id = c.id or e.live_session_id = s.id)
            and now() <= c.ends_at
        )
      )
  );
$$;

alter table public.profiles enable row level security;
alter table public.teacher_profiles enable row level security;
alter table public.courses enable row level security;
alter table public.lectures enable row level security;
alter table public.live_sessions enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.purchases enable row level security;
alter table public.entitlements enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.learning_progress enable row level security;
alter table public.support_requests enable row level security;
alter table public.reviews enable row level security;
alter table public.notifications enable row level security;

create policy "profiles self or admin read" on public.profiles
  for select using (id = (select auth.uid()) or public.is_admin());
create policy "profiles self update" on public.profiles
  for update using (id = (select auth.uid()) or public.is_admin())
  with check (id = (select auth.uid()) or public.is_admin());

create policy "teacher profiles visible to signed-in users" on public.teacher_profiles
  for select using ((select auth.uid()) is not null);
create policy "teachers manage own teacher profile" on public.teacher_profiles
  for all using (user_id = (select auth.uid()) or public.is_admin())
  with check (user_id = (select auth.uid()) or public.is_admin());

create policy "published courses or teacher/admin read" on public.courses
  for select using (status = 'published' or teacher_id = (select auth.uid()) or public.is_admin());
create policy "teacher or admin manage courses" on public.courses
  for all using (
    public.is_admin()
    or (teacher_id = (select auth.uid()) and exists (
      select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'teacher'
    ))
  )
  with check (
    public.is_admin()
    or (teacher_id = (select auth.uid()) and exists (
      select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'teacher'
    ))
  );

create policy "course lecture access" on public.lectures
  for select using (
    public.can_access_lecture(id)
    or exists (
      select 1 from public.courses c
      where c.id = course_id and c.status = 'published' and status = 'published'
    )
  );
create policy "teacher or admin manage lectures" on public.lectures
  for all using (
    public.is_admin()
    or exists (select 1 from public.courses c where c.id = course_id and c.teacher_id = (select auth.uid()))
  )
  with check (
    public.is_admin()
    or exists (select 1 from public.courses c where c.id = course_id and c.teacher_id = (select auth.uid()))
  );

create policy "published sessions visible" on public.live_sessions
  for select using (
    status <> 'cancelled'
    and exists (select 1 from public.courses c where c.id = course_id and c.status = 'published')
  );
create policy "teachers manage sessions" on public.live_sessions
  for all using (
    public.is_admin()
    or exists (select 1 from public.courses c where c.id = course_id and c.teacher_id = (select auth.uid()))
  )
  with check (
    public.is_admin()
    or exists (select 1 from public.courses c where c.id = course_id and c.teacher_id = (select auth.uid()))
  );

create policy "published quizzes read when lecture accessible" on public.quizzes
  for select using (
    published and (lecture_id is null or public.can_access_lecture(lecture_id))
  );
create policy "teachers manage quizzes" on public.quizzes
  for all using (
    public.is_admin()
    or exists (select 1 from public.courses c where c.id = course_id and c.teacher_id = (select auth.uid()))
  )
  with check (
    public.is_admin()
    or exists (select 1 from public.courses c where c.id = course_id and c.teacher_id = (select auth.uid()))
  );

create policy "questions visible for published quiz" on public.quiz_questions
  for select using (
    exists (select 1 from public.quizzes q where q.id = quiz_id and q.published)
  );
create policy "teachers manage questions" on public.quiz_questions
  for all using (
    public.is_admin()
    or exists (
      select 1 from public.quizzes q join public.courses c on c.id = q.course_id
      where q.id = quiz_id and c.teacher_id = (select auth.uid())
    )
  )
  with check (
    public.is_admin()
    or exists (
      select 1 from public.quizzes q join public.courses c on c.id = q.course_id
      where q.id = quiz_id and c.teacher_id = (select auth.uid())
    )
  );

create policy "students read own purchases" on public.purchases
  for select using (student_id = (select auth.uid()) or public.is_admin());
create policy "students create own pending purchases" on public.purchases
  for insert with check (student_id = (select auth.uid()) and payment_status = 'pending');

create policy "students read own entitlements" on public.entitlements
  for select using (student_id = (select auth.uid()) or public.is_admin());

create policy "students read own quiz attempts" on public.quiz_attempts
  for select using (student_id = (select auth.uid()) or public.is_admin());
create policy "students submit quiz attempts" on public.quiz_attempts
  for insert with check (student_id = (select auth.uid()) and exists (
    select 1 from public.quizzes q where q.id = quiz_id and q.published
  ));

create policy "students manage own progress" on public.learning_progress
  for all using (student_id = (select auth.uid()))
  with check (student_id = (select auth.uid()) and public.can_access_lecture(lecture_id));

create policy "student course support read" on public.support_requests
  for select using (
    student_id = (select auth.uid())
    or teacher_id = (select auth.uid())
    or public.is_admin()
  );
create policy "students create course support" on public.support_requests
  for insert with check (
    student_id = (select auth.uid())
    and exists (select 1 from public.courses c where c.id = course_id and c.teacher_id = teacher_id)
  );
create policy "teacher or admin update support" on public.support_requests
  for update using (teacher_id = (select auth.uid()) or public.is_admin())
  with check (teacher_id = (select auth.uid()) or public.is_admin());

create policy "approved reviews visible" on public.reviews
  for select using (moderation_status = 'approved' or student_id = (select auth.uid()) or public.is_admin());
create policy "entitled students submit reviews" on public.reviews
  for insert with check (
    student_id = (select auth.uid())
    and exists (select 1 from public.entitlements e
      where e.student_id = (select auth.uid()) and e.course_id = course_id and e.revoked_at is null)
  );
create policy "admins moderate reviews" on public.reviews
  for update using (public.is_admin()) with check (public.is_admin());

create policy "users read own notifications" on public.notifications
  for select using (user_id = (select auth.uid()) or public.is_admin());
create policy "users mark own notifications" on public.notifications
  for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant execute on function public.simulate_payment(uuid, boolean) to authenticated;
grant execute on function public.lecture_deadline(uuid, uuid) to authenticated;
grant execute on function public.can_access_lecture(uuid) to authenticated;
grant execute on function public.can_access_live_session(uuid) to authenticated;
grant execute on function public.is_admin() to authenticated;

