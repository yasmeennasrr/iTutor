alter table public.lectures
  add column price numeric(10,2) not null default 0 check (price >= 0);

create table public.quiz_answer_keys (
  question_id uuid primary key references public.quiz_questions(id) on delete cascade,
  correct_option integer not null check (correct_option >= 0)
);

insert into public.quiz_answer_keys (question_id, correct_option)
select id, correct_option from public.quiz_questions;

alter table public.quiz_questions drop column correct_option;

alter table public.live_sessions
  add column if not exists description text not null default '';

create table public.live_session_links (
  session_id uuid primary key references public.live_sessions(id) on delete cascade,
  meeting_url text not null
);

alter table public.quiz_answer_keys enable row level security;

create or replace function public.has_active_course_entitlement(p_student_id uuid, p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.entitlements e
    join public.courses c on c.id = p_course_id
    where e.student_id = p_student_id
      and e.course_id = p_course_id
      and e.revoked_at is null
      and now() <= c.ends_at
  );
$$;

create or replace function public.has_active_lecture_entitlement(
  p_student_id uuid,
  p_course_id uuid,
  p_lecture_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.entitlements e
    join public.courses c on c.id = p_course_id
    where e.student_id = p_student_id
      and e.lecture_id = p_lecture_id
      and e.revoked_at is null
      and now() <= c.ends_at
  );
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
          (select auth.uid()) is not null
          and c.status = 'published'
          and l.status = 'published'
          and now() <= c.ends_at
          and (
            public.has_active_course_entitlement((select auth.uid()), c.id)
            or public.has_active_lecture_entitlement((select auth.uid()), c.id, l.id)
          )
          and (
            now() <= public.lecture_deadline((select auth.uid()), l.id)
            or exists (
              select 1 from public.learning_progress p
              where p.student_id = (select auth.uid())
                and p.lecture_id = l.id
                and p.completed_at is not null
            )
          )
          and not exists (
            select 1
            from public.quizzes q
            where q.lecture_id = l.id
              and q.is_prerequisite
              and q.published
              and not exists (
                select 1 from public.quiz_attempts a
                where a.quiz_id = q.id
                  and a.student_id = (select auth.uid())
                  and a.passed
              )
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
      and c.status = 'published'
      and s.status = 'scheduled'
      and now() <= c.ends_at
      and (
        public.is_admin()
        or c.teacher_id = (select auth.uid())
        or exists (
          select 1 from public.entitlements e
          where e.student_id = (select auth.uid())
            and e.revoked_at is null
            and (e.course_id = c.id or e.live_session_id = s.id)
        )
      )
  );
$$;

drop policy if exists "teachers manage own teacher profile" on public.teacher_profiles;
create policy "students apply to teach" on public.teacher_profiles
  for insert with check (
    user_id = (select auth.uid())
    and verification_status = 'pending'
    and exists (
      select 1 from public.profiles p
      where p.id = user_id and p.role = 'student'
    )
  );
create policy "admins manage teacher verification" on public.teacher_profiles
  for update using (public.is_admin()) with check (public.is_admin());
create policy "admins manage teacher profiles" on public.teacher_profiles
  for delete using (public.is_admin());

drop policy if exists "course lecture access" on public.lectures;
drop policy if exists "teacher or admin manage lectures" on public.lectures;
create policy "published lecture titles" on public.lectures
  for select using (
    (status = 'published' and exists (
      select 1 from public.courses c
      where c.id = course_id and c.status = 'published'
    ))
    or public.can_access_lecture(id)
  );
create policy "teachers manage lectures" on public.lectures
  for all using (
    public.is_admin()
    or exists (
      select 1 from public.courses c
      join public.profiles p on p.id = c.teacher_id
      where c.id = course_id
        and c.teacher_id = (select auth.uid())
        and p.role = 'teacher'
    )
  )
  with check (
    public.is_admin()
    or exists (
      select 1 from public.courses c
      join public.profiles p on p.id = c.teacher_id
      where c.id = course_id
        and c.teacher_id = (select auth.uid())
        and p.role = 'teacher'
    )
  );

drop policy if exists "published sessions visible" on public.live_sessions;
drop policy if exists "teachers manage sessions" on public.live_sessions;
create policy "authorized calendar sessions" on public.live_sessions
  for select using (
    public.can_access_live_session(id)
    or exists (
      select 1 from public.courses c
      where c.id = course_id
        and (c.teacher_id = (select auth.uid()) or public.is_admin())
    )
  );
