// Living City 3D (C2) on the real migrations: floors, caps, upgrades, legacy switch, forced failures and rollback.
// Run by tests/database.mjs, after the age-consent migrations that this one builds on.
import { readFile } from "node:fs/promises";
import { BUILDINGS, HERO_GATES, HERO_FLOORS_PER_GATE, MINUTES_PER_FLOOR } from "../src/features/city3d/model.ts";

const sqlFile = async (path) => (await readFile(new URL("../supabase/" + path, import.meta.url), "utf8"));

export async function testCityV2({ db, equal, rejects, asUser }) {
  const up = await sqlFile("migrations/20261222120000_city_v2_floors.sql");
  const down = await sqlFile("rollback/20261222120000_city_v2_floors_down.sql");
  const refund = await sqlFile("rollback/20261222120000_city_v2_refund_upgrades.sql");
  const one = async (sql, p) => (await db.query(sql, p)).rows[0];
  const asService = async () => { await db.exec("reset role"); await db.query("select set_config('request.jwt.claim.sub','',false)"); };
  let n = 0;
  const uuid = () => `c2000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
  const newUser = async (zone = null) => {
    await asService();
    const id = uuid();
    await db.query("insert into auth.users(id, raw_user_meta_data) values ($1, '{\"age_consent\":true}')", [id]);
    await db.query("update public.profiles set onboarding_completed=true where id=$1", [id]);
    if (zone) await db.query("update public.user_settings set time_zone=$2 where user_id=$1", [id, zone]);
    return id;
  };
  const engine = async (value) => { await asService(); await db.query("update public.city_v2_config set engine=$1", [value]); };
  const start = async (user, minutes = 0) => {
    await asUser(user); const id = uuid();
    const r = (await one("select public.focus_transition('start',$1,$2) v", [id, minutes])).v; return r.session.id;
  };
  // Server-owned rows are moved into the past, then the real RPC computes the duration itself.
  const finish = async (user, id, seconds = 1500, end = null) => {
    await asService();
    await db.query("update public.focus_sessions set started_at=clock_timestamp()-make_interval(secs=>$2), running_since=clock_timestamp()-make_interval(secs=>$2) where id=$1", [id, seconds]);
    await asUser(user);
    const s = (await one("select public.focus_transition('finish',$1) v", [id])).v.session;
    if (end) { await asService(); await db.query("update public.focus_sessions set started_at=$2::timestamptz-make_interval(secs=>$3), ended_at=$2::timestamptz where id=$1", [id, end, seconds]); await asUser(user); }
    return s;
  };
  const claim = async (user, id) => { await asUser(user); return (await one("select public.claim_focus_progression_reward($1) v", [id])).v; };
  const session = async (user, seconds = 1500, end = null) => { const id = await start(user); await finish(user, id, seconds, end); return { id, reward: await claim(user, id) }; };
  const task = async (user) => {
    await asUser(user); const id = uuid();
    await db.query("insert into public.tasks(id,user_id,title,task_date,status,completed_at) values ($1,$2,'T',current_date,'completed',clock_timestamp())", [id, user]);
    return (await one("select public.claim_task_progression_reward($1) v", [id])).v;
  };
  const city = async (user) => { await asUser(user); return (await one("select public.get_city_v2() v")).v; };
  const pick = async (user, key) => { await asUser(user); await db.query("select public.select_city_v2_building($1)", [key]); };
  const outcome = async (id) => { await asService(); return (await one("select outcome from public.city_v2_session_targets where session_id=$1", [id]))?.outcome ?? null; };
  const count = async (table, user) => { await asService(); return (await one(`select count(*)::int c from public.${table} where user_id=$1`, [user])).c; };
  const balance = async (user) => { await asService(); return Number((await one("select coins from public.progression_profiles where user_id=$1", [user]))?.coins ?? 0); };
  // Everything the reward tables hold for one user, without ids and times: used to prove rewards never change.
  const rewards = async (user) => {
    await asService();
    return {
      profile: await one("select total_xp::int xp, coins::int coins, construction_points::int cp from public.progression_profiles where user_id=$1", [user]),
      events: (await db.query("select event_type, xp, coins, construction_points from public.progression_reward_events where user_id=$1 order by event_type, xp, coins", [user])).rows,
    };
  };
  // Puts finished floors in place quickly, through the same tables (service only).
  const fill = async (user, key, floors) => {
    await asService();
    await db.query("insert into public.city_v2_player(user_id) values ($1) on conflict do nothing", [user]);
    const have = (await one("select count(*)::int c from public.city_v2_floors where user_id=$1 and building_key=$2", [user, key])).c;
    for (let i = have + 1; i <= floors; i++) {
      const s = uuid();
      await db.query("insert into public.focus_sessions(id,user_id,started_at,ended_at,completed,duration_seconds,timer_state) values ($1,$2,'2026-01-01','2026-01-01 00:25',true,1500,null)", [s, user]);
      const e = (await one("insert into public.progression_reward_events(user_id,event_type,source_id,xp,coins,construction_points) values ($1,'achievement_unlocked',$2,1,0,0) returning id", [user, s])).id;
      await db.query("insert into public.city_v2_session_targets values ($1,$2,$3,'floor')", [user, s, key]);
      await db.query("insert into public.city_v2_floors(user_id,session_id,building_key,floor_no,reward_event_id,local_day,time_zone,session_ended_at) values ($1,$2,$3,$4,$5,'2026-01-01','UTC','2026-01-01 00:25')", [user, s, key, i, e]);
    }
  };

  // ---------- Baseline before the migration: exact legacy behaviour to compare with ----------
  const scenario = async () => {
    const user = await newUser();
    const replies = [];
    for (const seconds of [1500, 3000, 600]) replies.push((await session(user, seconds)).reward);
    replies.push(await task(user), await task(user));
    await asService();
    const buildings = (await db.query("select building_key, level from public.user_city_buildings where user_id=$1 order by 1", [user])).rows;
    const spent = (await db.query("select building_key, target_level, coins, construction_points from public.city_transactions where user_id=$1 order by 1,2", [user])).rows;
    const autoEvents = await count("city_auto_events", user);
    return { user, state: { ...(await rewards(user)), buildings, spent, autoEvents, awarded: replies.map(r => [r.awarded, r.reward]) } };
  };
  const before = await scenario();
  equal(before.state.spent.length > 0, true, "baseline: the legacy engine does spend automatically");
  await asService();
  const tablesBefore = async () => { await asService(); const out = {}; for (const t of ["focus_sessions", "progression_profiles", "progression_reward_events", "user_city_buildings", "city_transactions", "city_auto_events"]) out[t] = (await one(`select md5(coalesce(string_agg(r::text, '|' order by r::text), '')) h from public.${t} r`)).h; return out; };
  const data = await tablesBefore();
  const legacySession = await start(before.user); // Running while the migration is applied.
  const dataWithSession = await tablesBefore();
  await asService();
  await db.exec(up);
  equal(await tablesBefore(), dataWithSession, "migration changes no existing row");
  equal(Object.keys(data).length, 6, "six existing tables compared");

  // ---------- Config ----------
  const config = await one("select * from public.city_v2_config");
  equal([config.engine, config.min_floor_seconds, config.daily_floor_cap], ["legacy", MINUTES_PER_FLOOR * 60, 8], "ships switched off, 25 minutes, 8 a day");
  equal([config.hero_gates, config.hero_floors_per_gate], [[...HERO_GATES], HERO_FLOORS_PER_GATE], "tower gates equal the app rules");
  equal(Object.fromEntries(Object.entries(config.buildings).sort()), Object.fromEntries(BUILDINGS.map(b => [b.id, { floors: b.need, difficulty: b.difficulty }]).sort()), "12 buildings equal the app rules");
  equal(BUILDINGS.reduce((sum, b) => sum + config.upgrade_costs[b.difficulty].reduce((a, c) => a + c, 0), 0), 1500, "all upgrades cost 1,500 coins");
  for (const bad of ['{"easy":[10,20,30]}', '{"easy":[10,20],"medium":[20,35,50],"hard":[30,50,70],"goal":[50,100,150]}', '{"easy":[0,20,30],"medium":[20,35,50],"hard":[30,50,70],"goal":[50,100,150]}', '{"easy":"x","medium":[20,35,50],"hard":[30,50,70],"goal":[50,100,150]}', '{"easy":[30,20,10],"medium":[20,35,50],"hard":[30,50,70],"goal":[50,100,150]}', '[]'])
    await rejects(`update public.city_v2_config set upgrade_costs='${bad}'`, "23514", "bad prices are refused: " + bad);
  await rejects("update public.city_v2_config set buildings=buildings-'gem'", "23514", "a missing building is refused");
  await rejects("update public.city_v2_config set hero_gates='{4,2}'", "23514", "unordered gates are refused");
  await rejects("insert into public.city_v2_config(only_row) values (false)", "23514", "only one config row");

  // ---------- engine = legacy: the new triggers do nothing ----------
  const legacy = await scenario();
  equal(legacy.state, before.state, "legacy: rewards, spending and buildings are exactly as before the migration");
  equal([await count("city_v2_player", legacy.user), await count("city_v2_session_targets", legacy.user), await count("city_v2_floors", legacy.user)], [0, 0, 0], "legacy: the triggers write nothing");
  equal(await city(legacy.user), { engine: "legacy" }, "legacy: the read says only that");
  await rejects("select public.select_city_v2_building('lib')", "55000", "legacy: no choosing");
  await rejects("select public.upgrade_city_v2_building('lib',1,gen_random_uuid())", "55000", "legacy: no buying");
  await rejects("select public.mark_city_v2_seen('intro')", "55000", "legacy: no notices");
  equal(await count("city_v2_player", legacy.user), 0, "legacy: refused calls leave no trace");

  // ---------- Switch to v2 while a session runs ----------
  await engine("v2");
  await finish(before.user, legacySession);
  const coinsBefore = await balance(before.user);
  const crossed = await claim(before.user, legacySession);
  equal([crossed.awarded, crossed.reward.coins, crossed.cityConstruction], [true, 5, []], "a session started in legacy still pays, and nothing is spent");
  equal([await outcome(legacySession), await count("city_v2_floors", before.user)], ["started_before_v2", 0], "and adds no floor");
  equal((await balance(before.user)) - coinsBefore >= 5, true, "its coins stay in the balance");
  equal((await city(before.user)).showLegacyNotice, true, "existing user gets the notice");
  await db.query("select public.mark_city_v2_seen('legacy_notice')");
  equal((await city(before.user)).showLegacyNotice, false, "once");

  // ---------- v2: one floor per session, coins never auto-spent ----------
  const user = await newUser("Africa/Cairo");
  equal((await city(user)).showLegacyNotice, false, "a new user gets no notice");
  equal(await count("city_v2_player", user), 0, "reading writes nothing");
  await pick(user, "lib");
  const s1 = await start(user);
  equal((await city(user)).active, { sessionId: s1, key: "lib", tracked: true }, "the building is fixed at the start");
  equal(await start(user), s1, "a second tab gets the same running session");
  await pick(user, "arch");
  await finish(user, s1);
  equal((await city(user)).pendingReward, s1, "a finished, unclaimed session is reported");
  const r1 = await claim(user, s1);
  equal([r1.reward, r1.cityConstruction], [{ xp: 25, coins: 5, constructionPoints: 5 }, []], "same reward as always, nothing spent");
  let view = await city(user);
  equal([view.buildings.lib.floors, view.buildings.arch.floors, view.pendingReward], [1, 0, null], "changing the choice mid-session does not move the floor");
  equal(view.lastSession, { sessionId: s1, key: "lib", outcome: "floor" }, "the outcome is reported");
  equal([view.today.floors, view.buildings.lib.focusSeconds, view.recent.length], [1, 1500, 1], "today, focus time and history are real");
  const twice = [await claim(user, s1), await claim(user, s1)];
  equal(twice.map(r => r.awarded), [false, false], "replay, refresh or second tab pays nothing more");
  equal((await city(user)).buildings.lib.floors, 1, "and adds no second floor");
  await rejects(`insert into public.city_v2_floors(user_id,session_id,building_key,floor_no,reward_event_id,local_day,time_zone,session_ended_at) values ('${user}','${s1}','lib',2,gen_random_uuid(),current_date,'UTC',now())`, "42501", "a student cannot write floors");
  await asService();
  await rejects(`insert into public.city_v2_floors select user_id,session_id,building_key,2,gen_random_uuid(),local_day,time_zone,session_ended_at from public.city_v2_floors where session_id='${s1}'`, "23505", "the table itself refuses a second floor for one session");

  // Same steps, legacy and v2: the rewards tables must be identical; only the spending differs.
  const v2run = await scenario();
  equal(v2run.state.events, before.state.events, "every XP and coin reward is identical in v2 (focus, task, challenge, achievement)");
  equal([v2run.state.spent, v2run.state.buildings, v2run.state.autoEvents], [[], [], 0], "v2: no automatic spending from any reward type");
  equal(v2run.state.profile.coins, before.state.events.reduce((sum, e) => sum + e.coins, 0), "v2: the balance is exactly everything earned");
  equal(new Set(before.state.events.map(e => e.event_type)).has("challenge_completed"), true, "the comparison includes automatic challenge coins");

  // ---------- 25 minutes from the server clock ----------
  const t = await newUser();
  await pick(t, "lib");
  equal(await outcome((await session(t, 1499)).id), "too_short", "24:59 adds no floor");
  equal(await outcome((await session(t, 1500)).id), "floor", "25:00 adds one");
  const paused = await start(t);
  await asService(); await db.query("update public.focus_sessions set started_at=now()-interval '3 hours', running_since=now()-interval '20 minutes' where id=$1", [paused]);
  await asUser(t); await db.query("select public.focus_transition('pause',$1)", [paused]);
  const p2 = (await one("select public.focus_transition('finish',$1) v", [paused])).v.session;
  equal([p2.duration_seconds >= 1200 && p2.duration_seconds < 1260, p2.completed], [true, true], "three hours with 20 studied minutes is 20 minutes");
  await claim(t, paused); equal(await outcome(paused), "too_short", "paused time does not build");
  const closed = await start(t, 25);
  await asService(); await db.query("update public.focus_sessions set started_at=now()-interval '9 hours', running_since=now()-interval '9 hours' where id=$1", [closed]);
  await asUser(t); const back = (await one("select public.focus_transition('recover',$1) v", [closed])).v.session;
  equal([back.duration_seconds, back.timer_state], [1500, 'completed'], "closed tab: the countdown ends at 25 minutes, not at the return");
  await claim(t, closed); equal((await city(t)).buildings.lib.floors, 2, "and builds one floor");
  const dropped = await start(t); await asUser(t); await db.query("select public.focus_transition('discard',$1)", [dropped]);
  await rejects(`select public.claim_focus_progression_reward('${dropped}')`, "P0002", "a discarded session has no reward and no floor");
  await pick(t, null); equal(await outcome((await session(t)).id), "no_building", "start without building: rewards, no floor");

  // ---------- Complete, locked, gates ----------
  await pick(t, "lib"); const third = await session(t);
  equal([await outcome(third.id), (await city(t)).buildings.lib.state, (await city(t)).selected], ["floor", "building_complete", null], "a finished building clears the choice");
  await rejects("select public.select_city_v2_building('lib')", "55000", "a complete building cannot be chosen");
  await rejects("select public.select_city_v2_building('hero')", "55000", "a locked tower cannot be chosen");
  await rejects("select public.select_city_v2_building('focus_tower')", "22023", "unknown building");
  await asService(); await db.query("update public.city_v2_player set selected_building='hero' where user_id=$1", [t]);
  equal(await outcome((await session(t)).id), "no_building", "a stale choice of a locked tower starts without building");
  const g = await newUser();
  const others = BUILDINGS.filter(b => b.id !== "hero");
  const opened = [];
  for (let i = 0; i < others.length; i++) { await fill(g, others[i].id, others[i].need); opened.push((await city(g)).heroOpen); }
  equal(opened, [0, 12, 12, 24, 24, 36, 36, 48, 48, 48, 60], "12 tower floors open at 2, 4, 6, 8 and 11 buildings");
  await fill(g, "hero", 59); await pick(g, "hero"); await session(g);
  view = await city(g);
  equal([view.buildings.hero.floors, view.buildings.hero.state, Object.values(view.buildings).reduce((a, b) => a + b.floors, 0), view.nextGate], [60, "building_complete", 157, null], "the whole city is 157 floors");
  const h = await newUser();
  await fill(h, "lib", 3); await fill(h, "arch", 3); await fill(h, "hero", 11); await pick(h, "hero"); await session(h);
  view = await city(h);
  equal([view.buildings.hero.floors, view.buildings.hero.state, view.selected, view.nextGate], [12, "building_locked", null, 4], "the tower stops at its gate");

  // ---------- 8 a day, in the student's time zone ----------
  const d = await newUser("Africa/Cairo"); await pick(d, "gem");
  for (let i = 0; i < 8; i++) await session(d, 1500, `2026-12-10T${String(8 + i).padStart(2, "0")}:00:00Z`);
  const ninth = await session(d, 1500, "2026-12-10T21:30:00Z"); // 23:30 in Cairo
  equal([await outcome(ninth.id), ninth.reward.awarded, ninth.reward.reward], ["daily_cap", true, { xp: 25, coins: 5, constructionPoints: 5 }], "the ninth session pays, without a floor");
  await db.query("update public.user_settings set time_zone='Pacific/Honolulu' where user_id=$1", [d]);
  const zoneTrick = async (zone, at) => { await asService(); await db.query("update public.user_settings set time_zone=$2 where user_id=$1", [d, zone]); return outcome((await session(d, 1500, at)).id); };
  equal(await zoneTrick("Pacific/Kiritimati", "2026-12-10T21:40:00Z"), "daily_cap", "moving the time zone east does not open a new day early");
  equal(await zoneTrick("Pacific/Honolulu", "2026-12-10T22:30:00Z"), "daily_cap", "moving it west does not reopen an earlier day");
  equal(await zoneTrick("Africa/Cairo", "2026-12-10T22:40:00Z"), "floor", "00:40 in Cairo is a new day");
  equal(await count("city_v2_floors", d), 9, "8 floors, then 1 the next day");

  // ---------- Upgrades ----------
  const buy = async (u, key, tier, request) => { await asUser(u); return (await one("select public.upgrade_city_v2_building($1,$2,$3) v", [key, tier, request])).v; };
  const b = await newUser(); await fill(b, "lib", 3);
  await db.query("insert into public.progression_profiles(user_id,total_xp,coins) values ($1,0,65) on conflict (user_id) do update set coins=65,total_xp=0", [b]);
  const [q1, q2] = [uuid(), uuid()];
  await asUser(b);
  await rejects(`select public.upgrade_city_v2_building('lib',2,'${q1}')`, "55000", "upgrades go in order");
  await rejects(`select public.upgrade_city_v2_building('arch',1,'${q1}')`, "55000", "only on a complete building");
  await rejects(`select public.upgrade_city_v2_building('nope',1,'${q1}')`, "22023", "unknown building");
  equal(await balance(b), 65, "refused purchases cost nothing");
  equal(await buy(b, "lib", 1, q1), { key: "lib", tier: 1, cost: 10, coins: 55, replayed: false }, "first upgrade costs 10");
  equal(await buy(b, "lib", 1, q1), { key: "lib", tier: 1, cost: 10, coins: 55, replayed: true }, "the same request pays once");
  await rejects(`select public.upgrade_city_v2_building('lib',2,'${q1}')`, "22023", "a request id cannot buy something else");
  await rejects(`select public.upgrade_city_v2_building('lib',1,'${q2}')`, "55000", "a double click does not buy the next upgrade");
  await buy(b, "lib", 2, q2);
  equal([await balance(b), (await city(b)).buildings.lib.upgrades], [35, 2], "20 more");
  await asService(); await db.query("update public.city_v2_config set upgrade_costs=jsonb_set(upgrade_costs,'{easy}','[10,20,36]')");
  await asUser(b); await rejects(`select public.upgrade_city_v2_building('lib',3,'${uuid()}')`, "55000", "one coin short; the price comes from the config");
  await asService(); await db.query("update public.city_v2_config set upgrade_costs=jsonb_set(upgrade_costs,'{easy}','[10,20,30]')");
  await buy(b, "lib", 3, uuid());
  await rejects(`select public.upgrade_city_v2_building('lib',4,'${uuid()}')`, "55000", "three upgrades only");
  equal(await balance(b), 5, "65 - 60");
  await asService(); equal((await one("select total_xp::int xp from public.progression_profiles where user_id=$1", [b])).xp, 0, "XP is never spent");

  // ---------- Intro never touches progress ----------
  const untouched = JSON.stringify([await rewards(user), (await city(user)).buildings]);
  await asUser(user); await db.query("select public.mark_city_v2_seen('intro')");
  equal([JSON.stringify([await rewards(user), (await city(user)).buildings]) === untouched, (await city(user)).introSeen], [true, true], "watching the intro only records that it was seen");
  await asUser(user); await rejects("select public.mark_city_v2_seen('floors')", "22023", "nothing else can be marked");

  // ---------- Access ----------
  for (const table of ["city_v2_player", "city_v2_session_targets", "city_v2_floors", "city_v2_upgrades"]) {
    await asUser(user);
    equal((await one(`select count(*)::int c from public.${table} where user_id<>'${user}'`)).c, 0, table + ": only own rows are visible");
    await rejects(`delete from public.${table}`, "42501", table + ": no direct delete");
    await rejects(`update public.${table} set user_id=user_id`, "42501", table + ": no direct update");
    await asService();
    equal((await one("select count(*)::int c from pg_trigger where tgname='require_age_consent' and tgrelid=$1::regclass", ["public." + table])).c, 1, table + ": age confirmation is required");
  }
  await asUser(user);
  await rejects("select * from public.city_v2_config", "42501", "config is not readable");
  await rejects("update public.city_v2_config set engine='legacy'", "42501", "config is not writable");
  await rejects(`select focusly_city2_internal.record_reward('${user}','${s1}',gen_random_uuid())`, "42501", "internal functions cannot be called");
  await rejects(`select focusly_city2_internal.skip_legacy_spending('${user}')`, "42501", "nor the spending check");
  await asService(); await db.exec("set role anon");
  for (const call of ["get_city_v2()", "select_city_v2_building('lib')", "mark_city_v2_seen('intro')", "upgrade_city_v2_building('lib',1,gen_random_uuid())"]) await rejects("select public." + call, "42501", "signed-out: " + call);
  await asService();
  equal((await db.query("select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like '%city_v2%' and p.prosecdef")).rows, [], "public functions run as the caller");
  equal((await db.query("select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='focusly_city2_internal' and has_function_privilege('authenticated',p.oid,'execute') order by 1")).rows.map(r => r.proname), ["buy_upgrade", "mark_seen", "read_city", "select_building"], "exactly four functions are open to students");

  equal((await db.query("select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname like 'focusly%' or n.nspname='public' group by 1 having bool_or(p.prosrc ~ 'coins\\s*=\\s*[a-z_.]*coins\\s*-') order by 1")).rows.map(r => r.proname), ["buy_upgrade", "city_transaction"], "only two functions can take coins away");
  equal((await db.query("select proname from pg_proc where prosrc ~ 'city_transaction\\(' order by 1")).rows.map(r => r.proname), ["process_reward"], "and only the guarded legacy engine calls the old one");

  // ---------- Forced failures: the study session and its reward always survive ----------
  const control = await newUser(); await pick(control, "sail");
  const expected = (await session(control)).reward;
  const survives = async (label, breakSql, fixSql, { startFails, noErrorRow = false }) => {
    const u = await newUser(); await pick(u, "sail");
    const notices = [];
    const watch = async (sql, p) => { const r = await db.query(sql, p, { onNotice: m => notices.push(m) }); return r.rows[0]; };
    let id;
    if (!startFails) id = await start(u);
    await asService(); await db.exec(breakSql);
    try {
      if (startFails) { await asUser(u); id = uuid(); equal((await watch("select public.focus_transition('start',$1,0) v", [id])).v.session.timer_state, "running", label + ": the session starts"); }
      equal((await finish(u, id)).completed, true, label + ": the session completes");
      await asUser(u); const reward = (await watch("select public.claim_focus_progression_reward($1) v", [id])).v;
      equal([reward.awarded, reward.reward, reward.balances, reward.cityConstruction], [true, expected.reward, expected.balances, []], label + ": exact XP and coins are saved");
      equal((await rewards(u)), await rewards(control), label + ": the reward tables equal a healthy session");
      equal(notices.some(m => (m.severity ?? "") === "WARNING" && /^city_v2 /.test(m.message ?? "")), true, label + ": the error is logged");
    } finally { await asService(); await db.exec(fixSql); }
    equal(await count("city_v2_floors", u), 0, label + ": no floor");
    if (!noErrorRow) equal(await outcome(id), startFails ? "started_before_v2" : "error", label + ": the session says why");
    equal((await claim(u, id)).awarded, false, label + ": and it cannot pay twice later");
    await pick(u, "sail"); await session(u);
    equal((await city(u)).buildings.sail.floors, 1, label + ": the next session builds normally");
  };
  const boom = (table) => [`create function public.city_boom() returns trigger language plpgsql as $$ begin raise exception 'forced failure'; end $$; create trigger city_boom before insert on public.${table} for each row execute function public.city_boom();`, "drop function public.city_boom() cascade;"];
  // The start trigger fails, then the healthy reward trigger finds no target.
  {
    const u = await newUser(); await pick(u, "sail"); await asService(); const [bad, good] = boom("city_v2_session_targets"); await db.exec(bad);
    await asUser(u); const id = uuid(); const notices = [];
    const started = (await db.query("select public.focus_transition('start',$1,0) v", [id], { onNotice: m => notices.push(m) })).rows[0].v;
    equal([started.session.timer_state, notices.some(m => /city_v2 session start failed: P0001 forced failure/.test(m.message))], ["running", true], "start trigger fails: the session runs and the error is logged");
    await asService(); await db.exec(good); await finish(u, id); const reward = await claim(u, id);
    equal([reward.reward, reward.balances, await count("city_v2_floors", u)], [expected.reward, expected.balances, 0], "start trigger failed: full reward, no floor");
  }
  await survives("start and reward triggers both fail", ...boom("city_v2_session_targets"), { startFails: true, noErrorRow: true });
  await survives("floor insert fails", ...boom("city_v2_floors"), { startFails: false });
  await survives("config row missing its engine column", "alter table public.city_v2_config rename column engine to engine_x;", "alter table public.city_v2_config rename column engine_x to engine;", { startFails: true, noErrorRow: true });
  await survives("floor table missing", "alter table public.city_v2_floors rename to city_v2_floors_x;", "alter table public.city_v2_floors_x rename to city_v2_floors;", { startFails: true, noErrorRow: true });
  await survives("internal rule function missing", "alter function focusly_city2_internal.floor_day(uuid,timestamptz) rename to floor_day_x;", "alter function focusly_city2_internal.floor_day_x(uuid,timestamptz) rename to floor_day;", { startFails: false });
  await survives("division by zero inside the floor rules", "alter function focusly_city2_internal.building_state(uuid,text) rename to building_state_x; create function focusly_city2_internal.building_state(p_user uuid,p_key text) returns text language sql as $$ select (1/0)::text $$;", "drop function focusly_city2_internal.building_state(uuid,text); alter function focusly_city2_internal.building_state_x(uuid,text) rename to building_state;", { startFails: false });
  equal((await db.query("select tgname from pg_trigger where tgname='city_boom'")).rows, [], "failure fixtures are gone");

  // ---------- Back to legacy: accounts that used v2 are never spent for ----------
  const saver = await newUser(); await pick(saver, "twin"); await session(saver); await session(saver);
  const taskOnly = await newUser(); await task(taskOnly); // Never opened the city, but earned coins while v2 was on.
  const mid = await start(saver); // Runs across the switch back.
  await engine("legacy");
  const saved = await balance(saver), savedTask = await balance(taskOnly);
  await finish(saver, mid); const after = await claim(saver, mid);
  equal([after.reward.coins, after.cityConstruction, await outcome(mid), await count("city_v2_floors", saver)], [5, [], null, 2], "a v2 session finished in legacy pays normally: no floor, no spending");
  await task(saver); await task(taskOnly); await session(taskOnly);
  equal([await count("city_transactions", saver), await count("city_transactions", taskOnly)], [0, 0], "no legacy spending for anyone who used v2");
  equal([(await balance(saver)) > saved, (await balance(taskOnly)) > savedTask], [true, true], "their coins only grow");
  const newcomer = await scenario();
  equal(newcomer.state, before.state, "users who never used v2 get the exact old behaviour");
  await engine("v2");
  equal((await city(saver)).buildings.twin.floors, 2, "switching on again shows the same floors");

  // ---------- Refund, full rollback, and running the migration again ----------
  await asService(); await db.exec(refund);
  equal([await balance(b), (await city(b)).buildings.lib.upgrades], [65, 0], "refund returns exactly what was paid");
  await asService(); await db.exec(refund); equal(await balance(b), 65, "running it twice pays once");
  await buy(b, "lib", 1, uuid()); equal((await city(b)).buildings.lib.upgrades, 1, "an upgrade can be bought again after a refund");
  const v2data = async () => { await asService(); const out = []; for (const x of ["city_v2_player", "city_v2_session_targets", "city_v2_floors", "city_v2_upgrades"]) out.push((await db.query(`select to_jsonb(r) j from public.${x} r order by to_jsonb(r)::text`)).rows.map(r => r.j)); return out; };
  const kept = await v2data(), coreRows = await tablesBefore();
  await asService(); await db.exec(down);
  equal(await v2data(), kept, "full rollback keeps every city v2 row");
  equal(await tablesBefore(), coreRows, "full rollback changes no session, reward or coin");
  await asService();
  equal((await db.query("select tgname from pg_trigger where tgname in ('city_v2_session_start','city_v2_focus_reward')")).rows, [], "both triggers are gone");
  equal((await db.query("select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='focusly_city2_internal' or p.proname like '%city_v2%'")).rows.map(r => r.proname), ["valid_config"], "only the config check function remains");
  equal((await one("select has_table_privilege('authenticated','public.city_v2_floors','select') p")).p, false, "kept tables are closed to students");
  equal((await scenario()).state, before.state, "after full rollback a normal user gets the exact old behaviour");
  await task(saver); await session(saver);
  equal(await count("city_transactions", saver), 0, "after full rollback v2 accounts are still protected");
  await asService(); await db.exec(up);
  equal((await one("select engine from public.city_v2_config")).engine, "legacy", "running the migration again starts switched off");
  await engine("v2");
  equal([(await city(saver)).buildings.twin.floors, (await city(b)).buildings.lib.upgrades], [2, 1], "and all floors and upgrades are back");
  await pick(saver, "twin"); await session(saver);
  equal((await city(saver)).buildings.twin.floors, 3, "and building works again");
  await asService(); await db.query("delete from auth.users where id=$1", [saver]);
  equal([await count("city_v2_player", saver), await count("city_v2_floors", saver), await count("city_v2_session_targets", saver)], [0, 0, 0], "deleting an account deletes its city");
  await engine("legacy");
}
