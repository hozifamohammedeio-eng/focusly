-- Additive local review only. Reward/currency/part rules are unchanged.
begin;
alter table public.study_experience_preferences
 add column city_preview boolean not null default true,
 add column city_preview_motion boolean not null default true,
 add column city_life boolean not null default false;
-- Immutable evidence captured AFTER a trusted part award in the same transaction.
-- No task/subject/session FK: editing/deleting those rows cannot erase the story.
-- Account deletion remains authoritative through auth.users ON DELETE CASCADE.
create table public.city_building_contributions (
 user_id uuid not null references auth.users(id) on delete cascade,
 session_id uuid not null,
 reward_event_id uuid not null unique,
 building_key text not null references public.city_building_catalog(key),
 part integer not null check(part between 1 and 12),
 duration_seconds integer not null check(duration_seconds >= 60),
 session_started_at timestamptz not null,
 session_ended_at timestamptz not null,
 task_id uuid, task_title text,
 subject_id uuid, subject_name text,
 awarded_at timestamptz not null,
 primary key(user_id,session_id),
 unique(user_id,building_key,part)
);
create index city_contributions_history on public.city_building_contributions(user_id,building_key,awarded_at desc);
alter table public.city_building_contributions enable row level security;
revoke all on public.city_building_contributions from public,anon,authenticated;
grant select on public.city_building_contributions to authenticated;
create policy city_contributions_own on public.city_building_contributions for select to authenticated using((select auth.uid())=user_id);
create function focusly_construction_internal.record_contribution()
returns trigger language plpgsql security definer set search_path='' as $$
declare s public.focus_sessions%rowtype; task_label text; subject_label text;
begin
 if auth.uid() is null or auth.uid()<>new.user_id then raise exception 'Owned reward required' using errcode='42501'; end if;
 select * into s from public.focus_sessions where id=new.session_id and user_id=new.user_id and completed and timer_state='completed';
 if not found then raise exception 'Completed session required' using errcode='42501'; end if;
 select title into task_label from public.tasks where id=s.task_id and user_id=new.user_id;
 select name into subject_label from public.subjects where id=s.subject_id and user_id=new.user_id;
 insert into public.city_building_contributions(user_id,session_id,reward_event_id,building_key,part,duration_seconds,session_started_at,session_ended_at,task_id,task_title,subject_id,subject_name,awarded_at)
 values(new.user_id,new.session_id,new.reward_event_id,new.building_key,new.part,s.duration_seconds,s.started_at,s.ended_at,s.task_id,task_label,s.subject_id,subject_label,new.created_at);
 return new;
end; $$;
revoke all on function focusly_construction_internal.record_contribution() from public,anon,authenticated;
create trigger city_contribution_after_part after insert on public.city_construction_awards
for each row execute function focusly_construction_internal.record_contribution();
-- Deliberately NO inferred historical backfill. Known parts stay intact.
create function public.get_city_building_story(p_key text)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
 'key',c.key,
 'recordedSessions',(select count(*) from public.city_building_contributions where user_id=(select auth.uid()) and building_key=c.key),
 'recordedSeconds',coalesce((select sum(duration_seconds) from public.city_building_contributions where user_id=(select auth.uid()) and building_key=c.key),0),
 'historyComplete',coalesce((select parts from public.city_construction_parts where user_id=(select auth.uid()) and building_key=c.key),0)=(select count(*) from public.city_building_contributions where user_id=(select auth.uid()) and building_key=c.key),
 'firstRecordedAt',(select min(session_started_at) from public.city_building_contributions where user_id=(select auth.uid()) and building_key=c.key),
 'completedAt',(select awarded_at from public.city_building_contributions where user_id=(select auth.uid()) and building_key=c.key and part=12),
 'contributions',coalesce((select jsonb_agg(to_jsonb(r) order by r.awarded_at desc) from
 (select session_id,part,duration_seconds,session_started_at,session_ended_at,task_id,task_title,subject_id,subject_name,awarded_at
 from public.city_building_contributions where user_id=(select auth.uid()) and building_key=c.key order by awarded_at desc limit 20) r),'[]'::jsonb)
 ) from public.city_building_catalog c where c.key=p_key and (select auth.uid()) is not null;
$$;
revoke all on function public.get_city_building_story(text) from public,anon,authenticated;
grant execute on function public.get_city_building_story(text) to authenticated;
-- Read-only target recovery; existing ownership, pending and activity logic retained.
create or replace function public.get_city_construction()
returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'parts',(select jsonb_object_agg(c.key,coalesce(p.parts,0)) from public.city_building_catalog c
      left join public.city_construction_parts p on p.building_key=c.key and p.user_id=(select auth.uid())
      where c.key in ('focus_tower','knowledge_center','library_district','science_lab','language_academy','planner_hall')),
    'target',(select building_key from public.city_construction_preferences where user_id=(select auth.uid())),
    'pending',(select f.id from public.focus_sessions f join public.city_construction_targets t on t.session_id=f.id and t.user_id=f.user_id
      where f.user_id=(select auth.uid()) and t.building_key is not null and f.completed and f.timer_state='completed'
        and f.duration_seconds>=60 and (f.planned_seconds is null or f.duration_seconds>=f.planned_seconds)
        and not exists(select 1 from public.progression_reward_events e where e.user_id=f.user_id and e.event_type='focus_completed' and e.source_id=f.id::text)
      order by f.ended_at desc limit 1),
    'active',(select jsonb_build_object('sessionId',f.id,'key',t.building_key)
      from public.focus_sessions f left join public.city_construction_targets t on t.session_id=f.id and t.user_id=f.user_id
      where f.user_id=(select auth.uid()) and f.timer_state in ('running','paused') order by f.started_at desc limit 1),
    'recent',(select jsonb_build_object('sessionId',f.id,'key',t.building_key) from public.focus_sessions f join public.city_construction_targets t on t.session_id=f.id and t.user_id=f.user_id where f.user_id=(select auth.uid()) and f.timer_state in ('completed','discarded') order by f.started_at desc limit 1),
    'activity',coalesce((select jsonb_agg(jsonb_build_object('sessionId',a.session_id,'key',a.building_key,'part',a.part,'at',a.created_at) order by a.created_at desc)
      from (select * from public.city_construction_awards where user_id=(select auth.uid()) order by created_at desc limit 5) a),'[]'::jsonb)
  ) where (select auth.uid()) is not null;
$$;
revoke all on function public.get_city_construction() from public,anon;
grant execute on function public.get_city_construction() to authenticated;

commit;
