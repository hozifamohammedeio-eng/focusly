
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

create table if not exists public.study_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists study_push_subscriptions_user_idx
  on public.study_push_subscriptions(user_id);

alter table public.study_push_subscriptions enable row level security;

revoke all on table public.study_push_subscriptions from anon;
grant select, insert, update, delete on table public.study_push_subscriptions to authenticated;

drop policy if exists "study_push_select_own" on public.study_push_subscriptions;
create policy "study_push_select_own"
  on public.study_push_subscriptions for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "study_push_insert_own" on public.study_push_subscriptions;
create policy "study_push_insert_own"
  on public.study_push_subscriptions for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "study_push_update_own" on public.study_push_subscriptions;
create policy "study_push_update_own"
  on public.study_push_subscriptions for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "study_push_delete_own" on public.study_push_subscriptions;
create policy "study_push_delete_own"
  on public.study_push_subscriptions for delete to authenticated
  using ((select auth.uid()) = user_id);

create table if not exists public.study_notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  schedule_item_id uuid not null references public.study_schedule_items(id) on delete cascade,
  subscription_id uuid not null references public.study_push_subscriptions(id) on delete cascade,
  occurrence_at timestamptz not null,
  sent_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint study_notification_deliveries_unique
    unique (schedule_item_id, subscription_id, occurrence_at)
);

create index if not exists study_notification_deliveries_user_idx
  on public.study_notification_deliveries(user_id, sent_at desc);

alter table public.study_notification_deliveries enable row level security;
revoke all on table public.study_notification_deliveries from anon, authenticated;
