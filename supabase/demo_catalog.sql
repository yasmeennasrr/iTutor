-- Optional demo data for a non-production iLearn Supabase project.
-- Apply all migrations, sign up and confirm a normal account, run
-- bootstrap_first_admin.sql for that account, then run this script as the
-- Supabase project owner in the SQL Editor.
--
-- This creates two published courses owned by the first administrator:
-- recorded Biology (lesson, prerequisite exam, practice quiz) and live-only
-- Mathematics (two future sessions). It creates no student accounts,
-- purchases, entitlements, or learner progress. Students must use the app's
-- simulated checkout themselves. IDs are stable, so rerunning updates the
-- same sample catalog instead of creating duplicates.
--
-- The Biology lecture uses MDN's public sample flower video only to exercise
-- the video player and progress flow. Replace it with course media before a
-- real launch. The live sessions intentionally have no meeting URL.

begin;

do $$
declare
  v_admin_id uuid;
  v_biology_course_id constant uuid := '10000000-0000-4000-8000-000000000001';
  v_math_course_id constant uuid := '10000000-0000-4000-8000-000000000002';
  v_biology_lecture_id constant uuid := '20000000-0000-4000-8000-000000000001';
  v_quiz_prerequisite_id constant uuid := '30000000-0000-4000-8000-000000000001';
  v_quiz_practice_id constant uuid := '30000000-0000-4000-8000-000000000002';
  v_question_prerequisite_id constant uuid := '40000000-0000-4000-8000-000000000001';
  v_question_practice_id constant uuid := '40000000-0000-4000-8000-000000000002';
  v_session_one_id constant uuid := '50000000-0000-4000-8000-000000000001';
  v_session_two_id constant uuid := '50000000-0000-4000-8000-000000000002';
