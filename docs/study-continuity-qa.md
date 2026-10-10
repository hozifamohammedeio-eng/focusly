# Pre-release verification — actual results and manual gates

Branch: `focusly-city-3d`. No hosted database or deployment was touched.

## What the database tests really prove

`tests/database.mjs` uses ephemeral PGlite PostgreSQL with minimal `auth.users`
and `auth.uid()` platform fixtures. Every SQL migration in `supabase/migrations`
is executed. Four migrations are deferred to upgrade fixtures rather than
omitted: immediate achievement evaluation, secure focus writes, construction
City, and study continuity. Two existing reconciliation scripts also run.
This is not a Supabase Auth, REST, browser, persistent database, or independent
multi-connection test.

Construction migration `20261009200746_city_construction_3d.sql` now runs after
an existing canonical completed Focus session has actually received a reward.
Existing users, planning rows, XP/balances, ledger and legacy City levels are
snapshotted before/after; legacy levels become parts without new rewards.
Continuity migration `20261010103000_study_continuity.sql` preserves canonical
rows, construction parts/targets/preferences/receipts and all previous policies.
Result: **1002 assertions passed**. Replay calls are queued by PGlite; this does
not prove simultaneous transactions over separate PostgreSQL connections.

## Environment blockers (2026-10-10)

- Supabase CLI 2.117.0 is available in the existing workspace npm cache.
- `supabase status` reports: `docker: command not found (podman also not found)`.
  Docker Desktop's usual executable and local ports 54321/54322 are absent.
  Full isolated Supabase migration/application was **not performed**.
- CUA reset followed by `cua.getState()` still fails with
  `windows sandbox failed: helper_unknown_error: setup refresh had errors`.
- Supported Computer Use initialization through node_repl fails with
  `failed to write kernel assets: The system cannot find the path specified`.
  No authenticated browser, mobile, RTL, keyboard or visual check is claimed.
- Disk filled during verification (`ENOSPC`). Only generated `.next/cache`
  was removed. The interrupted City test file was restored from this task's
  original recorded patch, including its earlier complete-city assertions.
  The database suite was rerun successfully afterward.

## Isolated Supabase upgrade procedure (not executed)

1. Install/start a supported Docker-compatible runtime and free disk space.
   Do not link this QA directory to hosted Supabase.
2. Create a new workspace sibling `work-cache/continuity-local-qa/supabase`.
   Copy only `supabase/config.toml` and earlier SQL migrations there, excluding
   the two migrations named above. Do not copy `.temp`, link metadata or env.
3. Change the copied config `project_id` to `focusly-continuity-qa`; use unused
   local ports and disable seed if no seed file was copied. Keep Auth and RLS.
4. Run `supabase start --workdir <isolated-directory>`. This starts the previous
   schema first. Never use `--linked`, `db push`, hosted URLs or any reset.
5. Through local Studio/Auth Admin create confirmed disposable users A and B.
   Keep passwords/keys in memory; never commit or print them. Onboard A, create
   a long Arabic/English subject, yesterday/today/tomorrow tasks, a planner block,
   and finish a real eligible Focus session. Capture existing balances, ledger,
   levels, tasks and planning rows through local Studio.
6. Copy ONLY the two new migrations to that isolated migrations directory.
   Run `supabase migration up --local --workdir <isolated-directory>`.
   Compare all captured rows/balances; verify legacy levels backfill parts and
   no new reward event is created by migration. Check owner RLS using A and B.
7. Start Next from the original source with process-only local Supabase URL/key
   overrides obtained from the isolated stack; preserve the original `.env.local`.
   Ensure no environment fallback points to hosted Supabase. Keep the reward
   flag enabled only in this local process if needed to test trusted rewards.
   Do not store local Admin keys in application/frontend variables.
8. Run `npm run dev -- --hostname 127.0.0.1 --port 3000`.
   Target QA link: **http://127.0.0.1:3000/login** (not currently running).
   Sign into A normally; no auth bypass. Use local confirmation mail/admin path.

## Manual authenticated checklist — all pending

Record actual viewport, language/theme, observed result and console failures.
Test desktop, tablet, 390px, English/Arabic, Light/Dark and 200% zoom.

- In Settings save `Africa/Cairo`. Yesterday must be overdue, today separate,
  tomorrow upcoming. Check Dashboard, Tasks and Companion agree. Leave a tab
  open across actual Cairo midnight, then return to it; verify refreshed day
  and Saturday–Friday week. Unit tests cover clock boundaries and DST only.
- Modify and complete a task; immediately ask Companion about it. Repeat in a
  second tab and return from a background tab. No stale status or double writes.
- Start suggested task Focus, pause/resume, finish, save note and practice/revisit
  assessment; navigate away/back, edit/delete and verify source task/subject.
  User B must never see or retarget A's session/note/preferences.
- With two tabs, replay the SAME finished session reward. Record ledger/session
  and City part receipt counts before/after; there must be exactly one award.
  Reads, note saves, details and refresh must create no rewards or City parts.
- Use DevTools Offline while running and paused; reload, reconnect and recover
  canonical timer state. Failed drafts remain available in the current component;
  memory drafts are not promised across full reload. Explicit retry must not
  duplicate rewards or create local fake balances.
- Check all six City buildings repeatedly, keyboard Enter/Space, stable hit areas,
  orbit/touch opt-in, no jitter, no layout jump and fallback/reduced motion.
- Check full long mixed Arabic/English titles, digit order, dialogs, navigation,
  visible focus, no traps/overflow and readable bounded glass appearance.
- Verify appearance/Companion preference save/reset, account switching, and no
  unsolicited messages during active or unknown Focus state.
- Inspect console/network for hydration, failed requests and unexpected duplicate
  RPCs. Test reconnect errors and denied writes with safe localized messages.
- Remove only local disposable QA data/users after completion. Keep production
  untouched. Do not mark these checks passed without actual observations.
## Final corrections and automation

The earlier progression total was overstated: a Dashboard test still expected
all yesterday tasks to be hidden. It now explicitly verifies overdue visibility
outside the Today section, a linked Focus action, unchanged source counts, and
no `NaN` estimate. Its malformed legacy task fixture now uses canonical status
and nullable estimate fields. Dashboard also omits nonfinite/missing estimates.
Companion suppresses proactive messages when Focus state cannot be refreshed.

Application 37; progression 88; UI 17; AI planner 13; PWA 3; construction 14;
Companion 48; continuity 22: **242 tests passed**. Database: **1002 assertions**.
Authenticated browser and full local Supabase remain blocked, not passed.
Final TypeScript, ESLint, production build and git diff --check passed after
recovery from the disk-space error. These are not browser-QA results.

## Living City phase 1
Added a lazy, hideable next-part preview below the unchanged Focus dial. It uses
the existing TimerClock elapsed value and shared twelve-part geometry, with no
independent clock. Wireframe temporary geometry is distinct from saved parts.
Open Study shows the 60-second eligibility threshold, not session completion.
Cancellation removes only the ghost; unconfirmed completion says waiting.
Seven model/rendering tests and 17 existing UI tests passed; TypeScript, ESLint
and production build passed. Actual browser/Auth/REST checks remain pending.
