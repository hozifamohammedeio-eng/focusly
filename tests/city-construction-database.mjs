import { readFile } from "node:fs/promises";

// Runs only in the existing ephemeral PostgreSQL harness, never hosted Supabase.
export async function testCityConstruction({ db, equal, rejects, asUser }) {
  const owner = "c0000000-0000-4000-8000-000000000001";
  const other = "c0000000-0000-4000-8000-000000000002";
  const rollbackOwner = "c0000000-0000-4000-8000-000000000003";
  await db.exec("reset role");
  for (const id of [owner, other, rollbackOwner]) {
    await db.query("insert into auth.users(id) values($1)", [id]);
    await db.query("update public.profiles set onboarding_completed=true where id=$1", [id]);
    await db.query("insert into public.progression_profiles(user_id) values($1)", [id]);
  }
  await db.query("insert into public.user_city_buildings(user_id,building_key,level) values($1,'knowledge_center',2),($1,'library_district',3)", [owner]);
  // Exercise an upgrade over a real pre-migration reward, not just empty tables.
  const previousSession = "c9000000-0000-4000-8000-000000000001";
  await asUser(owner);
  await db.query("select public.focus_transition('start',$1,p_minutes=>0)", [previousSession]);
  await db.exec("reset role");
  await db.query("update public.focus_sessions set running_since=now()-interval '70 seconds',started_at=now()-interval '70 seconds' where id=$1", [previousSession]);
  await asUser(owner);
  await db.query("select public.focus_transition('finish',$1)", [previousSession]);
  equal((await db.query("select public.claim_focus_progression_reward($1) as value", [previousSession])).rows[0].value.awarded, true, "pre-upgrade canonical focus already has a real reward");
  await db.exec("reset role");
  equal((await db.query("select to_regclass('public.city_construction_parts') as name")).rows[0].name, null, "upgrade fixture precedes construction schema");
  const preserved = async () => {
    await db.exec("reset role");
    const results = [];
    for (const table of ["profiles", "user_settings", "subjects", "tasks", "study_blocks", "focus_sessions", "progression_profiles", "progression_reward_events", "user_city_buildings", "city_transactions"])
      results.push((await db.query(`select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') as rows from public.${table} t`)).rows[0].rows);
    return results;
  };
  const before = await preserved();
  await db.exec(await readFile(new URL("../supabase/migrations/20261009200746_city_construction_3d.sql", import.meta.url), "utf8"));
  equal(await preserved(), before, "additive migration preserves all canonical existing rows exactly");
  const read = async () => (await db.query("select public.get_city_construction() as value")).rows[0].value;
  const select = async key => db.query("select public.select_city_construction_target($1)", [key]);
  const claim = async id => (await db.query("select public.claim_focus_progression_reward($1) as value", [id])).rows[0].value;
  let counter = 0;
  const start = async (user = owner, minutes = 0) => {
    await asUser(user);
    const id = `c1000000-0000-4000-8000-${String(++counter).padStart(12, "0")}`;
    await db.query("select public.focus_transition('start',$1,p_minutes=>$2)", [id, minutes]);
    return id;
  };
  const finish = async (id, user = owner, seconds = 70, action = "finish") => {
    await db.exec("reset role");
    await db.query("update public.focus_sessions set running_since=now()-make_interval(secs=>$2),started_at=now()-make_interval(secs=>$2) where id=$1", [id, seconds]);
    await asUser(user);
    return (await db.query("select public.focus_transition($1,$2) as value", [action, id])).rows[0].value;
  };
  await asUser(owner);
  equal((await read()).parts.knowledge_center, 8, "two legacy levels become eight parts without deleting levels");
  equal((await read()).parts.library_district, 12, "max legacy building remains complete");
  equal((await read()).parts.focus_tower, 0, "unbuilt lot starts genuinely empty");
  equal((await read()).activity, [], "backfill creates no artificial rewards or celebrations");
  equal((await read()).pending, null, "old sessions are not retroactively rewarded");
  for (const table of ["city_construction_parts", "city_construction_preferences", "city_construction_targets", "city_construction_awards"]) {
    equal((await db.query("select relrowsecurity as enabled from pg_class where oid=$1::regclass", [`public.${table}`])).rows[0].enabled, true, `${table} RLS enabled`);
    for (const privilege of ["INSERT", "UPDATE", "DELETE"])
      equal((await db.query("select has_table_privilege('authenticated',$1,$2) as allowed", [`public.${table}`, privilege])).rows[0].allowed, false, `${table} has no client write grants`);
    equal((await db.query("select has_table_privilege('anon',$1,'SELECT') as allowed", [`public.${table}`])).rows[0].allowed, false, `${table} anonymous read denied`);
  }
  for (const fn of ["snapshot_target()", "award_part()"])
    equal((await db.query("select has_function_privilege('authenticated',$1,'EXECUTE') as allowed", [`focusly_construction_internal.${fn}`])).rows[0].allowed, false, "internal triggers cannot be called by a client");
  equal((await db.query("select bool_and(not prosecdef) as invoker from pg_proc where oid in ('public.get_city_construction()'::regprocedure,'public.select_city_construction_target(text)'::regprocedure)")).rows[0].invoker, true, "exposed API functions are SECURITY INVOKER");
  await rejects("select public.select_city_construction_target('unknown')", "22023", "unknown building rejected");
  await rejects("select public.select_city_construction_target('library_district')", "22023", "complete building cannot be selected");
  await select("planner_hall");
  const first = await start();
  equal((await read()).active.key, "planner_hall", "session target is captured on authoritative start");
  await select("science_lab");
  equal((await read()).active.key, "planner_hall", "changing next target cannot redirect an active session");
  await finish(first);
  equal((await read()).pending, first, "failed/unfinished reward save has an owner-scoped retry candidate");
  equal((await claim(first)).awarded, true, "real Focus receipt remains newly awarded");
  equal((await read()).parts.planner_hall, 1, "one eligible Focus completion grants exactly one part");
  equal((await read()).parts.science_lab, 0, "part goes to snapshotted target instead of current preference");
  equal((await read()).pending, null, "successful atomic reward clears pending candidate");
  equal((await read()).activity[0].sessionId, first, "receipt identifies canonical owned session");
  equal((await read()).activity[0].part, 1, "receipt confirms actual durable part number");
  const replays = await Promise.all(Array.from({ length: 8 }, () => claim(first)));
  equal(replays.every(r => r.awarded === false), true, "parallel replay requests cannot award again");
  equal((await read()).parts.planner_hall, 1, "parallel replay does not build extra parts");
  equal((await read()).activity.length, 1, "only one durable part receipt per session");
  const early = await start(owner, 5);
  await finish(early, owner, 70);
  equal((await claim(early)).awarded, true, "early countdown preserves existing XP rules");
  equal((await read()).parts.science_lab, 0, "stopping countdown before planned duration never builds");
  const short = await start();
  equal((await finish(short, owner, 20)).session.completed, false, "short Open Study is not completed evidence");
  await rejects(`select public.claim_focus_progression_reward('${short}')`, "P0002", "short session cannot reward construction");
  const discarded = await start();
  await finish(discarded, owner, 400, "discard");
  await rejects(`select public.claim_focus_progression_reward('${discarded}')`, "P0002", "discarding never rewards");
  const full = await start(owner, 5);
  await finish(full, owner, 300);
  await claim(full);
  equal((await read()).parts.science_lab, 1, "full countdown grants one part");
  const task = (await db.query("insert into public.tasks(user_id,title,status,completed_at) values($1,'isolated construction fixture','completed',now()) returning id", [owner])).rows[0].id;
  await db.query("select public.claim_task_progression_reward($1)", [task]);
  equal((await read()).parts.science_lab, 1, "Task rewards retain existing City behavior but do not grant construction parts");
  const readonlyBefore = (await db.query("select total_xp,coins,construction_points from public.progression_profiles")).rows;
  for (let i = 0; i < 6; i++) await read();
  equal((await db.query("select total_xp,coins,construction_points from public.progression_profiles")).rows, readonlyBefore, "navigation/read RPC never awards or spends");
  equal((await read()).activity.length, 2, "repeated reads create no construction receipts");
  await asUser(other);
  equal(Object.values((await read()).parts).every(p => p === 0), true, "other account cannot see owner's progress");
  equal((await read()).activity, [], "other account cannot see owner's receipts");
  equal((await db.query("select * from public.city_construction_targets")).rows, [], "other account cannot read target snapshots");
  await rejects(`select public.claim_focus_progression_reward('${first}')`, "P0002", "cross-user reward claim denied");
  await rejects(`update public.city_construction_parts set parts=12 where user_id='${owner}'`, "42501", "client cannot forge any construction state");
  await rejects(`delete from public.city_construction_awards where user_id='${owner}'`, "42501", "client cannot remove idempotency receipts");
  await select("focus_tower");
  await asUser(owner);
  equal((await read()).target, "science_lab", "other account target change does not affect owner");
  await db.exec("reset role");
  await db.query("update public.city_construction_parts set parts=11 where user_id=$1 and building_key='science_lab'", [owner]);
  // Two completed but unclaimed sessions snapshot the same final slot. PGlite
  // queues concurrent requests on one connection; this verifies replay/cap logic,
  // not a multi-connection PostgreSQL contention benchmark.
  const lastA = await start(); await finish(lastA);
  const lastB = await start(); await finish(lastB);
  await Promise.all([claim(lastA), claim(lastB)]);
  equal((await read()).parts.science_lab, 12, "competing claims never exceed twelve parts");
  equal((await read()).target, null, "completion clears matching target and requires a new choice");
  equal((await db.query("select count(*)::int n from public.city_construction_awards where building_key='science_lab' and part=12")).rows[0].n, 1, "the final slot has one unique award");
  await rejects("select public.select_city_construction_target('science_lab')", "22023", "reselecting completed building is rejected");
  const noTarget = await start(); await finish(noTarget); await claim(noTarget);
  equal((await read()).parts.science_lab, 12, "studying without a new target stays possible and adds no part");
  await db.exec("reset role");
  await db.query("insert into public.city_construction_parts(user_id,building_key,parts) select $1,key,12 from public.city_building_catalog on conflict(user_id,building_key) do update set parts=12", [owner]);
  await asUser(owner);
  equal(Object.values((await read()).parts).every(p => p === 12), true, "fully built fixture has all six complete buildings");
  await rejects("select public.select_city_construction_target('focus_tower')", "22023", "complete city cannot choose a free additional part");
  const receiptsBefore = (await read()).activity;
  const postCity = await start(); await finish(postCity);
  equal((await claim(postCity)).awarded, true, "studying after city completion still earns original study rewards");
  equal((await read()).activity, receiptsBefore, "completed city earns no extra construction receipts");
  await asUser(rollbackOwner); await select("focus_tower");
  const rolled = await start(rollbackOwner); await finish(rolled, rollbackOwner);
  await db.exec("begin"); await claim(rolled); await db.exec("rollback");
  equal((await read()).parts.focus_tower, 0, "rollback restores part count");
  equal((await read()).activity, [], "rollback removes part receipt atomically with XP receipt");
  equal((await db.query("select total_xp from public.progression_profiles")).rows[0].total_xp, 0, "rollback preserves XP integrity");
  equal((await read()).pending, rolled, "rollback leaves a safely retryable completed session");
  await claim(rolled);
  equal((await read()).parts.focus_tower, 1, "retry after rollback awards once");
  await db.exec("reset role");
  const preservedParts = (await db.query("select * from public.city_construction_parts where user_id=$1 order by building_key", [owner])).rows;
  await asUser(owner);
  equal((await db.query("select * from public.city_construction_parts order by building_key")).rows, preservedParts, "saved state survives identity/session re-establishment");
  await db.exec("reset role; set role anon");
  await rejects("select public.get_city_construction()", "42501", "anonymous RPC denied");
  await rejects("select public.select_city_construction_target('focus_tower')", "42501", "anonymous target writes denied");
  await db.exec("reset role");
}
