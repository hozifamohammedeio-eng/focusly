-- Living City 3D (C2): 12 buildings, one floor per completed focus session of 25+ minutes, coin upgrades.
-- TEST only until reviewed. Ships switched off: city_v2_config.engine = 'legacy' changes no behaviour.
-- Focus, task, challenge and achievement rewards are NOT changed by this file.
-- Safe to run again after supabase/rollback/20261222120000_city_v2_floors_down.sql: kept data is reused.
begin;

create schema if not exists focusly_city2_internal;
revoke all on schema focusly_city2_internal from public, anon, authenticated;
-- Needed only so the invoker wrappers below can call the granted functions. The schema is not exposed by the API.
grant usage on schema focusly_city2_internal to authenticated;

-- ---------- 1. Server config: one row, one place to change rules and prices ----------
create or replace function focusly_city2_internal.valid_config(p_buildings jsonb, p_costs jsonb, p_gates integer[])
returns boolean language plpgsql immutable set search_path = '' as $$
declare item record; price integer[];
begin
  if (select array_agg(k order by k) from jsonb_object_keys(p_buildings) k) is distinct from
    array['arch','arena','deco','gem','hero','hex','lib','needle','park','sail','twin','wave'] then return false; end if;
  for item in select key, value from jsonb_each(p_buildings) loop
    if coalesce((item.value->>'floors')::integer, 0) not between 1 and 200 then return false; end if;
    if coalesce(item.value->>'difficulty', '') <> all (array['easy','medium','hard','goal']) then return false; end if;
    if (item.key = 'hero') <> (item.value->>'difficulty' = 'goal') then return false; end if;
  end loop;
  if (select array_agg(k order by k) from jsonb_object_keys(p_costs) k) is distinct from
    array['easy','goal','hard','medium'] then return false; end if;
  for item in select key, value from jsonb_each(p_costs) loop
    select array_agg(v::integer order by n) into price from jsonb_array_elements_text(item.value) with ordinality as t(v, n);
    if coalesce(array_length(price, 1), 0) <> 3 or price[1] <= 0 or price[2] <= price[1] or price[3] <= price[2] then return false; end if;
  end loop;
  return coalesce(array_length(p_gates, 1), 0) > 0
    and p_gates = (select array_agg(distinct g order by g) from unnest(p_gates) g)
    and p_gates[1] >= 1 and p_gates[array_length(p_gates, 1)] <= 11;
exception when others then return false;
end;
$$;

create table if not exists public.city_v2_config (
  only_row boolean primary key default true check (only_row),
  engine text not null default 'legacy' check (engine in ('legacy', 'v2')),
  min_floor_seconds integer not null default 1500 check (min_floor_seconds >= 60),
  daily_floor_cap integer not null default 8 check (daily_floor_cap between 1 and 50),
  hero_gates integer[] not null default '{2,4,6,8,11}',
  hero_floors_per_gate integer not null default 12 check (hero_floors_per_gate > 0),
  buildings jsonb not null default '{
    "hero":{"difficulty":"goal","floors":60},
    "lib":{"difficulty":"easy","floors":3},"arch":{"difficulty":"easy","floors":3},"wave":{"difficulty":"easy","floors":3},
    "needle":{"difficulty":"medium","floors":8},"deco":{"difficulty":"medium","floors":8},
    "hex":{"difficulty":"medium","floors":8},"park":{"difficulty":"medium","floors":8},
    "sail":{"difficulty":"hard","floors":14},"twin":{"difficulty":"hard","floors":14},
    "gem":{"difficulty":"hard","floors":14},"arena":{"difficulty":"hard","floors":14}}',
  -- Coins for upgrades 1, 2, 3 of each building. 1,500 in total. To be reviewed before production.
  upgrade_costs jsonb not null default '{"easy":[10,20,30],"medium":[20,35,50],"hard":[30,50,70],"goal":[50,100,150]}',
  constraint city_v2_config_valid check (focusly_city2_internal.valid_config(buildings, upgrade_costs, hero_gates))
);
insert into public.city_v2_config default values on conflict do nothing;

