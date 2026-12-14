-- Internal bookkeeping for the repeat-safe demo seed operation.
create table if not exists public.demo_seed_records (
  record_key text primary key,
  record_id uuid not null,
  created_at timestamptz not null default now()
);

create table if not exists public.demo_seed_runs (
  seed_name text primary key,
  seeded_at timestamptz not null default now(),
  seeded_by uuid references public.profiles(id) on delete set null,
  summary jsonb not null default '{}'::jsonb
);

alter table public.demo_seed_records enable row level security;
alter table public.demo_seed_runs enable row level security;
revoke all on public.demo_seed_records, public.demo_seed_runs from public, anon, authenticated;
grant all on public.demo_seed_records, public.demo_seed_runs to service_role;
