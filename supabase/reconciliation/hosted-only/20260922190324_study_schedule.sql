
create table if not exists public.study_schedule_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid null,
  title text not null,
  kind text not null,
  weekday smallint not null,
  local_time time without time zone null,
  time_zone text not null default 'UTC',
  remind_before_minutes integer null,
  notifications_enabled boolean not null default false,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint study_schedule_items_title_check
    check (char_length(btrim(title)) between 1 and 200),
  constraint study_schedule_items_kind_check
    check (kind in ('lesson', 'lecture_release')),
  constraint study_schedule_items_weekday_check
    check (weekday between 0 and 6),
  constraint study_schedule_items_timezone_check
    check (private.valid_time_zone(time_zone)),
  constraint study_schedule_items_reminder_check
    check (remind_before_minutes is null or remind_before_minutes between 0 and 10080),
  constraint study_schedule_items_notification_time_check
    check (not notifications_enabled or local_time is not null),

  constraint study_schedule_items_subject_owner_fk
    foreign key (subject_id, user_id)
    references public.subjects(id, user_id)
    on delete set null
);

create index if not exists study_schedule_items_user_weekday_idx
  on public.study_schedule_items(user_id, weekday)
  where enabled;

alter table public.study_schedule_items enable row level security;

revoke all on table public.study_schedule_items from anon;
grant select, insert, update, delete on table public.study_schedule_items to authenticated;

drop policy if exists "study_schedule_select_own" on public.study_schedule_items;
create policy "study_schedule_select_own"
  on public.study_schedule_items
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "study_schedule_insert_own" on public.study_schedule_items;
create policy "study_schedule_insert_own"
  on public.study_schedule_items
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "study_schedule_update_own" on public.study_schedule_items;
create policy "study_schedule_update_own"
  on public.study_schedule_items
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "study_schedule_delete_own" on public.study_schedule_items;
create policy "study_schedule_delete_own"
  on public.study_schedule_items
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
