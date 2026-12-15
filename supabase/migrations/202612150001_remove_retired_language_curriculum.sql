begin;

-- Keep existing learning, support, review, and payment history while removing the retired choice.
with retired_courses as (
  select id, title,
    regexp_replace(
      title,
      '^(IELTS|TOEFL)([[:space:]]+Academic)?(:[[:space:]]*)?',
      'Academic English: ',
      'i'
    ) as new_title
  from public.courses
  where curriculum = 'IELTS / TOEFL'
)
update public.support_requests sr
set message = replace(sr.message, rc.title, rc.new_title),
    updated_at = now()
from retired_courses rc
where sr.course_id = rc.id;

with retired_courses as (
  select id, title,
    regexp_replace(
      title,
      '^(IELTS|TOEFL)([[:space:]]+Academic)?(:[[:space:]]*)?',
      'Academic English: ',
      'i'
    ) as new_title
  from public.courses
  where curriculum = 'IELTS / TOEFL'
)
update public.quizzes q
set title = replace(q.title, rc.title, rc.new_title)
from retired_courses rc
where q.course_id = rc.id;

update public.student_profiles
set curriculum = null,
    updated_at = now()
where curriculum = 'IELTS / TOEFL';

update public.courses
set title = regexp_replace(
      title,
      '^(IELTS|TOEFL)([[:space:]]+Academic)?(:[[:space:]]*)?',
      'Academic English: ',
      'i'
    ),
    description = 'Build academic English reading skills through guided practice, text analysis, and strategies for finding evidence and managing time.',
    subject = 'English',
    curriculum = 'Egyptian Thanaweya Amma',
    grade = 'Grade 12',
    updated_at = now()
where curriculum = 'IELTS / TOEFL';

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
