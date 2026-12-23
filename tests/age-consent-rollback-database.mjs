// Rollback of the age gate, for going back to an app version that has no /consent page. Run by tests/database.mjs.
import { readFile } from "node:fs/promises";

const file = (path) => readFile(new URL("../supabase/" + path, import.meta.url), "utf8");
const id = (n) => `ac000000-0000-4000-8000-0000000000${n}`;

/** Every kind of write the version before the /consent page makes, as the signed-in student `user`, in order. */
export function oldVersionWrites(user) {
  const day = new Date(); day.setUTCDate(day.getUTCDate() + 7 - ((day.getUTCDay() + 1) % 7));
  const date = day.toISOString().slice(0, 10);
  const plan = JSON.stringify({
    input: { zone: "UTC", weekStart: date, dailyMinutes: 120, fixed: [], daysOff: [] },
    plan: { items: [{ id: "item-1", subjectId: id(10), title: "Plan task", priority: "high", estimatedMinutes: 45, isBacklog: false, deadline: null }],
      sessions: [{ id: "session-1", workItemId: "item-1", subjectId: id(10), title: "Plan session", date, start: "12:00", end: "12:45", startInstant: `${date}T12:00:00Z`, endInstant: `${date}T12:45:00Z` }] },
  });
  return [
    ["display name", `update public.profiles set display_name='Old App' where id='${user}'`],
    ["settings", `update public.user_settings set focus_minutes=25, time_zone='UTC' where user_id='${user}'`],
    ["add subject", `insert into public.subjects(id,user_id,name) values ('${id(10)}','${user}','Rollback subject')`],
    ["add task", `insert into public.tasks(id,user_id,subject_id,title,task_date,priority) values ('${id(11)}','${user}','${id(10)}','Rollback task',current_date,'medium')`],
    ["planner block", `insert into public.study_blocks(user_id,subject_id,title,starts_at,ends_at,repeat_weekly,time_zone) values ('${user}','${id(10)}','Study','${date}T08:00Z','${date}T08:30Z',false,'UTC')`],
    ["timetable", `insert into public.study_schedule_items(user_id,subject_id,title,kind,weekday,local_time,time_zone) values ('${user}','${id(10)}','Lesson','lesson',1,'10:00','UTC')`],
    ["companion name", `insert into public.study_companion_preferences(user_id,companion_name) values ('${user}','Nova') on conflict (user_id) do update set companion_name='Nova'`],
    ["reminder", `insert into public.study_reminders(user_id,request_id,title,remind_at) values ('${user}','${id(12)}','Revise',now()+interval '1 hour')`],
    ["appearance", `insert into public.study_experience_preferences(user_id,updated_at) values ('${user}',now()) on conflict (user_id) do update set updated_at=now()`],
    ["AI weekly plan", `select public.save_ai_weekly_plan('${id(13)}','${plan}'::jsonb)`, "after"],
    ["start a session", `select public.focus_transition('start','${id(14)}',25)`],
    // "after": needs an earlier write, so it is only checked once the gate is off.
    ["finish the task", `update public.tasks set status='completed', completed_at=now() where id='${id(11)}'`, "after"],
    ["task reward", `select public.claim_task_progression_reward('${id(11)}')`, "after"],
    ["finish the session", `select public.focus_transition('finish',(select id from public.focus_sessions where user_id='${user}' order by started_at desc limit 1))`, "after"],
    ["session reward", `select public.claim_focus_progression_reward((select id from public.focus_sessions where user_id='${user}' order by started_at desc limit 1))`, "after"],
    ["reflection", `insert into public.study_reflections(user_id,session_id,note) select user_id,id,'ok' from public.focus_sessions where user_id='${user}' order by started_at desc limit 1`, "after"],
    ["challenges", "select public.evaluate_progression_challenges()", "after"],
    ["delete a block", `delete from public.study_blocks where user_id='${user}' and title='Study'`, "after"],
    ["remove subject", `select public.remove_subject('${id(10)}')`, "after"],
  ];
}

