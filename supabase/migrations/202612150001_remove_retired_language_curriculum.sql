begin;

-- Keep existing learning/payment history while removing the retired choice from active records.
update public.student_profiles
set curriculum = null,
    updated_at = now()
where curriculum = 'IELTS / TOEFL';

with retired_courses as (
  select id, title
  from public.courses
  where curriculum = 'IELTS / TOEFL'
)
update public.courses c
set title = regexp_replace(
      c.title,
      '^(IELTS|TOEFL)([[:space:]]+Academic)?(:[[:space:]]*)?',
      'Academic English: ',
      'i'
    ),
    description = 'Build academic English reading skills through guided practice, text analysis, and strategies for finding evidence and managing time.',
    subject = 'English',
    curriculum = 'Egyptian Thanaweya Amma',
    grade = 'Grade 12',
    updated_at = now()
where c.curriculum = 'IELTS / TOEFL';

update public.quizzes q
set title = regexp_replace(
      q.title,
      '^(IELTS|TOEFL)([[:space:]]+Academic)?(:[[:space:]]*)?',
      'Academic English: ',
      'i'
    )
where q.course_id in (
  select id from public.courses
  where subject = 'English'
    and curriculum = 'Egyptian Thanaweya Amma'
    and title ilike 'Academic English:%'
);

update public.support_requests
set message = regexp_replace(
      message,
      'IELTS([[:space:]]*/[[:space:]]*TOEFL)?|TOEFL',
      'academic English',
      'gi'
    ),
    updated_at = now()
where message ~* 'IELTS|TOEFL';

alter table public.courses
  add constraint courses_curriculum_supported_check
  check (curriculum in (
    'Egyptian Thanaweya Amma',
    'Cambridge IGCSE / A-Level',
    'International Baccalaureate',
    'American Diploma / SAT',
    'Canadian curriculum',
    'French Baccalauréat',
    'German Abitur'
  ));

alter table public.student_profiles
  add constraint student_profiles_curriculum_supported_check
  check (
    curriculum is null or curriculum in (
      'Egyptian Thanaweya Amma',
      'Cambridge IGCSE / A-Level',
      'International Baccalaureate',
      'American Diploma / SAT',
      'Canadian curriculum',
      'French Baccalauréat',
      'German Abitur'
    )
  );

commit;
