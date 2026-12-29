import { readFile } from "node:fs/promises";

/** Runs after the push table exists. Leaves the migration applied, as on the hosted project. */
export async function testPushRules({ db, equal, rejects, asUser }) {
  const file = path => readFile(new URL(path, import.meta.url), "utf8");
  const up = await file("../supabase/migrations/20261229120000_push_subscription_rules.sql");
  const down = await file("../supabase/rollback/20261229120000_push_subscription_rules_down.sql");
  const cases = JSON.parse(await file("./push-endpoint-cases.json"));
  const one = "9a500000-0000-4000-8000-000000000001", two = "9a500000-0000-4000-8000-000000000002", full = "9a500000-0000-4000-8000-000000000003";
  const claim = (endpoint, agent = null) => db.query("select public.claim_study_push_subscription($1,$2,$3,$4) as id", [endpoint, "k".repeat(87), "a".repeat(22), agent]);
  const refused = async (promise, code, label) => { let seen = null; try { await promise; } catch (error) { seen = error.code; } equal(seen, code, label); };
  const devices = async user => (await db.query("select count(*)::int as n from public.study_push_subscriptions where user_id=$1", [user])).rows[0].n;
  const definition = async () => (await db.query("select prosrc from pg_proc where proname='claim_study_push_subscription'")).rows[0].prosrc.replace(/\r/g, "").trim();

  await db.exec("reset role");
  for (const id of [one, two, full]) await db.query("insert into auth.users(id) values ($1)", [id]);
  // Devices saved before the rules, one user already above the limit.
  for (let i = 0; i < 12; i++) await db.query("insert into public.study_push_subscriptions(user_id,endpoint,p256dh,auth) values ($1,$2,'k','a')", [full, `https://fcm.googleapis.com/fcm/send/old-${i}`]);
  const before = (await db.query("select * from public.study_push_subscriptions order by id")).rows;
  const oldDefinition = await definition();

  await db.exec(up);
  equal((await db.query("select * from public.study_push_subscriptions order by id")).rows, before, "push rules leave saved devices untouched");

  await asUser(full);
  equal(typeof (await claim("https://fcm.googleapis.com/fcm/send/old-3", "refreshed")).rows[0].id, "string", "a saved device can be refreshed above the limit");
  await refused(claim("https://fcm.googleapis.com/fcm/send/new"), "P0001", "a new device above the limit is refused");

  await asUser(one);
  for (const endpoint of cases.accepted) equal(typeof (await claim(endpoint)).rows[0].id, "string", `supported: ${endpoint}`);
  for (const endpoint of cases.rejected) await refused(claim(endpoint), "23514", `not supported: ${JSON.stringify(endpoint)}`);
  for (let i = cases.accepted.length; i < 10; i++) await claim(`https://fcm.googleapis.com/fcm/send/one-${i}`);
  await refused(claim("https://fcm.googleapis.com/fcm/send/one-11"), "P0001", "the eleventh device is refused");
  await asUser(two);
  equal(typeof (await claim("https://fcm.googleapis.com/fcm/send/two")).rows[0].id, "string", "the device limit is per user");
  await refused(claim("https://fcm.googleapis.com/fcm/send/one-9"), "42501", "another user's device cannot be taken");

  await db.exec("reset role");
  equal(await devices(one), 10, "ten devices are kept");
  await refused(db.query("insert into public.study_push_subscriptions(user_id,endpoint,p256dh,auth) values ($1,'https://example.com/abcdefgh','k','a')", [two]), "23514", "the table itself checks the address");
  await refused(db.query("update public.study_push_subscriptions set endpoint='https://example.com/abcdefgh' where user_id=$1", [two]), "23514", "an address cannot be changed to an unsupported one");
  await refused(db.query("insert into public.study_push_subscriptions(user_id,endpoint,p256dh,auth) values ($1,'https://fcm.googleapis.com/fcm/send/direct','k','a')", [one]), "P0001", "the table itself checks the device limit");

  const quota = async () => (await db.query("select public.consume_push_test_quota() as value")).rows[0].value;
  await asUser(one);
  for (let i = 0; i < 3; i++) equal(await quota(), { allowed: true }, "three test notifications a minute");
  equal(await quota(), { allowed: false, reason: "minute" }, "the fourth in a minute is refused");
  await asUser(two);
  equal(await quota(), { allowed: true }, "the test limit is per user");
  await rejects("select * from private.push_test_usage", "42501", "a user cannot read the counters");
  await db.exec("reset role");
  equal((await db.query("select day_count from private.push_test_usage where user_id=$1", [one])).rows[0].day_count, 3, "a refused request is not counted");
  await db.query("update private.push_test_usage set day_count=20, window_start=now()-interval '2 minutes' where user_id=$1", [one]);
  await asUser(one);
  equal(await quota(), { allowed: false, reason: "day" }, "twenty test notifications a day");
  await db.exec("reset role");
  await db.query("update private.push_test_usage set day=day-1 where user_id=$1", [one]);
  await asUser(one);
  equal(await quota(), { allowed: true }, "the daily limit starts again the next day");
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub','',false)");
  await rejects("select public.consume_push_test_quota()", "42501", "the counter needs a signed-in user");
  await db.exec("set role anon");
  await rejects("select public.consume_push_test_quota()", "42501", "anon cannot call the counter");
  await db.exec("reset role");

  const kept = (await db.query("select * from public.study_push_subscriptions order by id")).rows;
  await db.exec(down);
  equal(await definition(), oldDefinition, "the rollback restores the previous claim function");
  equal((await db.query("select to_regclass('private.push_test_usage') as t, (select count(*)::int from pg_trigger where tgname='check_push_subscription') as n, (select count(*)::int from pg_proc where proname in ('push_endpoint_supported','check_push_subscription','consume_push_test_quota')) as f")).rows[0], { t: null, n: 0, f: 0 }, "the rollback removes everything it added");
  equal((await db.query("select * from public.study_push_subscriptions order by id")).rows, kept, "the rollback keeps every device");
  await db.exec(up);
  await db.exec(up);
  equal((await db.query("select * from public.study_push_subscriptions order by id")).rows, kept, "the rules can be applied again");
}