export async function testAgeConsentRollback({ db, equal, rejects, asUser }) {
  const up = await file("migrations/20261221150000_age_consent_required.sql");
  const down = await file("rollback/20261221150000_age_consent_required_down.sql");
  const rows = async (sql, p) => (await db.query(sql, p)).rows;
  const asService = async () => { await db.exec("reset role"); await db.query("select set_config('request.jwt.claim.sub','',false)"); };
  const gates = async () => (await rows("select t.tgrelid::regclass::text t, pg_get_triggerdef(t.oid) d from pg_trigger t where t.tgname='require_age_consent' order by 1")).map(r => r.t + r.d);
  const consents = () => rows("select user_id, age_confirmed_at::text at from public.user_consents order by user_id");
  const everything = async () => {
    const out = {};
    for (const { t } of await rows("select format('%I.%I', schemaname, tablename) t from pg_tables where schemaname in ('public','private','companion_private') order by 1"))
      out[t] = (await rows(`select to_jsonb(r)::text j from ${t} r order by 1`)).map(r => r.j);
    return out;
  };
  const [confirmed, waiting, late, fresh] = [id(21), id(22), id(23), id(24)];
  await asService();
  await db.query("insert into auth.users(id, raw_user_meta_data) values ($1,'{\"age_consent\":true}'),($2,'{}'),($3,'{}')", [confirmed, waiting, late]);
  await db.query("update public.profiles set onboarding_completed=true where id=$1", [waiting]);
  // study_schedule_items was created outside the repo's migrations, so it is missing here; it was checked on the TEST project.
  const { t: timetable } = (await rows("select to_regclass('public.study_schedule_items') is not null t"))[0];
  const writes = oldVersionWrites(waiting).filter(([label]) => label !== "timetable" || timetable);
  const gated = await gates(), data = await everything(), records = await consents();
  equal(gated.filter(g => g.startsWith("city_v2_")).length, 4, "the four city v2 tables are gated too");

  await asUser(waiting);
  for (const [label, sql, only] of writes) if (!only) await rejects(sql, "42501", `gate on: ${label} is refused`);

  await asService(); await db.exec(down);
  equal(await gates(), [], "no table is gated after the rollback");
  equal(await everything(), data, "the rollback changes no row in any table");
  await db.exec(down);
  equal(await everything(), data, "running it twice is harmless");

  await asUser(waiting);
  for (const [label, sql] of writes) {
    if (label === "finish the session") {
      await asService();
      await db.query("update public.focus_sessions set started_at=started_at-interval '25 minutes', running_since=running_since-interval '25 minutes' where user_id=$1", [waiting]);
      await asUser(waiting);
    }
    const reply = await db.query(sql);
    equal((reply.affectedRows || reply.rows.length) > 0, true, `gate off: ${label} works without a confirmation`);
  }
  await asService();
  equal((await rows("select duration_seconds s, completed from public.focus_sessions where user_id=$1", [waiting]))[0], { s: 1500, completed: true }, "a full session is saved");
  await db.query("insert into auth.users(id) values ($1)", [fresh]);
  await asUser(fresh);
  await db.query("select public.save_onboarding_step(1, '{\"name\":\"Student\"}'::jsonb)");
  await asService();
  equal(await consents(), records, "confirmations are kept, and none is invented for anyone");

  await db.exec(up);
  equal(await gates(), gated, "the same migration restores exactly the same gates, city v2 included");
  await assertStops(db, up, equal);
  for (const user of [waiting, late, fresh]) {
    await asUser(user);
    await rejects(`insert into public.subjects(user_id,name) values ('${user}','Blocked')`, "42501", "accounts without a confirmation are asked again");
  }
  await asUser(waiting);
  equal((await rows("select count(*)::int n from public.focus_sessions where user_id=$1", [waiting]))[0].n, 1, "what was saved in between is still there and readable");
  await db.query("select public.accept_age_consent()");
  await db.query("insert into public.subjects(user_id,name) values ($1,'Allowed')", [waiting]);
  await asUser(confirmed);
  await db.query("insert into public.subjects(user_id,name) values ($1,'Allowed')", [confirmed]);
  await asService();
  equal((await consents()).filter(r => r.user_id !== waiting), records, "older confirmations still count, with their first time");
  await db.query("delete from auth.users where id = any($1)", [[confirmed, waiting, late, fresh]]);
}

async function assertStops(db, up, equal) {
  let code = null;
  try { await db.exec(up); } catch (error) { code = error.code; }
  await db.exec("rollback");
  equal(code, "42723", "running the migration while the gate is already on stops without changing anything");
}
