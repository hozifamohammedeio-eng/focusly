// Database behaviour of consume_ai_quota. Run by tests/database.mjs on the real migrations.
export async function testAiQuota({ db, equal, rejects, asUser, first, second }) {
  const call = async (feature) => (await db.query("select public.consume_ai_quota($1) r", [feature])).rows[0].r;
  const reset = async (sql) => { await db.exec("reset role"); await db.exec(sql); };

  await asUser(first);
  for (let i = 1; i <= 3; i++) equal((await call("planner")).allowed, true, `planner request ${i} allowed`);
  equal(await call("planner"), { allowed: false, reason: "minute", limit: 3 }, "4th planner request in a minute refused");

  // A new minute opens the window again; the day keeps counting up to 10.
  for (let i = 4; i <= 10; i++) {
    await reset("update private.ai_rate_usage set window_start = now() - interval '2 minutes' where feature='planner'");
    await asUser(first);
    equal((await call("planner")).allowed, true, `planner request ${i} allowed`);
  }
  await reset("update private.ai_rate_usage set window_start = now() - interval '2 minutes' where feature='planner'");
  await asUser(first);
  equal(await call("planner"), { allowed: false, reason: "day", limit: 10 }, "11th planner request of the day refused");
  await db.exec("reset role");
  equal((await db.query("select day_count from private.ai_rate_usage where user_id=$1 and feature='planner'", [first])).rows[0].day_count, 10, "refused requests are not counted");

  await asUser(first);
  equal((await call("companion")).allowed, true, "features are counted separately");
  await asUser(second);
  equal(await call("planner"), { allowed: true, remaining: 9 }, "another user has their own counter");

  await rejects("select public.consume_ai_quota('unknown')", "22023", "unknown feature refused");
  await rejects("select * from private.ai_rate_usage", "42501", "a user cannot read the counters");
  await rejects("update private.ai_rate_usage set day_count = 0", "42501", "a user cannot reset the counters");
  // Retention: rows 30 days old or older are removed for every user, including users who never come back.
  await db.exec("reset role");
  for (const [age, user] of [[29, first], [30, first], [31, second], [400, second]])
    await db.query("insert into private.ai_rate_usage(user_id, feature, day, day_count) values ($1,'companion',(now() at time zone 'utc')::date - $2::int,1)", [user, age]);
  equal((await db.query("select private.purge_ai_rate_usage() n")).rows[0].n, 3, "30, 31 and 400 day old counters removed");
  equal((await db.query("select count(*)::int n from private.ai_rate_usage where day <= (now() at time zone 'utc')::date - 30")).rows[0].n, 0, "nothing 30 days or older remains");
  equal((await db.query("select count(*)::int n from private.ai_rate_usage where day = (now() at time zone 'utc')::date - 29")).rows[0].n, 1, "a 29 day old counter is kept");
  await asUser(first);
  await rejects("select private.purge_ai_rate_usage()", "42501", "users cannot run the purge");
  await db.exec("reset role; set role anon;");
  await rejects("select public.consume_ai_quota('planner')", "42501", "anonymous callers cannot use it");
  await db.exec("reset role");
}
