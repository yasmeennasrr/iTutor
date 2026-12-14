drop policy if exists "entitled students publish reviews" on public.reviews;
create policy "entitled students publish reviews" on public.reviews
  for insert with check (
    student_id = (select auth.uid())
    and moderation_status = 'approved'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'student'
        and p.account_status = 'active'
    )
    and exists (
      select 1
      from public.entitlements e
      where e.student_id = (select auth.uid())
        and e.revoked_at is null
        and (
          e.course_id = reviews.course_id
          or exists (
            select 1 from public.lectures l
            where l.id = e.lecture_id
              and l.course_id = reviews.course_id
          )
          or exists (
            select 1 from public.live_sessions s
            where s.id = e.live_session_id
              and s.course_id = reviews.course_id
          )
        )
    )
  );

drop policy if exists "course files visible to owner and entitled learners" on storage.objects;
create policy "course files visible to owner and entitled learners" on storage.objects
  for select to authenticated using (
    bucket_id = 'course-content'
    and (
      public.is_admin()
      or exists (
        select 1
        from public.lectures l
        join public.courses c on c.id = l.course_id
        join public.profiles p on p.id = (select auth.uid())
        where l.id::text = (storage.foldername(objects.name))[1]
          and c.teacher_id = (select auth.uid())
          and p.role = 'teacher'
          and p.account_status = 'active'
      )
      or (
        (storage.foldername(objects.name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        and public.can_access_lecture(((storage.foldername(objects.name))[1])::uuid)
        and exists (
          select 1 from public.profiles p
          where p.id = (select auth.uid())
            and p.role = 'student'
            and p.account_status = 'active'
        )
      )
      or exists (
        select 1
        from public.lecture_assets la
        join public.lectures l on l.id = la.lecture_id
        join public.courses c on c.id = l.course_id
        join public.profiles p on p.id = (select auth.uid())
        cross join lateral jsonb_array_elements(
          case when jsonb_typeof(la.materials) = 'array' then la.materials else '[]'::jsonb end
        ) as material(value)
        where coalesce(
          case when jsonb_typeof(material.value) = 'string' then material.value #>> '{}' end,
          material.value ->> 'url'
        ) = 'storage://' || objects.bucket_id || '/' || objects.name
          and (
            (
              p.role = 'student'
              and p.account_status = 'active'
              and public.can_access_lecture(la.lecture_id)
            )
            or (
              p.role = 'teacher'
              and p.account_status = 'active'
              and c.teacher_id = (select auth.uid())
            )
          )
      )
    )
  );
