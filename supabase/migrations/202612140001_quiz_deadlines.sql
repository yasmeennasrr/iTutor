alter table public.quizzes
  add column if not exists due_at timestamptz;

comment on column public.quizzes.due_at is
  'Optional deadline shown to enrolled students in their calendar.';