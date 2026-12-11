create table public.lecture_assets (
  lecture_id uuid primary key references public.lectures(id) on delete cascade,
  video_url text,
  materials jsonb not null default '[]'::jsonb
);

insert into public.lecture_assets (lecture_id, video_url, materials)
select id, video_url, materials from public.lectures
on conflict (lecture_id) do nothing;

alter table public.lectures drop column video_url;
alter table public.lectures drop column materials;
alter table public.lecture_assets enable row level security;

create policy "authorized learners read lecture assets" on public.lecture_assets
  for select using (public.can_access_lecture(lecture_id));
create policy "teachers manage lecture assets" on public.lecture_assets
  for all using (
    public.is_admin()
    or exists (
      select 1 from public.lectures l
      join public.courses c on c.id = l.course_id
      where l.id = lecture_id and c.teacher_id = (select auth.uid())
    )
  )
  with check (
    public.is_admin()
    or exists (
      select 1 from public.lectures l
      join public.courses c on c.id = l.course_id
      where l.id = lecture_id and c.teacher_id = (select auth.uid())
    )
  );

insert into public.live_session_links (session_id, meeting_url)
select id, meeting_url from public.live_sessions
where meeting_url is not null
on conflict (session_id) do update set meeting_url = excluded.meeting_url;

alter table public.live_sessions drop column meeting_url;

drop policy if exists "authorized calendar sessions" on public.live_sessions;
create policy "published session schedule" on public.live_sessions
  for select using (
    (
      status <> 'cancelled'
      and exists (
        select 1 from public.courses c where c.id = course_id and c.status = 'published'
      )
    )
    or exists (
      select 1 from public.courses c
      where c.id = course_id
        and (c.teacher_id = (select auth.uid()) or public.is_admin())
    )
  );

create or replace function public.save_quiz_question(
  p_quiz_id uuid,
  p_prompt text,
  p_options jsonb,
  p_correct_option integer,
  p_points numeric default 1,
  p_sequence_number integer default 1,
  p_question_id uuid default null
)
returns public.quiz_questions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_question public.quiz_questions;
begin
  if not (
    public.is_admin()
    or exists (
      select 1
      from public.quizzes q
      join public.courses c on c.id = q.course_id
      join public.profiles p on p.id = c.teacher_id
      where q.id = p_quiz_id
        and c.teacher_id = v_user_id
        and p.role = 'teacher'
    )
  ) then
    raise exception 'Teacher or administrator access required';
  end if;
  if jsonb_typeof(p_options) <> 'array'
    or jsonb_array_length(p_options) < 2
    or p_correct_option < 0
    or p_correct_option >= jsonb_array_length(p_options)
    or p_points <= 0 then
    raise exception 'Invalid question options or answer';
  end if;

  if p_question_id is null then
    insert into public.quiz_questions (
      quiz_id, prompt, options, points, sequence_number
    ) values (
      p_quiz_id, p_prompt, p_options, p_points, p_sequence_number
    )
    returning * into v_question;
  else
    update public.quiz_questions
    set prompt = p_prompt,
        options = p_options,
        points = p_points,
        sequence_number = p_sequence_number
    where id = p_question_id and quiz_id = p_quiz_id
    returning * into v_question;
    if not found then
      raise exception 'Question not found';
    end if;
  end if;

  insert into public.quiz_answer_keys (question_id, correct_option)
  values (v_question.id, p_correct_option)
  on conflict (question_id) do update
    set correct_option = excluded.correct_option;

  return v_question;
end;
$$;

grant select on public.lecture_assets, public.live_session_links to authenticated;
grant insert, update, delete on public.lecture_assets, public.live_session_links to authenticated;
grant execute on function public.save_quiz_question(uuid, text, jsonb, integer, numeric, integer, uuid)
  to authenticated;

