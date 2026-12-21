// Database behaviour of the age confirmation. Run by tests/database.mjs on the real migrations.
import { readFile } from "node:fs/promises";
export async function testAgeConsent({ db, equal, rejects, asUser }) {
  // The auth service and server jobs run without a user token, so clear the one left by earlier tests.
  const asService = async () => { await db.exec("reset role"); await db.query("select set_config('request.jwt.claim.sub', '', false)"); };
  const uid = (n) => `99999999-0000-4000-8000-00000000000${n}`;
  const newUser = async (id, meta) => { await asService(); await db.query("insert into auth.users(id, raw_user_meta_data) values ($1,$2::jsonb)", [id, JSON.stringify(meta)]); };
  const one = async (sql, p) => (await db.query(sql, p)).rows[0];
  const [emailUser, googleUser, unticked] = [uid(1), uid(2), uid(3)];
  await db.exec("reset role");
  for (const file of ["20261221140000_age_consent.sql", "20261221150000_age_consent_required.sql"])
  await db.exec(await readFile(new URL("../supabase/migrations/" + file, import.meta.url), "utf8"));
  await newUser(emailUser, { display_name: "Mona", age_consent: true });
  await newUser(googleUser, { full_name: "  Google Student  ", name: "Other", email: "g@example.com" });
  await newUser(unticked, { display_name: "No", age_consent: "no" });
  equal((await one("select count(*)::int n from public.user_consents where user_id=$1 and age_confirmed_at is not null", [emailUser])).n, 1, "e-mail sign-up with the box ticked is timestamped");
  equal((await one("select count(*)::int n from public.user_consents where user_id = any($1)", [[googleUser, unticked]])).n, 0, "Google and unticked sign-ups have no record");
  equal((await one("select display_name from public.profiles where id=$1", [googleUser])).display_name, "Google Student", "Google name becomes the profile name");

  await asUser(googleUser);
  await rejects("insert into public.subjects(user_id,name) values ('" + googleUser + "','Math')", "42501", "no writes before confirming");
  await rejects("update public.profiles set display_name='x' where id='" + googleUser + "'", "42501", "no profile changes either");
  await rejects("select public.save_onboarding_step(1, '{\"name\":\"Student\"}'::jsonb)", "42501", "not through an invoker function");
  await rejects("select public.focus_transition('start', gen_random_uuid(), 25)", "42501", "not through a definer function");
  await rejects("select public.consume_ai_quota('companion')", "42501", "no AI requests");
  await rejects("insert into public.user_consents(user_id) values ('" + googleUser + "')", "42501", "the record cannot be written directly");
  const first = (await one("select public.accept_age_consent() at")).at;
  const again = (await one("select public.accept_age_consent() at")).at;
  equal(String(again), String(first), "accepting twice keeps the first time");
  equal((await one("select count(*)::int n from public.user_consents")).n, 1, "a user sees only their own record");
  await db.query("insert into public.subjects(user_id,name) values ($1,'Math')", [googleUser]);
  equal((await one("select count(*)::int n from public.subjects where user_id=$1", [googleUser])).n, 1, "after confirming, writes work");
  await asService();
  await db.query("delete from auth.users where id=$1", [googleUser]);
  equal((await one("select count(*)::int n from public.user_consents where user_id=$1", [googleUser])).n, 0, "account deletion removes the record");
  await asService();
}
