# Production data backup

`scripts/backup-prod.mjs` copies every table of the production `public` schema to JSON files on drive D:.
It is **read-only**: it only sends HTTP `GET`/`HEAD` requests (enforced in code and by a test). The `auth` schema
(password hashes) is never exported by it. Accounts have their own encrypted backup, see below.

## One-time setup: the credential

The script needs the production project's **secret API key**. It reads it from a file **outside the repo**:
`D:\Focusly\_secrets\backup.env`.

1. Open https://supabase.com/dashboard and sign in.
2. Open the project **focusly** (ref `lxlpnynpatnsfvvvxwwx`). Do not pick `focusly-test`.
3. Go to **Project Settings** (gear icon) > **API Keys**.
4. Under **Secret keys**, reveal or create a secret key (it starts with `sb_secret_`). Creating a separate key
   named for example `backup-laptop` is better: you can revoke just that key later without touching anything else.
5. Copy `D:\Focusly\_secrets\backup.env.template` to `D:\Focusly\_secrets\backup.env` (same folder) and paste the key
   after `SUPABASE_BACKUP_KEY=`. Save.

Never paste the key into a chat, an issue, an email or any file inside the repo.

Important: a secret key can **write** too. The script only reads, but anyone who gets this file could change the
database. Keep the file on this laptop only, and revoke the key in the dashboard if the laptop is lost.
(A stronger option for later: a dedicated read-only Postgres role. That needs a database change, so it is not done yet.)

## Commands (run in the repo folder)

```powershell
npm run backup:dry                                   # checks config and logic, no network, deletes nothing
npm run backup:prod                                  # real backup into D:\Focusly\_backups\prod-YYYY-MM-DD
npm run backup:verify -- D:\Focusly\_backups\prod-2026-11-18   # re-hash a backup against its manifest.json
```

Scheduled run (Windows Task Scheduler, registered only after approval): every **Sunday and Wednesday at 20:00**,
only while the laptop is on and you are logged in; a missed run starts as soon as possible afterwards.
Files: `D:\Focusly\_tasks\run-backup.cmd`, `D:\Focusly\_tasks\run-backup-hidden.vbs` (what the task actually starts: no
console window, so nobody can close it by mistake and kill a run) and `D:\Focusly\_tasks\register-backup-task.ps1`.
Output goes to `D:\Focusly\_tasks\logs\backup.log`.

## What a run does

1. Lists the tables from the Data API, with their primary keys.
2. For each table: exact row count, all rows in primary-key order (1000 per page), count again.
3. Writes `<table>.json` per table and `manifest.json` (counts, sizes, sha256 per file).
4. Re-reads every file and checks it against the manifest. The folder is only renamed from `.partial` to its final
   name when everything matches. If anything fails, the partial folder is removed and **nothing old is deleted**.
5. If `SECOND_COPY_DIR` is set, copies the backup there and verifies the copy (an unplugged drive only prints a
   warning; the main backup still counts). If it is not set, it prints a warning that the
   backup exists in one place only.
6. Retention: keeps the newest 14 backups (two runs a week, so about 7 weeks of history). It only ever deletes folders named `prod-YYYY-MM-DD` (or
   `prod-YYYY-MM-DD-HHMM`) that contain a `manifest.json`, directly inside `D:\Focusly\_backups`. Other folders there
   (for example the pre-restructure copies) are never touched. The second copy is never pruned.

Difference from the 2026-11-18 backup: that one was taken as a single database snapshot through the Supabase MCP.
This script reads table by table, so if someone writes during the run a table can report `mismatch` and the run
fails safely; run it again at a quiet time.

## Settings in backup.env (all optional except the two keys)

| Name | Default | Meaning |
|---|---|---|
| `SUPABASE_URL` | none | `https://lxlpnynpatnsfvvvxwwx.supabase.co` |
| `SUPABASE_BACKUP_KEY` | none | the secret key (`sb_secret_...`) |
| `SECOND_COPY_DIR` | empty | second location, e.g. an external drive or a cloud-synced folder |
| `BACKUP_ROOT` | `D:/Focusly/_backups` | must be on drive D: |
| `BACKUP_KEEP` | `14` | how many backups to keep |
| `EXPECTED_PROJECT_REF` | `lxlpnynpatnsfvvvxwwx` | safety check: refuses any other project |

## Accounts: a separate, encrypted backup (run by hand)

`scripts/backup-accounts.mjs` saves `auth.users` and `auth.identities` (both are needed to sign in again) in one
encrypted file: a copy in `D:\Focusly\_backups\accounts` and a copy on a USB drive. Never put it in a cloud folder.
Sessions are not saved, so after a restore everybody signs in again.

1. Practise first with made-up accounts (no network, no token): `node scripts/backup-accounts.mjs --practice E:`
2. Create an access token in Supabase: https://supabase.com/dashboard/account/tokens . Choose the shortest expiry.
3. In your own terminal: `node scripts/backup-accounts.mjs E:` and type the token, then a password (12+ characters,
   English keyboard), twice. Typing is hidden; neither is saved anywhere. **A forgotten password cannot be recovered.**
4. Delete the token on the same page. It can control every project of the account.
5. Check a copy at any time: `node scripts/backup-accounts.mjs --check <file>`

It sends one request, to Supabase's read-only query endpoint (Beta), which runs as `supabase_read_only_user`.

To restore, see [RESTORE.md](RESTORE.md).