create policy "teachers manage sessions" on public.live_sessions
  for all using (
    public.is_admin()
    or exists (
      select 1 from public.courses c
      join public.profiles p on p.id = c.teacher_id
      where c.id = course_id
        and c.teacher_id = (select auth.uid())
        and p.role = 'teacher'
    )
  )
  with check (
    public.is_admin()
    or exists (
      select 1 from public.courses c
      join public.profiles p on p.id = c.teacher_id
      where c.id = course_id
        and c.teacher_id = (select auth.uid())
        and p.role = 'teacher'
    )
  );

create policy "students with session access see meeting links" on public.live_session_links
  for select using (public.can_access_live_session(session_id));
alter table public.live_session_links enable row level security;

drop policy if exists "students create own pending purchases" on public.purchases;
drop policy if exists "students submit quiz attempts" on public.quiz_attempts;
drop policy if exists "published quizzes read when lecture accessible" on public.quizzes;
create policy "authorized learners read quizzes" on public.quizzes
  for select using (
    published
    and (
      public.is_admin()
      or exists (
        select 1 from public.courses c
        where c.id = course_id and c.teacher_id = (select auth.uid())
      )
      or (
        lecture_id is null
        and public.has_active_course_entitlement((select auth.uid()), course_id)
      )
      or (
        lecture_id is not null
        and (
          public.can_access_lecture(lecture_id)
          or (
            is_prerequisite
            and (
              public.has_active_course_entitlement(
                (select auth.uid()),
                (select l.course_id from public.lectures l where l.id = lecture_id)
              )
              or public.has_active_lecture_entitlement(
                (select auth.uid()),
                (select l.course_id from public.lectures l where l.id = lecture_id),
                lecture_id
              )
            )
          )
        )
      )
    )
  );

drop policy if exists "questions visible for published quiz" on public.quiz_questions;
create policy "authorized learners read quiz questions" on public.quiz_questions
  for select using (
    exists (
      select 1 from public.quizzes q
      where q.id = quiz_id
        and q.published
        and (
          public.is_admin()
          or exists (
            select 1 from public.courses c
            where c.id = q.course_id and c.teacher_id = (select auth.uid())
          )
          or (
            q.lecture_id is null
            and public.has_active_course_entitlement((select auth.uid()), q.course_id)
          )
          or (
            q.lecture_id is not null
            and (
              public.can_access_lecture(q.lecture_id)
              or (
                q.is_prerequisite
                and (
                  public.has_active_course_entitlement(
                    (select auth.uid()),
                    (select l.course_id from public.lectures l where l.id = q.lecture_id)
                  )
                  or public.has_active_lecture_entitlement(
                    (select auth.uid()),
                    (select l.course_id from public.lectures l where l.id = q.lecture_id),
                    q.lecture_id
                  )
                )
              )
            )
          )
        )
    )
  );

drop policy if exists "students manage own progress" on public.learning_progress;
create policy "students read own progress" on public.learning_progress
  for select using (student_id = (select auth.uid()));

drop policy if exists "entitled students submit reviews" on public.reviews;
create policy "entitled students submit pending reviews" on public.reviews
  for insert with check (
    student_id = (select auth.uid())
    and moderation_status = 'pending'
    and exists (
      select 1 from public.entitlements e
      where e.student_id = (select auth.uid())
        and e.course_id = course_id
        and e.revoked_at is null
    )
  );

create or replace function public.prevent_unverified_course_publication()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'published'
    and not public.is_admin()
    and not exists (
      select 1 from public.teacher_profiles t
      where t.user_id = new.teacher_id
        and t.verification_status = 'verified'
    ) then
    raise exception 'A verified teacher is required to publish a course';
  end if;

  if new.status = 'published' and old.status is distinct from 'published' then
    new.updated_at = now();
  end if;

  return new;
end;
$$;

create trigger courses_verified_teacher_guard
  before insert or update of status on public.courses
  for each row execute procedure public.prevent_unverified_course_publication();

create or replace function public.review_teacher_application(
  p_teacher_id uuid,
  p_decision text
)
returns public.teacher_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.teacher_profiles;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required';
  end if;
  if p_decision not in ('under_review', 'verified', 'rejected', 'suspended') then
    raise exception 'Invalid verification decision';
  end if;

  update public.teacher_profiles
  set verification_status = p_decision,
      reviewed_by = (select auth.uid()),
      reviewed_at = now()
  where user_id = p_teacher_id
  returning * into v_profile;

  if not found then
    raise exception 'Teacher application not found';
  end if;

  if p_decision = 'verified' then
    update public.profiles set role = 'teacher' where id = p_teacher_id;
  end if;

  return v_profile;
end;
$$;

