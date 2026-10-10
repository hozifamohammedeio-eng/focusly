-- Additive, LOCAL/REVIEW ONLY. No existing rewards, prices, levels or timer
-- functions are replaced. One part is attached atomically to a NEW trusted
-- Focus reward. Countdown must reach its plan; Open Study must reach 60s.
begin;
create schema focusly_construction_internal;
revoke all on schema focusly_construction_internal from public, anon, authenticated;
-- Required only for the invoker wrapper to call the one explicit setter.
grant usage on schema focusly_construction_internal to authenticated;
alter default privileges in schema focusly_construction_internal revoke execute on functions from public;

create table public.city_construction_parts (
  user_id uuid not null references auth.users(id) on delete cascade,
  building_key text not null references public.city_building_catalog(key),
  parts integer not null default 0 check (parts between 0 and 12),
  legacy_parts integer not null default 0 check (legacy_parts between 0 and 12 and legacy_parts <= parts),
  primary key(user_id, building_key)
);
create table public.city_construction_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  building_key text references public.city_building_catalog(key)
);
create table public.city_construction_targets (
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.focus_sessions(id) on delete cascade,
  building_key text references public.city_building_catalog(key),
  primary key(user_id, session_id)
);
create table public.city_construction_awards (
  user_id uuid not null,
  session_id uuid not null,
  reward_event_id uuid not null unique references public.progression_reward_events(id) on delete cascade,
  building_key text not null references public.city_building_catalog(key),
  part integer not null check(part between 1 and 12),
  created_at timestamptz not null default clock_timestamp(),
  primary key(user_id, session_id),
  foreign key(user_id,session_id) references public.city_construction_targets(user_id,session_id) on delete cascade,
  unique(user_id,building_key,part)
);
create index city_construction_awards_recent on public.city_construction_awards(user_id,created_at desc);
create index city_construction_parts_building on public.city_construction_parts(building_key);
create index city_construction_preferences_building on public.city_construction_preferences(building_key);
create index city_construction_targets_building on public.city_construction_targets(building_key);
create index city_construction_targets_session on public.city_construction_targets(session_id);
create index city_construction_awards_building on public.city_construction_awards(building_key);

alter table public.city_construction_parts enable row level security;
alter table public.city_construction_preferences enable row level security;
alter table public.city_construction_targets enable row level security;
alter table public.city_construction_awards enable row level security;
revoke all on public.city_construction_parts, public.city_construction_preferences,
  public.city_construction_targets, public.city_construction_awards from public,anon,authenticated;
grant select on public.city_construction_parts, public.city_construction_preferences,
  public.city_construction_targets, public.city_construction_awards to authenticated;
create policy construction_parts_own on public.city_construction_parts for select to authenticated using((select auth.uid())=user_id);
create policy construction_preferences_own on public.city_construction_preferences for select to authenticated using((select auth.uid())=user_id);
create policy construction_targets_own on public.city_construction_targets for select to authenticated using((select auth.uid())=user_id);
create policy construction_awards_own on public.city_construction_awards for select to authenticated using((select auth.uid())=user_id);

-- Snapshot the previous 3-level city once, without changing it or replaying old
-- rewards. Level 1=4 parts, level 2=8, level 3=12. Future legacy progression
-- remains intact and separate; it does not grant construction parts.
insert into public.city_construction_parts(user_id,building_key,parts,legacy_parts)
select user_id,building_key,least(12,level*4),least(12,level*4) from public.user_city_buildings;

create function focusly_construction_internal.select_target(p_key text)
returns void language plpgsql security definer set search_path='' as $$
declare owner_id uuid:=auth.uid(); count_parts integer;
begin
  if owner_id is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if p_key is null or p_key not in ('focus_tower','knowledge_center','library_district','science_lab','language_academy','planner_hall') then
    raise exception 'Invalid building' using errcode='22023'; end if;
  insert into public.city_construction_preferences(user_id) values(owner_id) on conflict do nothing;
  perform 1 from public.city_construction_preferences where user_id=owner_id for update;
  insert into public.city_construction_parts(user_id,building_key) values(owner_id,p_key) on conflict do nothing;
  select parts into count_parts from public.city_construction_parts where user_id=owner_id and building_key=p_key for update;
  if count_parts>=12 then raise exception 'Building complete' using errcode='22023'; end if;
  update public.city_construction_preferences set building_key=p_key where user_id=owner_id;
