-- Require enrollment for student support requests to the course teacher.
drop policy if exists "students create course support" on public.support_requests;
create policy "enrolled students create course support"
  on public.support_requests for insert
  with check (
    student_id = (select auth.uid())
    and exists (
      select 1
      from public.courses c
      where c.id = course_id
        and c.teacher_id = teacher_id
        and c.status = 'published'
        and (
          exists (
            select 1 from public.entitlements e
            where e.student_id = (select auth.uid())
              and e.revoked_at is null
              and e.course_id = c.id
          )
          or exists (
            select 1
            from public.entitlements e
            join public.live_sessions s on s.id = e.live_session_id
            where e.student_id = (select auth.uid())
              and e.revoked_at is null
              and s.course_id = c.id
          )
        )
    )
  );