-- ---------- 2. Player tables ----------
-- A row here means "this account has used v2": the legacy engine never spends its coins again.
create table if not exists public.city_v2_player (
  user_id uuid primary key references auth.users(id) on delete cascade,
  selected_building text check (selected_building in ('hero','lib','arch','wave','needle','deco','hex','park','sail','twin','gem','arena')),
  intro_seen_at timestamptz,
  legacy_notice_seen_at timestamptz,
  used_v2_at timestamptz not null default clock_timestamp()
);
-- The building is fixed when the session starts. outcome says what the finished session built, or why it did not.
create table if not exists public.city_v2_session_targets (
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.focus_sessions(id) on delete cascade,
  building_key text check (building_key in ('hero','lib','arch','wave','needle','deco','hex','park','sail','twin','gem','arena')),
  outcome text check (outcome in ('floor','too_short','daily_cap','no_building','building_complete','building_locked','started_before_v2','error')),
  primary key (user_id, session_id)
);
-- One row per floor. The primary key is what makes "one session = at most one floor" impossible to break.
create table if not exists public.city_v2_floors (
  user_id uuid not null,
  session_id uuid not null,
  building_key text not null check (building_key in ('hero','lib','arch','wave','needle','deco','hex','park','sail','twin','gem','arena')),
  floor_no integer not null check (floor_no between 1 and 200),
  reward_event_id uuid not null unique references public.progression_reward_events(id) on delete cascade,
  local_day date not null,
  time_zone text not null,
  session_ended_at timestamptz not null,
  created_at timestamptz not null default clock_timestamp(),
  primary key (user_id, session_id),
  foreign key (user_id, session_id) references public.city_v2_session_targets(user_id, session_id) on delete cascade,
  unique (user_id, building_key, floor_no)
);
create table if not exists public.city_v2_upgrades (
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  building_key text not null check (building_key in ('hero','lib','arch','wave','needle','deco','hex','park','sail','twin','gem','arena')),
  tier integer not null check (tier between 1 and 3),
  coins integer not null check (coins > 0),
  created_at timestamptz not null default clock_timestamp(),
  refunded_at timestamptz,
  primary key (user_id, request_id)
);
create unique index if not exists city_v2_upgrades_one_per_tier on public.city_v2_upgrades(user_id, building_key, tier) where refunded_at is null;
create index if not exists city_v2_targets_session on public.city_v2_session_targets(session_id);
create index if not exists city_v2_floors_recent on public.city_v2_floors(user_id, session_ended_at desc);