create or replace function public.create_simulated_purchase(
  p_purchase_type text,
  p_course_id uuid default null,
  p_lecture_id uuid default null,
  p_live_session_id uuid default null
)
returns public.purchases
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_course_id uuid;
  v_amount numeric(10,2);
  v_course public.courses;
  v_lecture public.lectures;
  v_session public.live_sessions;
  v_purchase public.purchases;
begin
  if v_user_id is null then
    raise exception 'Sign in is required';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = v_user_id and role = 'student' and account_status = 'active'
  ) then
    raise exception 'An active student account is required';
  end if;

  if p_purchase_type = 'course' then
    if p_course_id is null or p_lecture_id is not null or p_live_session_id is not null then
      raise exception 'Select exactly one course purchase';
    end if;
    select * into v_course from public.courses where id = p_course_id;
    if not found or v_course.status <> 'published'
      or now() < v_course.starts_at or now() > v_course.ends_at then
      raise exception 'Course is unavailable for purchase';
    end if;
    v_course_id := v_course.id;
    v_amount := v_course.course_price;
  elsif p_purchase_type = 'lecture' then
    if p_lecture_id is null or p_course_id is not null or p_live_session_id is not null then
      raise exception 'Select exactly one lecture purchase';
    end if;
    select * into v_lecture from public.lectures where id = p_lecture_id;
    if not found or v_lecture.status <> 'published' or v_lecture.published_at is null then
      raise exception 'Only published lectures can be purchased';
    end if;
    select * into v_course from public.courses where id = v_lecture.course_id;
    if v_course.status <> 'published' or now() > v_course.ends_at then
      raise exception 'Course is unavailable for purchase';
    end if;
    v_amount := v_lecture.price;
  elsif p_purchase_type = 'live_session' then
    if p_live_session_id is null or p_course_id is not null or p_lecture_id is not null then
      raise exception 'Select exactly one live session purchase';
    end if;
    select * into v_session from public.live_sessions where id = p_live_session_id;
    if not found or v_session.status <> 'scheduled' or v_session.starts_at <= now() then
      raise exception 'Live session is unavailable for purchase';
    end if;
    select * into v_course from public.courses where id = v_session.course_id;
    if v_course.status <> 'published' or v_course.delivery_type <> 'live_only'
      or now() > v_course.ends_at then
      raise exception 'Individual session purchases are only available for live-only courses';
    end if;
    v_amount := v_session.session_price;
  else
    raise exception 'Unsupported purchase type';
  end if;

  if v_amount is null or v_amount < 0 then
    raise exception 'Invalid purchase amount';
  end if;

  insert into public.purchases (
    student_id, course_id, lecture_id, live_session_id, purchase_type, amount
  ) values (
    v_user_id,
    case when p_purchase_type = 'course' then v_course.id else null end,
    case when p_purchase_type = 'lecture' then v_lecture.id else null end,
    case when p_purchase_type = 'live_session' then v_session.id else null end,
    p_purchase_type,
    v_amount
  )
  returning * into v_purchase;

  return v_purchase;
end;
$$;

create or replace function public.submit_quiz_attempt(
  p_quiz_id uuid,
  p_answers jsonb
)
returns public.quiz_attempts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_quiz public.quizzes;
  v_attempts integer;
  v_score numeric(5,2);
  v_attempt public.quiz_attempts;
begin
  if v_user_id is null then
    raise exception 'Sign in is required';
  end if;

  select * into v_quiz from public.quizzes
  where id = p_quiz_id and published;
  if not found then
    raise exception 'Quiz is unavailable';
  end if;

  if v_quiz.lecture_id is null then
    if not public.has_active_course_entitlement(v_user_id, v_quiz.course_id) then
      raise exception 'Course access is required';
    end if;
  elsif not public.can_access_lecture(v_quiz.lecture_id) and not (
    v_quiz.is_prerequisite and (
      public.has_active_course_entitlement(
        v_user_id,
        (select l.course_id from public.lectures l where l.id = v_quiz.lecture_id)
      )
      or public.has_active_lecture_entitlement(
        v_user_id,
        (select l.course_id from public.lectures l where l.id = v_quiz.lecture_id),
        v_quiz.lecture_id
      )
    )
  ) then
    raise exception 'Lecture access is required';
  end if;

  select count(*) into v_attempts from public.quiz_attempts
  where quiz_id = p_quiz_id and student_id = v_user_id;
  if v_attempts >= v_quiz.retakes_allowed + 1 then
    raise exception 'No quiz attempts remain';
  end if;

  select case
    when coalesce(sum(q.points), 0) = 0 then 0
    else round(100 * sum(case
      when coalesce((p_answers ->> q.id::text)::integer, -1) = a.correct_option then q.points
      else 0
    end) / sum(q.points), 2)
  end
  into v_score
  from public.quiz_questions q
  join public.quiz_answer_keys a on a.question_id = q.id
  where q.quiz_id = p_quiz_id;

  if not exists (select 1 from public.quiz_questions q where q.quiz_id = p_quiz_id) then
    raise exception 'Quiz has no questions';
  end if;

  insert into public.quiz_attempts (quiz_id, student_id, score, passed, answers)
  values (p_quiz_id, v_user_id, v_score, v_score >= v_quiz.passing_score, coalesce(p_answers, '{}'::jsonb))
  returning * into v_attempt;

  return v_attempt;
