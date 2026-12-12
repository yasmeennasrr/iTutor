-- Private teacher course files and simulated payout requests.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'course-content',
  'course-content',
  false,
  104857600,
  array[
    'video/mp4', 'video/quicktime', 'video/webm',
    'application/pdf', 'application/zip', 'application/x-zip-compressed',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "course files visible to owner and entitled learners"
on storage.objects for select to authenticated
using (
  bucket_id = 'course-content'
  and (
    public.is_admin()
    or exists (
      select 1
      from public.lectures l
      join public.courses c on c.id = l.course_id
      where l.id::text = (storage.foldername(name))[1]
        and c.teacher_id = (select auth.uid())
    )
    or case
      when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then public.can_access_lecture(((storage.foldername(name))[1])::uuid)
      else false
    end
  )
);

create policy "verified teachers upload course files"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'course-content'
  and exists (
    select 1
    from public.lectures l
    join public.courses c on c.id = l.course_id
    join public.profiles p on p.id = c.teacher_id
    join public.teacher_profiles tp on tp.user_id = p.id
    where l.id::text = (storage.foldername(name))[1]
      and c.teacher_id = (select auth.uid())
      and p.role = 'teacher'
      and p.account_status = 'active'
      and tp.verification_status = 'verified'
  )
);

create policy "verified teachers delete their course files"
on storage.objects for delete to authenticated
using (
  bucket_id = 'course-content'
  and exists (
    select 1
    from public.lectures l
    join public.courses c on c.id = l.course_id
    join public.profiles p on p.id = c.teacher_id
    join public.teacher_profiles tp on tp.user_id = p.id
    where l.id::text = (storage.foldername(name))[1]
      and c.teacher_id = (select auth.uid())
      and p.role = 'teacher'
      and p.account_status = 'active'
      and tp.verification_status = 'verified'
  )
);

create table public.teacher_payout_requests (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id),
  amount numeric(10,2) not null check (amount > 0),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'paid', 'cancelled')),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id),
  note text,
  provider text not null default 'simulated' check (provider = 'simulated')
);

alter table public.teacher_payout_requests enable row level security;
create policy "teachers read own payout requests"
on public.teacher_payout_requests for select to authenticated
using (teacher_id = (select auth.uid()) or public.is_admin());
create policy "administrators manage payout requests"
on public.teacher_payout_requests for update to authenticated
using (public.is_admin()) with check (public.is_admin());
grant select, update on public.teacher_payout_requests to authenticated;
revoke insert, delete on public.teacher_payout_requests from anon, authenticated;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.teacher_earnings_snapshot()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_teacher_id uuid := (select auth.uid());
  v_sales_total numeric(10,2);
  v_sales_month numeric(10,2);
  v_reserved numeric(10,2);
  v_sales jsonb;
  v_payouts jsonb;
begin
  if v_teacher_id is null then
    raise exception 'Sign in is required';
  end if;
  if not exists (
    select 1 from public.profiles p
    join public.teacher_profiles tp on tp.user_id = p.id
    where p.id = v_teacher_id and p.role = 'teacher'
      and p.account_status = 'active' and tp.verification_status = 'verified'
  ) then
    raise exception 'A verified teacher account is required';
  end if;

  with teacher_sales as (
    select p.id, p.amount, p.currency, p.payment_status, p.purchase_type,
           p.created_at, c.title as course_title
    from public.purchases p
    left join public.lectures l on l.id = p.lecture_id
    left join public.live_sessions s on s.id = p.live_session_id
    join public.courses c on c.id = coalesce(p.course_id, l.course_id, s.course_id)
    where c.teacher_id = v_teacher_id
  )
  select coalesce(sum(amount) filter (where payment_status = 'paid'), 0),
         coalesce(sum(amount) filter (
           where payment_status = 'paid'
             and created_at >= date_trunc('month', now())
         ), 0),
         coalesce(jsonb_agg(jsonb_build_object(
           'id', id, 'course_title', course_title, 'amount', amount,
           'currency', currency, 'payment_status', payment_status,
           'purchase_type', purchase_type, 'created_at', created_at
         ) order by created_at desc) filter (where payment_status in ('paid', 'refunded')), '[]'::jsonb)
  into v_sales_total, v_sales_month, v_sales
  from teacher_sales;

  select coalesce(sum(amount), 0) into v_reserved
  from public.teacher_payout_requests
  where teacher_id = v_teacher_id and status in ('pending', 'approved', 'paid');

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'amount', amount, 'status', status,
    'requested_at', requested_at, 'note', note
  ) order by requested_at desc), '[]'::jsonb)
  into v_payouts
  from public.teacher_payout_requests where teacher_id = v_teacher_id;

  return jsonb_build_object(
    'total_earnings', v_sales_total,
    'this_month', v_sales_month,
    'available_for_payout', greatest(v_sales_total - v_reserved, 0),
    'sales', v_sales,
    'payout_requests', v_payouts
  );
end;
$$;

create or replace function private.request_teacher_payout(p_amount numeric)
returns public.teacher_payout_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_teacher_id uuid := (select auth.uid());
  v_sales_total numeric(10,2);
  v_reserved numeric(10,2);
  v_request public.teacher_payout_requests;
begin
  if v_teacher_id is null then
    raise exception 'Sign in is required';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount <> round(p_amount, 2) then
    raise exception 'Enter a payout amount greater than zero with at most two decimals';
  end if;

  perform 1 from public.teacher_profiles tp
  join public.profiles p on p.id = tp.user_id
  where tp.user_id = v_teacher_id and p.role = 'teacher'
    and p.account_status = 'active' and tp.verification_status = 'verified'
  for update of tp;
  if not found then
    raise exception 'A verified teacher account is required';
  end if;

  select coalesce(sum(p.amount), 0) into v_sales_total
  from public.purchases p
  left join public.lectures l on l.id = p.lecture_id
  left join public.live_sessions s on s.id = p.live_session_id
  join public.courses c on c.id = coalesce(p.course_id, l.course_id, s.course_id)
  where c.teacher_id = v_teacher_id and p.payment_status = 'paid';

  select coalesce(sum(amount), 0) into v_reserved
  from public.teacher_payout_requests
  where teacher_id = v_teacher_id and status in ('pending', 'approved', 'paid');

  if p_amount > greatest(v_sales_total - v_reserved, 0) then
    raise exception 'Payout amount exceeds the available simulated balance';
  end if;

  insert into public.teacher_payout_requests (teacher_id, amount)
  values (v_teacher_id, p_amount)
  returning * into v_request;
  return v_request;
end;
$$;

revoke all on function private.teacher_earnings_snapshot() from public, anon;
revoke all on function private.request_teacher_payout(numeric) from public, anon;
grant execute on function private.teacher_earnings_snapshot() to authenticated;
grant execute on function private.request_teacher_payout(numeric) to authenticated;

create or replace function public.teacher_earnings_snapshot()
returns jsonb language sql stable
as $$ select private.teacher_earnings_snapshot(); $$;
create or replace function public.request_teacher_payout(p_amount numeric)
returns public.teacher_payout_requests language sql
as $$ select private.request_teacher_payout(p_amount); $$;
revoke all on function public.teacher_earnings_snapshot() from public, anon;
revoke all on function public.request_teacher_payout(numeric) from public, anon;
grant execute on function public.teacher_earnings_snapshot() to authenticated;
grant execute on function public.request_teacher_payout(numeric) to authenticated;
