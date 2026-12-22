-- Full rollback of 20261222120000_city_v2_floors.sql. Run by hand, only after approval. Not a migration.
-- For a quick switch back, this file is not needed: update public.city_v2_config set engine = 'legacy';
-- KEEPS all five city_v2_* tables and their rows (clients can no longer read them). Nothing is deleted.
-- Running the migration again restores everything with the same data.
begin;
update public.city_v2_config set engine = 'legacy';
drop trigger if exists city_v2_session_start on public.focus_sessions;
drop trigger if exists city_v2_focus_reward on public.progression_reward_events;

-- The previous text of the legacy engine, plus only the approved protection for accounts that used v2.
create or replace function focusly_city_internal.process_reward(p_event_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  construction jsonb := '[]'::jsonb;
  definition record;
  owned public.user_city_buildings;
  target integer;
  max_target integer;
  receipt jsonb;
  generated_request_id uuid;
begin
  if owner_id is null or not exists (
    select 1 from public.progression_reward_events
    where id = p_event_id and user_id = owner_id
      and event_type in ('focus_completed', 'task_completed', 'challenge_completed')
  ) then
    raise exception 'Owned study reward required' using errcode = '42501';
  end if;
  -- City v2 check: start. An account that has used v2 is never spent for automatically.
  if exists (select 1 from public.city_v2_player where user_id = owner_id) then return construction; end if;
  -- City v2 check: end.
  perform 1 from public.progression_profiles where user_id = owner_id for update;
  if not found then raise exception 'Progression profile required' using errcode = 'P0002'; end if;
  select e.construction into receipt from public.city_auto_events e
    where e.reward_event_id = p_event_id and e.user_id = owner_id;
  if found then return receipt; end if;

  select max(max_level) into max_target from public.city_building_catalog;
  -- One level-first pass: all foundations, then all level-two upgrades, etc.
  -- Each building can advance at most once per round, up to catalog max_level.
  for target in 1..coalesce(max_target, 0) loop
    for definition in select key, max_level from public.city_building_catalog order by auto_priority, key loop
      select * into owned from public.user_city_buildings
        where user_id = owner_id and building_key = definition.key;
      if target > definition.max_level or coalesce(owned.level, 0) <> target - 1 then continue; end if;
      generated_request_id := gen_random_uuid();
      begin
        -- Reuse the sole authority for eligibility, prices, debits and levels.
        receipt := public.city_transaction(
          case when target = 1 then 'build' else 'upgrade' end,
          definition.key, generated_request_id, owned.id, owned.level
        );
      exception when sqlstate '22023' then
        if sqlerrm in ('Building requirement not met', 'Insufficient City balance') then
          continue;
        end if;
        raise;
      end;
      update public.city_transactions set source_reward_event_id = p_event_id
        where user_id = owner_id and city_transactions.request_id = generated_request_id;
      construction := construction || jsonb_build_array(receipt);
    end loop;
  end loop;
  -- Even an empty pass is durable: a duplicate source cannot spend later funds.
  insert into public.city_auto_events(reward_event_id, user_id, construction)
    values (p_event_id, owner_id, construction);
  return construction;
end;
$$;
revoke all on function focusly_city_internal.process_reward(uuid) from public, anon, authenticated;

drop function if exists public.select_city_v2_building(text), public.upgrade_city_v2_building(text, integer, uuid),
  public.mark_city_v2_seen(text), public.get_city_v2();
drop function if exists
  focusly_city2_internal.on_session_start(), focusly_city2_internal.on_focus_reward(),
  focusly_city2_internal.record_start(uuid, uuid), focusly_city2_internal.record_reward(uuid, uuid, uuid),
  focusly_city2_internal.select_building(text), focusly_city2_internal.buy_upgrade(text, integer, uuid),
  focusly_city2_internal.mark_seen(text), focusly_city2_internal.read_city(), focusly_city2_internal.require_player(),
  focusly_city2_internal.skip_legacy_spending(uuid), focusly_city2_internal.floor_day(uuid, timestamptz),
  focusly_city2_internal.building_state(uuid, text), focusly_city2_internal.hero_open(uuid),
  focusly_city2_internal.completed_count(uuid), focusly_city2_internal.floor_count(uuid, text), focusly_city2_internal.engine_on();
-- valid_config stays: the kept config table still checks itself with it.
revoke usage on schema focusly_city2_internal from authenticated;
revoke select on public.city_v2_player, public.city_v2_session_targets, public.city_v2_floors, public.city_v2_upgrades from authenticated;
commit;