end;
$$;

create or replace function public.record_lecture_progress(
  p_lecture_id uuid,
  p_watched_seconds integer,
  p_video_duration_seconds integer
)
returns public.learning_progress
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_progress public.learning_progress;
  v_watched integer;
  v_completed timestamptz;
begin
  if v_user_id is null or not public.can_access_lecture(p_lecture_id) then
    raise exception 'Lecture access is required';
  end if;
  if p_video_duration_seconds <= 0 or p_watched_seconds < 0
    or p_watched_seconds > p_video_duration_seconds then
    raise exception 'Invalid playback progress';
  end if;

  select greatest(coalesce(p.watched_seconds, 0), p_watched_seconds)
  into v_watched
  from (select 1) one
  left join public.learning_progress p
    on p.student_id = v_user_id and p.lecture_id = p_lecture_id;

  if v_watched::numeric / p_video_duration_seconds >= 0.75 then
    v_completed := now();
  end if;

  insert into public.learning_progress (
    student_id, lecture_id, watched_seconds, video_duration_seconds, completed_at, updated_at
  ) values (
    v_user_id, p_lecture_id, v_watched, p_video_duration_seconds, v_completed, now()
  )
  on conflict (student_id, lecture_id) do update
    set watched_seconds = greatest(public.learning_progress.watched_seconds, excluded.watched_seconds),
        video_duration_seconds = excluded.video_duration_seconds,
        completed_at = coalesce(public.learning_progress.completed_at, excluded.completed_at),
        updated_at = now()
  returning * into v_progress;

  return v_progress;
end;
$$;

create or replace function public.mark_notification_read(p_notification_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.notifications
  set read_at = now()
  where id = p_notification_id and user_id = (select auth.uid());
  if not found then
    raise exception 'Notification not found';
  end if;
end;
$$;

drop policy if exists "students read own quiz attempts" on public.quiz_attempts;
drop policy if exists "admins moderate reviews" on public.reviews;
drop policy if exists "users mark own notifications" on public.notifications;

create policy "students read own quiz attempts" on public.quiz_attempts
  for select using (student_id = (select auth.uid()) or public.is_admin());
create policy "admins moderate reviews" on public.reviews
  for update using (public.is_admin()) with check (public.is_admin());

create policy "authorized meeting links" on public.live_session_links
  for select using (public.can_access_live_session(session_id));
create policy "teachers manage meeting links" on public.live_session_links
  for all using (
    public.is_admin()
    or exists (
      select 1 from public.live_sessions s
      join public.courses c on c.id = s.course_id
      where s.id = session_id and c.teacher_id = (select auth.uid())
    )
  )
  with check (
    public.is_admin()
    or exists (
      select 1 from public.live_sessions s
      join public.courses c on c.id = s.course_id
      where s.id = session_id and c.teacher_id = (select auth.uid())
    )
  );

grant execute on function public.simulate_payment(uuid, boolean) to authenticated;
grant execute on function public.simulate_refund(uuid) to authenticated;
grant execute on function public.review_teacher_application(uuid, text) to authenticated;
grant execute on function public.create_simulated_purchase(text, uuid, uuid, uuid) to authenticated;
grant execute on function public.submit_quiz_attempt(uuid, jsonb) to authenticated;
grant execute on function public.record_lecture_progress(uuid, integer, integer) to authenticated;
grant execute on function public.mark_notification_read(uuid) to authenticated;

grant select on public.profiles, public.teacher_profiles, public.courses, public.lectures,
  public.live_sessions, public.quizzes, public.quiz_questions, public.purchases,
  public.entitlements, public.quiz_attempts, public.learning_progress,
  public.support_requests, public.reviews, public.notifications to authenticated;
grant insert, update, delete on public.courses, public.lectures, public.live_sessions,
  public.quizzes, public.quiz_questions, public.support_requests, public.reviews
  to authenticated;