-- ---------- 3. Access: owners read their own rows; nobody writes directly; config is server only ----------
do $$
declare t text;
begin
  execute 'alter table public.city_v2_config enable row level security';
  execute 'revoke all on public.city_v2_config from public, anon, authenticated';
  foreach t in array array['city_v2_player','city_v2_session_targets','city_v2_floors','city_v2_upgrades'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists read_own on public.%I', t);
    execute format('create policy read_own on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('drop trigger if exists require_age_consent on public.%I', t);
    execute format('create trigger require_age_consent before insert or update or delete on public.%I for each row execute function private.require_age_consent()', t);
  end loop;
end;
$$;

-- ---------- 4. Private rules ----------
create or replace function focusly_city2_internal.engine_on() returns boolean
language sql stable set search_path = '' as $$
  select coalesce((select engine = 'v2' from public.city_v2_config), false);
$$;

create or replace function focusly_city2_internal.floor_count(p_user uuid, p_key text) returns integer
language sql stable set search_path = '' as $$
  select count(*)::integer from public.city_v2_floors where user_id = p_user and building_key = p_key;
$$;

create or replace function focusly_city2_internal.completed_count(p_user uuid) returns integer
language sql stable set search_path = '' as $$
  select count(*)::integer from public.city_v2_config c cross join jsonb_each(c.buildings) b
  where b.key <> 'hero' and focusly_city2_internal.floor_count(p_user, b.key) >= (b.value->>'floors')::integer;
$$;

create or replace function focusly_city2_internal.hero_open(p_user uuid) returns integer
language sql stable set search_path = '' as $$
  select least((c.buildings->'hero'->>'floors')::integer, c.hero_floors_per_gate *
    (select count(*)::integer from unnest(c.hero_gates) g where g <= focusly_city2_internal.completed_count(p_user)))
  from public.city_v2_config c;
$$;

-- 'open' = the next session can add a floor here; otherwise why not. Null = unknown building.
create or replace function focusly_city2_internal.building_state(p_user uuid, p_key text) returns text
language sql stable set search_path = '' as $$
  select case when focusly_city2_internal.floor_count(p_user, p_key) >= (c.buildings->p_key->>'floors')::integer then 'building_complete'
    when p_key = 'hero' and focusly_city2_internal.floor_count(p_user, p_key) >= focusly_city2_internal.hero_open(p_user) then 'building_locked'
    else 'open' end
  from public.city_v2_config c where c.buildings ? p_key;
$$;

-- The student's calendar day for a session, from server time and the saved time zone. The zone of the last floor stays in
-- force until that day ends, and days never go backwards, so changing the zone cannot reopen a full day.
create or replace function focusly_city2_internal.floor_day(p_user uuid, p_at timestamptz, out local_day date, out time_zone text)
language plpgsql stable set search_path = '' as $$
declare previous record;
begin
  select f.local_day, f.time_zone into previous from public.city_v2_floors f
    where f.user_id = p_user and f.session_ended_at <= p_at order by f.session_ended_at desc limit 1;
  if previous.time_zone is not null and (p_at at time zone previous.time_zone)::date <= previous.local_day then
    local_day := previous.local_day; time_zone := previous.time_zone; return;
  end if;
  time_zone := coalesce((select s.time_zone from public.user_settings s where s.user_id = p_user), 'UTC');
  local_day := greatest((p_at at time zone time_zone)::date, coalesce(previous.local_day, '-infinity'::date));
end;
$$;

-- ---------- 5. Trigger work. Only ever called inside the guarded triggers of section 6 ----------
create or replace function focusly_city2_internal.record_start(p_user uuid, p_session uuid) returns void
language plpgsql set search_path = '' as $$
declare chosen text;
begin
  insert into public.city_v2_player(user_id) values (p_user) on conflict do nothing;
  select selected_building into chosen from public.city_v2_player where user_id = p_user for update;
  if chosen is not null and focusly_city2_internal.building_state(p_user, chosen) is distinct from 'open' then chosen := null; end if;
  insert into public.city_v2_session_targets(user_id, session_id, building_key) values (p_user, p_session, chosen);
end;
$$;

create or replace function focusly_city2_internal.record_reward(p_user uuid, p_session uuid, p_event uuid) returns void
language plpgsql set search_path = '' as $$
declare
  rules public.city_v2_config; target public.city_v2_session_targets; studied public.focus_sessions;
  state text; result text; day_row record;
begin
  -- First, so this account is protected from legacy spending. It is also the lock for two tabs finishing together.
  insert into public.city_v2_player(user_id) values (p_user) on conflict do nothing;
  perform 1 from public.city_v2_player where user_id = p_user for update;
  select * into strict rules from public.city_v2_config;
  select * into strict studied from public.focus_sessions where id = p_session and user_id = p_user
    and completed and timer_state = 'completed' and ended_at is not null;
  select * into target from public.city_v2_session_targets where user_id = p_user and session_id = p_session for update;
  if not found then
    insert into public.city_v2_session_targets(user_id, session_id, outcome) values (p_user, p_session, 'started_before_v2');
    return;
  end if;
  if target.outcome is not null then return; end if;
  if target.building_key is not null then state := focusly_city2_internal.building_state(p_user, target.building_key); end if;
  select * into day_row from focusly_city2_internal.floor_day(p_user, studied.ended_at);
  -- duration_seconds is written by focus_transition from the server clock, without paused time.
  result := case
    when studied.duration_seconds < rules.min_floor_seconds then 'too_short'
    when target.building_key is null then 'no_building'
    when state <> 'open' then state
    when (select count(*) from public.city_v2_floors f where f.user_id = p_user and f.local_day = day_row.local_day)
      >= rules.daily_floor_cap then 'daily_cap'
    else 'floor' end;
  if result = 'floor' then
    insert into public.city_v2_floors(user_id, session_id, building_key, floor_no, reward_event_id, local_day, time_zone, session_ended_at)
      values (p_user, p_session, target.building_key, focusly_city2_internal.floor_count(p_user, target.building_key) + 1,
        p_event, day_row.local_day, day_row.time_zone, studied.ended_at);
    -- Finished or gated now: ask for a new choice before the next session.
    if focusly_city2_internal.building_state(p_user, target.building_key) <> 'open' then
      update public.city_v2_player set selected_building = null where user_id = p_user and selected_building = target.building_key;
    end if;
  end if;
  update public.city_v2_session_targets set outcome = result where user_id = p_user and session_id = p_session;
end;
$$;

-- ---------- 6. Triggers. City work runs in its own subtransaction: any error undoes only the city part, is written to the
-- Postgres log as a WARNING, and the session, XP and coins are saved. lock_timeout keeps a stuck lock from holding them up. ----------
create or replace function focusly_city2_internal.on_session_start() returns trigger
language plpgsql security definer set search_path = '' set lock_timeout = '2s' as $$
begin
  begin
    if focusly_city2_internal.engine_on() then
      perform focusly_city2_internal.record_start(new.user_id, new.id);
    end if;
  exception when others then
    raise warning 'city_v2 session start failed: % % (session %)', sqlstate, sqlerrm, new.id;
  end;
  return null;
end;
$$;

create or replace function focusly_city2_internal.on_focus_reward() returns trigger
language plpgsql security definer set search_path = '' set lock_timeout = '2s' as $$
begin
  begin
    if focusly_city2_internal.engine_on() then
      perform focusly_city2_internal.record_reward(new.user_id, new.source_id::uuid, new.id);
    end if;
  exception when others then
    raise warning 'city_v2 floor failed: % % (session %)', sqlstate, sqlerrm, new.source_id;
    begin
      insert into public.city_v2_session_targets as t (user_id, session_id, outcome) values (new.user_id, new.source_id::uuid, 'error')
        on conflict (user_id, session_id) do update set outcome = 'error' where t.outcome is null;
    exception when others then null; -- The warning above is already logged.
    end;
  end;
  return null;
end;
$$;

drop trigger if exists city_v2_session_start on public.focus_sessions;
create trigger city_v2_session_start after insert on public.focus_sessions
  for each row when (new.timer_state = 'running') execute function focusly_city2_internal.on_session_start();
drop trigger if exists city_v2_focus_reward on public.progression_reward_events;
create trigger city_v2_focus_reward after insert on public.progression_reward_events
  for each row when (new.event_type = 'focus_completed') execute function focusly_city2_internal.on_focus_reward();

-- ---------- 7. Student actions ----------
create or replace function focusly_city2_internal.require_player() returns uuid
language plpgsql set search_path = '' as $$
declare owner_id uuid := auth.uid();
begin
  if owner_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not focusly_city2_internal.engine_on() then raise exception 'City unavailable' using errcode = '55000'; end if;
  insert into public.city_v2_player(user_id) values (owner_id) on conflict do nothing;
  return owner_id;
end;
$$;

-- Null = start without building.
create or replace function focusly_city2_internal.select_building(p_key text) returns void
language plpgsql security definer set search_path = '' as $$
declare owner_id uuid := focusly_city2_internal.require_player(); state text;
begin
  perform 1 from public.city_v2_player where user_id = owner_id for update;
  if p_key is not null then
    state := focusly_city2_internal.building_state(owner_id, p_key);
    if state is null then raise exception 'Invalid building' using errcode = '22023'; end if;
    if state <> 'open' then raise exception '%', state using errcode = '55000'; end if;
  end if;
  update public.city_v2_player set selected_building = p_key where user_id = owner_id;
end;
$$;

-- p_tier is the upgrade the student saw: a second click with a new request id cannot buy the next one by accident.
create or replace function focusly_city2_internal.buy_upgrade(p_key text, p_tier integer, p_request_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid(); previous public.city_v2_upgrades;
  price integer; balance bigint; owned integer;
begin
  if p_request_id is null then raise exception 'Request id required' using errcode = '22023'; end if;
  -- Same first lock as every reward: a purchase and a reward wait for each other and never deadlock.
  select coins into balance from public.progression_profiles where user_id = owner_id for update;
  perform focusly_city2_internal.require_player();
  select * into previous from public.city_v2_upgrades where user_id = owner_id and request_id = p_request_id;
  if found then
    if previous.building_key is distinct from p_key or previous.tier is distinct from p_tier then
      raise exception 'Request id already used' using errcode = '22023'; end if;
    return jsonb_build_object('key', p_key, 'tier', p_tier, 'cost', previous.coins, 'coins', balance, 'replayed', true);
  end if;
  if focusly_city2_internal.building_state(owner_id, p_key) is null then raise exception 'Invalid building' using errcode = '22023'; end if;
  if focusly_city2_internal.building_state(owner_id, p_key) <> 'building_complete' then
    raise exception 'building_not_complete' using errcode = '55000'; end if;
  select count(*) into owned from public.city_v2_upgrades where user_id = owner_id and building_key = p_key and refunded_at is null;
  if p_tier is distinct from owned + 1 or p_tier > 3 then raise exception 'upgrade_not_next' using errcode = '55000'; end if;
  select (c.upgrade_costs->(c.buildings->p_key->>'difficulty')->>(p_tier - 1))::integer into strict price from public.city_v2_config c;
  if coalesce(balance, 0) < price then raise exception 'not_enough_coins' using errcode = '55000'; end if;
  update public.progression_profiles set coins = coins - price, updated_at = clock_timestamp() where user_id = owner_id returning coins into balance;
  insert into public.city_v2_upgrades(user_id, request_id, building_key, tier, coins) values (owner_id, p_request_id, p_key, p_tier, price);
  return jsonb_build_object('key', p_key, 'tier', p_tier, 'cost', price, 'coins', balance, 'replayed', false);
end;
$$;

create or replace function focusly_city2_internal.mark_seen(p_what text) returns void
language plpgsql security definer set search_path = '' as $$
declare owner_id uuid := focusly_city2_internal.require_player();
begin
  if p_what is null or p_what not in ('intro', 'legacy_notice') then raise exception 'Invalid notice' using errcode = '22023'; end if;
  update public.city_v2_player set
    intro_seen_at = case when p_what = 'intro' then coalesce(intro_seen_at, clock_timestamp()) else intro_seen_at end,
    legacy_notice_seen_at = case when p_what = 'legacy_notice' then coalesce(legacy_notice_seen_at, clock_timestamp()) else legacy_notice_seen_at end
  where user_id = owner_id;
end;
$$;

-- Pure read. In legacy mode it says only that.
create or replace function focusly_city2_internal.read_city() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare owner_id uuid := auth.uid(); rules public.city_v2_config; player public.city_v2_player; today record;
begin
  if owner_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not focusly_city2_internal.engine_on() then return jsonb_build_object('engine', 'legacy'); end if;
  select * into strict rules from public.city_v2_config;
  select * into player from public.city_v2_player where user_id = owner_id;
  select * into today from focusly_city2_internal.floor_day(owner_id, statement_timestamp());
  return jsonb_build_object(
    'engine', 'v2',
    'buildings', (select jsonb_object_agg(b.key, jsonb_build_object(
        'difficulty', b.value->>'difficulty', 'need', (b.value->>'floors')::integer,
        'floors', focusly_city2_internal.floor_count(owner_id, b.key),
        'upgrades', (select count(*) from public.city_v2_upgrades u where u.user_id = owner_id and u.building_key = b.key and u.refunded_at is null),
        'state', focusly_city2_internal.building_state(owner_id, b.key),
        'focusSeconds', (select coalesce(sum(s.duration_seconds), 0) from public.city_v2_floors f
          join public.focus_sessions s on s.id = f.session_id where f.user_id = owner_id and f.building_key = b.key)))
      from jsonb_each(rules.buildings) b),
    'completed', focusly_city2_internal.completed_count(owner_id),
    'heroOpen', focusly_city2_internal.hero_open(owner_id),
    'nextGate', (select min(g) from unnest(rules.hero_gates) g where g > focusly_city2_internal.completed_count(owner_id)),
    'selected', player.selected_building,
    'coins', coalesce((select coins from public.progression_profiles where user_id = owner_id), 0),
    'upgradeCosts', rules.upgrade_costs,
    'minFloorSeconds', rules.min_floor_seconds,
    'today', jsonb_build_object('day', today.local_day, 'cap', rules.daily_floor_cap,
      'floors', (select count(*) from public.city_v2_floors f where f.user_id = owner_id and f.local_day = today.local_day)),
    'introSeen', player.intro_seen_at is not null,
    -- Every legacy reward left a city_auto_events row, so this finds existing users even if they never built anything.
    'showLegacyNotice', player.legacy_notice_seen_at is null
      and exists (select 1 from public.city_auto_events e where e.user_id = owner_id),
    'active', (select jsonb_build_object('sessionId', s.id, 'key', t.building_key, 'tracked', t.session_id is not null)
      from public.focus_sessions s left join public.city_v2_session_targets t on t.session_id = s.id and t.user_id = s.user_id
      where s.user_id = owner_id and s.timer_state in ('running', 'paused')),
    -- A finished session whose reward request never arrived (for example, the connection dropped): the app can claim it again.
    'pendingReward', (select s.id from public.focus_sessions s join public.city_v2_session_targets t on t.session_id = s.id and t.user_id = s.user_id
      where s.user_id = owner_id and s.completed and s.timer_state = 'completed' and t.outcome is null
        and not exists (select 1 from public.progression_reward_events e where e.user_id = owner_id
          and e.event_type = 'focus_completed' and e.source_id = s.id::text) order by s.ended_at limit 1),
    'lastSession', (select jsonb_build_object('sessionId', t.session_id, 'key', t.building_key, 'outcome', t.outcome)
      from public.city_v2_session_targets t join public.focus_sessions s on s.id = t.session_id
      where t.user_id = owner_id and t.outcome is not null order by s.ended_at desc limit 1),
    'recent', (select coalesce(jsonb_agg(jsonb_build_object('sessionId', r.session_id, 'key', r.building_key, 'floor', r.floor_no, 'at', r.session_ended_at)
        order by r.session_ended_at desc), '[]'::jsonb)
      from (select * from public.city_v2_floors f where f.user_id = owner_id order by f.session_ended_at desc limit 5) r));
end;
$$;

create or replace function public.select_city_v2_building(p_key text default null) returns void
language sql security invoker set search_path = '' as $$ select focusly_city2_internal.select_building(p_key); $$;
create or replace function public.upgrade_city_v2_building(p_key text, p_tier integer, p_request_id uuid) returns jsonb
language sql security invoker set search_path = '' as $$ select focusly_city2_internal.buy_upgrade(p_key, p_tier, p_request_id); $$;
create or replace function public.mark_city_v2_seen(p_what text) returns void
language sql security invoker set search_path = '' as $$ select focusly_city2_internal.mark_seen(p_what); $$;
create or replace function public.get_city_v2() returns jsonb
language sql stable security invoker set search_path = '' as $$ select focusly_city2_internal.read_city(); $$;

-- ---------- 8. Legacy automatic spending: skipped in v2, and for every account that has used v2 ----------
create or replace function focusly_city2_internal.skip_legacy_spending(p_user uuid) returns boolean
language plpgsql set search_path = '' as $$
begin
  if focusly_city2_internal.engine_on() then
    insert into public.city_v2_player(user_id) values (p_user) on conflict do nothing;
    return true;
  end if;
  return exists (select 1 from public.city_v2_player where user_id = p_user);
end;
$$;

-- The text of 20260927143741_focusly2_challenges_engine.sql plus one guarded check, marked below.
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
  -- City v2 check: start. If the check itself fails, keep the coins: never spend by mistake, never lose the reward.
  begin
    if focusly_city2_internal.skip_legacy_spending(owner_id) then return construction; end if;
  exception when others then
    raise warning 'city_v2 legacy spending check failed: % %', sqlstate, sqlerrm;
    return construction;
  end;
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

-- ---------- 9. Who may run what ----------
revoke all on all functions in schema focusly_city2_internal from public, anon, authenticated;
grant execute on function focusly_city2_internal.select_building(text), focusly_city2_internal.buy_upgrade(text, integer, uuid),
  focusly_city2_internal.mark_seen(text), focusly_city2_internal.read_city() to authenticated;
revoke all on function public.select_city_v2_building(text), public.upgrade_city_v2_building(text, integer, uuid),
  public.mark_city_v2_seen(text), public.get_city_v2() from public, anon;
grant execute on function public.select_city_v2_building(text), public.upgrade_city_v2_building(text, integer, uuid),
  public.mark_city_v2_seen(text), public.get_city_v2() to authenticated;
commit;