begin
  select id into v_admin_id
  from public.profiles
  where role = 'admin' and account_status = 'active'
  order by created_at
  limit 1;

  if v_admin_id is null then
    raise exception 'Run bootstrap_first_admin.sql before installing demo catalog data';
  end if;

  -- Admin remains an admin. The verified teacher profile allows the course
  -- publication guard to validate these sample courses when SQL runs as owner.
  insert into public.teacher_profiles (
    user_id, verification_status, bio, credentials, reviewed_by, reviewed_at
  ) values (
    v_admin_id, 'verified', 'iLearn MVP demo catalog owner',
    '[{"type":"Demo profile","institution":"iLearn MVP","reference":"DEMO"}]'::jsonb,
    v_admin_id, now()
  )
  on conflict (user_id) do update
    set verification_status = 'verified',
        bio = excluded.bio,
        credentials = excluded.credentials,
        reviewed_by = excluded.reviewed_by,
        reviewed_at = excluded.reviewed_at;

  insert into public.courses (
    id, teacher_id, title, description, subject, curriculum, grade,
    delivery_type, status, course_price, starts_at, ends_at
  ) values
    (
      v_biology_course_id, v_admin_id, 'IGCSE Biology: Core Concepts',
      'A demo recorded course for practicing simulated checkout, prerequisites, lesson progress, quizzes, support, and reviews.',
      'Biology', 'Cambridge IGCSE / A-Level', 'Grade 12',
      'recorded', 'draft', 1200.00, now() - interval '1 day', now() + interval '180 days'
    ),
    (
      v_math_course_id, v_admin_id, 'A-Level Mathematics: Functions & Calculus',
      'A demo live-only course for comparing full-course and individual-session access in simulated checkout.',
      'Mathematics', 'Cambridge IGCSE / A-Level', 'A-Level Year 1',
      'live_only', 'draft', 1600.00, now() - interval '1 day', now() + interval '180 days'
    )
  on conflict (id) do update set
    teacher_id = excluded.teacher_id,
    title = excluded.title,
    description = excluded.description,
    subject = excluded.subject,
    curriculum = excluded.curriculum,
    grade = excluded.grade,
    delivery_type = excluded.delivery_type,
    course_price = excluded.course_price,
    starts_at = excluded.starts_at,
    ends_at = excluded.ends_at;

  insert into public.lectures (
    id, course_id, title, description, sequence_number, published_at,
    completion_window_hours, price, status
  ) values (
    v_biology_lecture_id, v_biology_course_id, 'Cells, DNA, and Inheritance',
    'Use this short public sample clip to try the lesson player and saved watch progress.',
    1, now(), 168, 0, 'published'
  )
  on conflict (id) do update set
    course_id = excluded.course_id,
    title = excluded.title,
    description = excluded.description,
    sequence_number = excluded.sequence_number,
    published_at = excluded.published_at,
    completion_window_hours = excluded.completion_window_hours,
    price = excluded.price,
    status = excluded.status;

  insert into public.lecture_assets (lecture_id, video_url, materials)
  values (
    v_biology_lecture_id,
    'https://mdn.github.io/shared-assets/videos/flower.mp4',
    '[]'::jsonb
  )
  on conflict (lecture_id) do update
    set video_url = excluded.video_url, materials = excluded.materials;

  insert into public.live_sessions (
    id, course_id, title, starts_at, ends_at, session_price, status
  ) values
    (
      v_session_one_id, v_math_course_id, 'Functions and Graphs',
      now() + interval '1 day', now() + interval '1 day 1 hour', 350.00, 'scheduled'
    ),
    (
      v_session_two_id, v_math_course_id, 'Introduction to Differentiation',
      now() + interval '7 days', now() + interval '7 days 1 hour', 400.00, 'scheduled'
    )
  on conflict (id) do update set
    course_id = excluded.course_id,
    title = excluded.title,
    starts_at = excluded.starts_at,
    ends_at = excluded.ends_at,
    session_price = excluded.session_price,
    status = excluded.status;

  insert into public.quizzes (
    id, course_id, lecture_id, title, is_prerequisite,
    passing_score, retakes_allowed, published
  ) values
    (
      v_quiz_prerequisite_id, v_biology_course_id, v_biology_lecture_id,
      'Biology prerequisite: cell basics', true, 50, 2, true
    ),
    (
      v_quiz_practice_id, v_biology_course_id, null,
      'Biology progress check', false, 50, 2, true
    )
  on conflict (id) do update set
    course_id = excluded.course_id,
    lecture_id = excluded.lecture_id,
    title = excluded.title,
    is_prerequisite = excluded.is_prerequisite,
    passing_score = excluded.passing_score,
    retakes_allowed = excluded.retakes_allowed,
    published = excluded.published;

  insert into public.quiz_questions (
    id, quiz_id, prompt, options, points, sequence_number
  ) values
    (
      v_question_prerequisite_id, v_quiz_prerequisite_id,
      'Which cell structure contains most of a cell’s genetic material?',
      '["Nucleus","Cell membrane","Ribosome","Cytoplasm"]'::jsonb, 1, 1
    ),
    (
      v_question_practice_id, v_quiz_practice_id,
      'Which process moves water across a partially permeable membrane?',
      '["Diffusion","Osmosis","Active transport","Respiration"]'::jsonb, 1, 1
    )
  on conflict (id) do update set
    quiz_id = excluded.quiz_id,
    prompt = excluded.prompt,
    options = excluded.options,
    points = excluded.points,
    sequence_number = excluded.sequence_number;

  insert into public.quiz_answer_keys (question_id, correct_option)
  values
    (v_question_prerequisite_id, 0),
    (v_question_practice_id, 1)
  on conflict (question_id) do update
    set correct_option = excluded.correct_option;

  -- Publish only after each course's required content exists.
  update public.courses set status = 'published'
  where id in (v_biology_course_id, v_math_course_id);

  raise notice 'Demo catalog installed: Biology course %, live Mathematics course %',
    v_biology_course_id, v_math_course_id;
end
$$;

commit;
