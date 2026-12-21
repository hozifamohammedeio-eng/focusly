
create table if not exists public.weekly_ai_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  period_start timestamptz not null,
  period_end timestamptz not null,
  locale text not null default 'en' check (locale in ('ar','en')),
  model text not null,
  source_summary jsonb not null default '{}'::jsonb,
  report jsonb not null default '{}'::jsonb,
  generated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists weekly_ai_reports_user_generated_idx
  on public.weekly_ai_reports(user_id, generated_at desc);

alter table public.weekly_ai_reports enable row level security;

revoke all on table public.weekly_ai_reports from anon;
revoke insert, update, delete on table public.weekly_ai_reports from authenticated;
grant select on table public.weekly_ai_reports to authenticated;

drop policy if exists "weekly_ai_reports_select_own" on public.weekly_ai_reports;
create policy "weekly_ai_reports_select_own"
  on public.weekly_ai_reports
  for select
  to authenticated
  using ((select auth.uid()) = user_id);
