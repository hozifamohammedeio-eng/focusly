-- Additive LOCAL/REVIEW migration. No reward, timer, task or auth functions change.
begin;
create table public.study_reflections (
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.focus_sessions(id) on delete cascade,
  note text not null default '' check (char_length(note) <= 1200),
  assessment text check (assessment in ('understood','practice','revisit')),
  updated_at timestamptz not null default now(),
  primary key(user_id,session_id)
);
create index study_reflections_session on public.study_reflections(session_id);
create index study_reflections_recent on public.study_reflections(user_id,updated_at desc);
alter table public.study_reflections enable row level security;
revoke all on public.study_reflections from public,anon,authenticated;
grant select,insert,update,delete on public.study_reflections to authenticated;
create policy reflections_read_own on public.study_reflections for select to authenticated
  using ((select auth.uid())=user_id);
create policy reflections_insert_own on public.study_reflections for insert to authenticated
  with check ((select auth.uid())=user_id and exists(select 1 from public.focus_sessions s
    where s.id=session_id and s.user_id=(select auth.uid()) and s.completed and s.timer_state='completed'));
create policy reflections_update_own on public.study_reflections for update to authenticated
  using ((select auth.uid())=user_id)
  with check ((select auth.uid())=user_id and exists(select 1 from public.focus_sessions s
    where s.id=session_id and s.user_id=(select auth.uid()) and s.completed and s.timer_state='completed'));
create policy reflections_delete_own on public.study_reflections for delete to authenticated
  using ((select auth.uid())=user_id);

-- Separate optional preferences keep existing user_settings and companion APIs compatible.
create table public.study_experience_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  glass_opacity integer not null default 94 check(glass_opacity between 88 and 100),
  background text not null default 'plain' check(background in ('plain','gradient')),
  density text not null default 'detailed' check(density in ('compact','detailed')),
  response_length text not null default 'short' check(response_length in ('short','detailed')),
  motivation text not null default 'gentle' check(motivation in ('off','gentle')),
  proactive boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.study_experience_preferences enable row level security;
revoke all on public.study_experience_preferences from public,anon,authenticated;
grant select,insert,update,delete on public.study_experience_preferences to authenticated;
create policy experience_own on public.study_experience_preferences for all to authenticated
  using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
commit;