end; $$;
revoke all on function focusly_construction_internal.select_target(text) from public,anon,authenticated;
grant execute on function focusly_construction_internal.select_target(text) to authenticated;
create function public.select_city_construction_target(p_key text)
returns void language sql security invoker set search_path='' as $$
  select focusly_construction_internal.select_target(p_key);
$$;
revoke all on function public.select_city_construction_target(text) from public,anon;
grant execute on function public.select_city_construction_target(text) to authenticated;

create function focusly_construction_internal.snapshot_target()
returns trigger language plpgsql security definer set search_path='' as $$
declare chosen text;
begin
  if new.timer_state is distinct from 'running' then return new; end if;
  if auth.uid() is null or new.user_id<>auth.uid() then
    raise exception 'Owned session required' using errcode='42501'; end if;
  insert into public.city_construction_preferences(user_id) values(new.user_id) on conflict do nothing;
  select p.building_key into chosen from public.city_construction_preferences p where p.user_id=new.user_id for update;
  if chosen is not null and exists(select 1 from public.city_construction_parts where user_id=new.user_id and building_key=chosen and parts>=12) then chosen:=null; end if;
  insert into public.city_construction_targets(user_id,session_id,building_key) values(new.user_id,new.id,chosen);
  return new;
end; $$;
revoke all on function focusly_construction_internal.snapshot_target() from public,anon,authenticated;
create trigger construction_snapshot_after_start after insert on public.focus_sessions
for each row execute function focusly_construction_internal.snapshot_target();

create function focusly_construction_internal.award_part()
returns trigger language plpgsql security definer set search_path='' as $$
declare selected_target text; next_part integer;
begin
  if new.event_type<>'focus_completed' then return new; end if;
  if auth.uid() is null or new.user_id<>auth.uid() then raise exception 'Owned reward required' using errcode='42501'; end if;
  -- Only canonical server-timed evidence with an immutable start snapshot.
  select t.building_key into selected_target
  from public.city_construction_targets t join public.focus_sessions f on f.id=t.session_id and f.user_id=t.user_id
  where t.user_id=new.user_id and f.id::text=new.source_id and f.completed and f.timer_state='completed'
    and f.ended_at is not null and f.duration_seconds>=60
    and (f.planned_seconds is null or f.duration_seconds>=f.planned_seconds);
  if selected_target is null then return new; end if;
  -- The existing reward RPC already locks progression_profiles. All construction
  -- paths lock preferences before parts, including simultaneous target changes.
  perform 1 from public.city_construction_preferences where user_id=new.user_id for update;
  insert into public.city_construction_parts(user_id,building_key) values(new.user_id,selected_target) on conflict do nothing;
  perform 1 from public.city_construction_parts where user_id=new.user_id and building_key=selected_target for update;
  if exists(select 1 from public.city_construction_awards where user_id=new.user_id and session_id::text=new.source_id) then return new; end if;
  update public.city_construction_parts set parts=parts+1 where user_id=new.user_id and building_key=selected_target and parts<12 returning parts into next_part;
  if next_part is null then return new; end if;
  insert into public.city_construction_awards(user_id,session_id,reward_event_id,building_key,part)
    values(new.user_id,new.source_id::uuid,new.id,selected_target,next_part);
  if next_part=12 then
    update public.city_construction_preferences set building_key=null where user_id=new.user_id and building_key=selected_target;
  end if;
  return new;
end; $$;
revoke all on function focusly_construction_internal.award_part() from public,anon,authenticated;
create trigger construction_after_focus_reward after insert on public.progression_reward_events
for each row when(new.event_type='focus_completed') execute function focusly_construction_internal.award_part();

-- Pure read: no awards, no provisioning and no dependency on caller identity
-- parameters. RLS is still evaluated as the caller.
create function public.get_city_construction()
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
    'activity',coalesce((select jsonb_agg(jsonb_build_object('sessionId',a.session_id,'key',a.building_key,'part',a.part,'at',a.created_at) order by a.created_at desc)
      from (select * from public.city_construction_awards where user_id=(select auth.uid()) order by created_at desc limit 5) a),'[]'::jsonb)
  ) where (select auth.uid()) is not null;
$$;
revoke all on function public.get_city_construction() from public,anon;
grant execute on function public.get_city_construction() to authenticated;
commit;
