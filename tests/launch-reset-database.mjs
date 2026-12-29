// The launch on a copy of the production database: the old app's tables, every applied migration, the pending ones in
// release order, then supabase/maintenance/reset_user_data.sql and its undo. Run by tests/database.mjs.
import { readFile, readdir } from "node:fs/promises";
import assert from "node:assert/strict";

const read = (path) => readFile(new URL("../supabase/" + path, import.meta.url), "utf8");
const names = async (path) => (await readdir(new URL("../supabase/" + path, import.meta.url))).filter((f) => f.endsWith(".sql"));
/** Never applied to production, or (the import) only useful with the old app's rows. */
const FROZEN = /_city_construction_3d|_living_city_memory/;
const PENDING = ["20261221120000_ai_rate_limits", "20261221130000_ai_rate_usage_retention", "20261221140000_age_consent", "20261221150000_age_consent_required", "20261222120000_city_v2_floors"];

/** Written after the launch of 2026-12-24, so not part of this rehearsal. The reset stops on tables it does not know. */
const AFTER_LAUNCH = /_push_subscription_rules/;

export async function testLaunchReset({ PGlite, equal }) {
  const db = new PGlite();
  const all = async (sql, p) => (await db.query(sql, p)).rows, one = async (sql, p) => (await all(sql, p))[0];
  const asUser = async (id) => { await db.exec("reset role; set role authenticated"); await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id]); };
  const asService = async () => { await db.exec("reset role"); await db.query("select set_config('request.jwt.claim.sub','',false)"); };
  const uid = (n) => `aaaaaaaa-0000-4000-8000-00000000000${n}`;
  const fails = async (sql, text, label) => { await assert.rejects(db.exec(sql), (e) => e.message.includes(text), label); await db.exec("rollback"); equal(true, true, label); };
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create schema vault; create schema net; create schema cron; create schema extensions;
      create table auth.users(id uuid primary key, email text, encrypted_password text, raw_user_meta_data jsonb not null default '{}', created_at timestamptz default now());
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      create table vault.secrets(name text, secret text, created_at timestamptz default now()); create view vault.decrypted_secrets as select name, secret decrypted_secret, created_at from vault.secrets;
      create table cron.job(jobid bigint, jobname text); create function cron.unschedule(bigint) returns boolean language sql as 'select true';
      create function vault.create_secret(text, text default null, text default null) returns uuid language sql as 'select gen_random_uuid()';
      create function extensions.gen_random_bytes(integer) returns bytea language sql as 'select decode(repeat(''00'', $1), ''hex'')';
      create function cron.schedule(text,text,text) returns bigint language sql as 'select 1::bigint';
      grant usage on schema public, auth to authenticated, anon; grant execute on function auth.uid() to authenticated, anon;
      create function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end; $$;
      create schema focusly_legacy;
      create table focusly_legacy.profiles(id uuid primary key references auth.users(id) on delete cascade, full_name text);
      create table focusly_legacy.subjects(id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade, name text);
      create table focusly_legacy.tasks(id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade, subject_id uuid references focusly_legacy.subjects(id), title text);
    `);
    await db.exec(await read("reconciliation/pre-history-tables.sql"));
    const applied = [...(await names("migrations")).filter((f) => !FROZEN.test(f) && !AFTER_LAUNCH.test(f) && !/_import_legacy_user_data/.test(f) && !PENDING.includes(f.slice(0, -4))).map((f) => ["migrations/", f]),
      ...(await names("reconciliation/hosted-only")).map((f) => ["reconciliation/hosted-only/", f])].sort((a, b) => a[1].localeCompare(b[1]));
    for (const [dir, file] of applied) {
      const sql = (await read(dir + file)).replace(/create extension[^;]*;/gi, "");
      try { await db.exec(sql); } catch (e) { throw new Error(`${file}: ${e.message}`); }
    }

    // Accounts as they are in production: onboarded and active, onboarded, never confirmed. Passwords are only compared.
    for (const [n, meta] of [[1, { display_name: "Mona" }], [2, { full_name: "  Google Student " }], [3, {}]])
      await db.query("insert into auth.users(id,email,encrypted_password,raw_user_meta_data) values ($1,$2,$3,$4)", [uid(n), `u${n}@example.test`, "hash" + n, JSON.stringify(meta)]);
    await db.query("update public.profiles set onboarding_completed=true, bio=null where id=any($1)", [[uid(1), uid(2)]]).catch(() =>
      db.query("update public.profiles set onboarding_completed=true where id=any($1)", [[uid(1), uid(2)]]));

    for (const file of PENDING) await db.exec(await read(`migrations/${file}.sql`));
    equal((await one("select engine from public.city_v2_config")).engine, "legacy", "the new city arrives switched off");

    // Real activity through the app's own functions, with the new city on.
    await db.exec("update public.city_v2_config set engine='v2'");
    await asUser(uid(1));
    await db.query("select public.accept_age_consent()");
    await db.query("insert into public.subjects(id,user_id,name) values ($1,$2,'Math')", [uid(7), uid(1)]);
    await db.query("insert into public.tasks(user_id,title,subject_id,task_date) values ($1,'Read',$2,current_date)", [uid(1), uid(7)]);
    await db.query("select public.select_city_v2_building('lib')");
    await db.query("select public.focus_transition('start',$1,25)", [uid(8)]);
    await asService();
    await db.query("update public.focus_sessions set started_at=clock_timestamp()-interval '30 minutes', running_since=clock_timestamp()-interval '30 minutes' where id=$1", [uid(8)]);
    await asUser(uid(1));
    await db.query("select public.focus_transition('recover',$1)", [uid(8)]);
    await db.query("select public.claim_focus_progression_reward($1)", [uid(8)]);
    await db.query("select public.consume_ai_quota('companion')");
    await asService();
    equal((await one("select count(*)::int n from public.city_v2_floors")).n, 1, "a floor was really built before the reset");

    // Tables still empty get one plain row each, so every table on the list is proven to be emptied and restored.
    const reset = await read("maintenance/reset_user_data.sql"), undo = await read("maintenance/reset_user_data_undo.sql");
    const owned = [...reset.slice(0, reset.indexOf("kept constant")).matchAll(/'((?:public|private|companion_private|focusly_legacy)\.\w+)'/g)].map((m) => m[1]);
    equal(new Set(owned).size, 40, "the reset names 40 tables, each once");
    await db.exec("set session_replication_role = replica");
    for (const table of owned) {
      if ((await one(`select count(*)::int n from ${table}`)).n) continue;
      for (const c of await all("select conname from pg_constraint where conrelid=$1::regclass and contype='c'", [table])) await db.exec(`alter table ${table} drop constraint "${c.conname}"`);
      const columns = await all("select attname, format_type(atttypid,null) t, (select (enum_range(null::public.app_locale))[1]::text) x, (select e.enumlabel from pg_enum e where e.enumtypid=atttypid limit 1) label from pg_attribute where attrelid=$1::regclass and attnum>0 and not attisdropped and attgenerated=''", [table]);
      const value = (c) => c.attname === "user_id" || (c.attname === "id" && table.endsWith(".profiles")) ? `'${uid(1)}'` : c.label ? `'${c.label}'` : c.t === "uuid" ? "gen_random_uuid()"
        : c.t.endsWith("[]") ? "'{}'" : /json/.test(c.t) ? `'{}'` : /timestamp/.test(c.t) ? "now()" : c.t === "date" ? "current_date" : /^time/.test(c.t) ? "'10:00'" : c.t === "boolean" ? "true" : /int|numeric|double|real/.test(c.t) ? "1" : "'x'";
      await db.exec(`insert into ${table}(${columns.map((c) => `"${c.attname}"`)}) values (${columns.map(value)})`);
    }
    await db.exec("set session_replication_role = origin");
    const snapshot = async () => { const out = {}; for (const t of owned) out[t] = (await all(`select to_jsonb(x)::text v from ${t} x order by 1`)).map((r) => r.v); return out; };
    const kept = async () => JSON.stringify([await all("select * from public.challenge_catalog order by 1"), await all("select * from public.city_building_catalog order by 1"), await all("select * from public.city_v2_config")]);
    const accounts = async () => JSON.stringify(await all("select * from auth.users order by id"));
    const before = await snapshot(), keptBefore = await kept(), accountsBefore = await accounts();
    equal(owned.filter((t) => !before[t].length), [], "every table on the list holds data before the reset");
    const run = reset.replace("'FILL_IN'", "'3'");

    // Refusals change nothing.
    await fails(reset, "Nothing was changed", "without the account count it refuses");
    await fails(reset.replace("'FILL_IN'", "'4'"), "Expected 4 accounts, found 3", "a wrong account count stops it");
    await db.exec("create table public.new_feature(user_id uuid references auth.users(id))");
    await fails(run, "Unknown tables: new_feature", "a table it does not know stops it");
    await db.exec("drop table public.new_feature");
    equal(JSON.stringify(await snapshot()), JSON.stringify(before), "a refused reset changes no row");

    await db.exec(run);
    const after = await snapshot();
    equal(owned.filter((t) => after[t].length), ["public.profiles", "public.user_settings"], "only first profiles and settings remain");
    equal(await accounts(), accountsBefore, "accounts, e-mails and passwords are untouched");
    equal(await kept(), keptBefore, "catalogs and city rules are untouched");
    await db.query("insert into auth.users(id,email,raw_user_meta_data) values ($1,'new@example.test','{\"display_name\":\"Mona\"}')", [uid(9)]);
    const plain = (row, key) => Object.fromEntries(Object.entries(row).filter(([k]) => ![key, "created_at", "updated_at"].includes(k)));
    for (const [t, key] of [["profiles", "id"], ["user_settings", "user_id"]])
      equal(plain(await one(`select * from public.${t} where ${key}=$1`, [uid(1)]), key), plain(await one(`select * from public.${t} where ${key}=$1`, [uid(9)]), key), `${t}: a reset account equals a brand-new one`);
    equal((await one("select display_name from public.profiles where id=$1", [uid(2)])).display_name, "Google Student", "the sign-up name is kept, cleaned the same way");
    await fails(run.replace("'3'", "'4'"), "already ran", "it cannot run twice");
    await asUser(uid(1));
    await fails("select * from launch_reset_backup.public__tasks", "permission denied", "the kept copy is closed to users");
    await asUser(uid(1));
    await fails(`insert into public.subjects(user_id,name) values ('${uid(1)}','X')`, "Age confirmation required", "age is asked again");

    // The same person starts over, exactly like a new user.
    await asUser(uid(1));
    await db.query("select public.accept_age_consent()");
    equal((await one("select public.get_city_v2() v")).v.engine, "v2", "the new city opens for a reset account");
    await db.query("insert into public.subjects(user_id,name) values ($1,'Physics')", [uid(1)]);
    await asService();

    // Undo: every row returns exactly, and what was done since is replaced.
    await db.exec(undo);
    const back = await snapshot();
    for (const t of ["public.profiles", "public.user_settings"]) back[t] = back[t].filter((r) => !r.includes(uid(9)));
    equal(back, before, "the undo returns every row exactly as it was");
    equal((await one("select count(*)::int n from public.profiles where id=$1", [uid(9)])).n, 1, "an account made after the reset keeps a profile");
    equal((await one("show session_replication_role")).session_replication_role, "origin", "triggers work again after the undo");
  } finally { await db.close(); }
}
