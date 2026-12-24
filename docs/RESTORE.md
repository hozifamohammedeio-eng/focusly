# Restoring a table from a backup

> **STATUS: NOT YET REHEARSED.** Nothing in this document has been run. Do the rehearsal below on the TEST
> project before you ever rely on it, then change this line to the date it was rehearsed.

Backups are made by `scripts/backup-prod.mjs` (see [BACKUP.md](BACKUP.md)) into `D:\Focusly\_backups\prod-YYYY-MM-DD\`.
Each `<table>.json` is a JSON array of the table's rows. `manifest.json` has the row count and sha256 of every file.

## Part 1: Rehearsal on the TEST project (do this first)

Target: the TEST project **focusly-test**, ref `vbwbkprloentgqwyqgxy`. **Never** the production project
`lxlpnynpatnsfvvvxwwx` for a rehearsal.

The rehearsal loads a backup into a separate scratch schema, so it cannot clash with the test project's own rows or
users, and it is removed at the end.

1. **Check the backup is intact** (in the repo folder):
   ```powershell
   npm run backup:verify -- D:\Focusly\_backups\prod-2026-11-18
   ```
   It must end with `OK`. If it reports a problem, do not use that backup.

2. **Pick a small table** for the first rehearsal, for example `subjects` (59 rows in the 2026-11-18 backup).
   Note its `exact_count` in `manifest.json`.

3. **Open the TEST project's SQL editor**: https://supabase.com/dashboard > project **focusly-test** > **SQL Editor**.
   Check the project name at the top of the page says `focusly-test`.

4. **Create a scratch copy of the table's structure** (no foreign keys, so missing production users do not matter):
   ```sql
   create schema if not exists restore_rehearsal;
   create table restore_rehearsal.subjects (like public.subjects including defaults);
   ```

5. **Load the rows.** Open `subjects.json` in a text editor, copy all of it, and paste it between the two `$json$`
   markers (dollar quoting means quotes inside the data do not need escaping):
   ```sql
   insert into restore_rehearsal.subjects
   select * from json_populate_recordset(null::restore_rehearsal.subjects, $json$
   PASTE THE FILE CONTENT HERE
   $json$::json);
   ```
   For files larger than a few MB the editor may refuse; use a smaller table for the rehearsal.

6. **Check it**:
   ```sql
   select count(*) from restore_rehearsal.subjects;   -- must equal exact_count from manifest.json
   select * from restore_rehearsal.subjects limit 5;  -- columns look right (dates, nulls, Arabic text)
   ```

7. **Clean up**:
   ```sql
   drop schema restore_rehearsal cascade;
   ```

8. Write the date and the result at the top of this file ("Rehearsed on ... with subjects: OK").

What the rehearsal proves: the backup files are complete, readable by Postgres, and map onto the current table
structure. What it does not prove: restoring into the live tables, which also depends on foreign keys, users in
`auth.users` and triggers.

## Part 2: Real restore into production (emergency only, after a successful rehearsal)

Prefer the least destructive fix:

- **Whole database broken**: use the Supabase dashboard's own backups first (Database > Backups). Check what your
  plan includes; on the free plan this may be limited.
- **Some rows of one table lost or damaged**: restore only that table from the JSON backup, as below.

Rules:
- Take a fresh backup first (`npm run backup:prod`), so you can undo the restore.
- Restore **one table at a time**, inside a transaction, and **upsert by primary key**. Never delete existing rows.
- Parents before children: `profiles`, `user_settings`, `subjects`, `tasks`, `focus_sessions`, then
  rewards / city / reports tables.
- Rows only restore if the user they belong to still exists in `auth.users` (the auth schema is not in the backup).
- Reward and city tables may have triggers that fire on insert. Restore them only if they are really missing, and
  read their triggers first.

Example for `tasks` (production SQL editor, project `focusly`):
```sql
begin;
insert into public.tasks
select * from json_populate_recordset(null::public.tasks, $json$
PASTE tasks.json HERE
$json$::json)
on conflict (id) do nothing;   -- or: do update set title = excluded.title, ... for chosen columns
select count(*) from public.tasks;  -- check, then:
commit;   -- or: rollback;
```

Primary keys: `id` for most tables; `key` for `challenge_catalog` and `city_building_catalog`; `user_id` for
`progression_profiles`, `study_companion_preferences`, `user_settings`; `reward_event_id` for `city_auto_events`;
`(user_id, request_id)` for `city_transactions`. The manifest of each new backup lists the primary key of every table.

## Part 3: Accounts (emergency only)

Only for accounts that are really gone. Get approval and take a fresh backup first.

1. `node scripts/backup-accounts.mjs --export <file.enc> D:\Focusly\_tmp\accounts.json`. This file is **not encrypted**:
   delete it as soon as you finish.
2. In the SQL editor, paste it between the two `$json$` markers. Accounts that still exist are never changed.
   ```sql
   begin;
   set local session_replication_role = replica;  -- the new-account trigger must not run
   do $$
   declare backup json := $json$PASTE HERE$json$; t text; cols text;
   begin
     foreach t in array array['users','identities'] loop
       select string_agg(quote_ident(attname), ', ' order by attnum) into cols from pg_attribute
         where attrelid = ('auth.' || t)::regclass and attnum > 0 and not attisdropped and attgenerated = '';
       execute format('insert into auth.%1$I (%2$s) select %2$s from json_populate_recordset(null::auth.%1$I, $1->%1$L) on conflict do nothing', t, cols) using backup;
     end loop;
   end $$;
   commit;
   ```
3. Restore the `public` tables after this (Part 2), then sign in with one account.

Rehearsed on 2026-12-24 on the TEST project: the same statement into temporary copies of both tables gave identical
rows. Writing into the real `auth` tables was not rehearsed.
