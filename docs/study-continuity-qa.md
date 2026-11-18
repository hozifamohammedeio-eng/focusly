# Pre-release verification — actual results and manual gates

Branch: `focusly-city-3d`. No hosted database or deployment was touched.

## What the database tests really prove

`tests/database.mjs` uses ephemeral PGlite PostgreSQL with minimal `auth.users`
and `auth.uid()` platform fixtures. Every SQL migration in `supabase/migrations`
is executed. Five migrations are deferred to upgrade fixtures rather than
omitted: immediate achievement evaluation, secure focus writes, construction
City, study continuity and Living City memory. Two existing reconciliation scripts also run.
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
   the construction, study continuity and Living City memory migrations. Do not copy `.temp`, link metadata or env.
3. Change the copied config `project_id` to `focusly-continuity-qa`; use unused
   local ports and disable seed if no seed file was copied. Keep Auth and RLS.
4. Run `supabase start --workdir <isolated-directory>`. This starts the previous
   schema first. Never use `--linked`, `db push`, hosted URLs or any reset.
5. Through local Studio/Auth Admin create confirmed disposable users A and B.
   Keep passwords/keys in memory; never commit or print them. Onboard A, create
   a long Arabic/English subject, yesterday/today/tomorrow tasks, a planner block,
   and finish a real eligible Focus session. Capture existing balances, ledger,
   levels, tasks and planning rows through local Studio.
6. Copy ONLY the three reviewed new migrations to that isolated migrations directory.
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
  visible focus, no traps/overflow and readable, solid Tactile surfaces.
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

## Living City completion — 2026-10-12

The actual starting tree was clean at `502896b` on `focusly-city-3d`.
Existing City geometry, pinned targets, one-part reward rules, task/day context,
notes, personal assessments, Companion and appearance settings were retained.
Phase 1 was committed as `412bf6f` (next-part Focus preview).

### Implemented gaps

- Focus can select a building before start without navigating away from the
  chosen task. The server start snapshot remains authoritative. Pause/resume
  and reload use the same canonical elapsed value as the existing TimerClock;
  the preview engine has no clock or RAF growth loop. Timer dial CSS/geometry
  and reward/currency rules were not changed.
- Saved geometry and a temporary wireframe next part share the same twelve-part
  building definition. Open Study explains 60-second eligibility, with no fake
  session completion percentage. Cancel discards only the ghost. Completion
  waits for actual server confirmation; recovered target data is read-only.
- One additive migration, `20261010104312_living_city_memory.sql`, adds immutable
  contribution snapshots after a trusted part award in the same transaction.
  A task/subject rename or deletion does not erase captured labels. Account
  deletion cascades the story. No historical parts are used to infer sessions.
- Building story reads use verified server identity and an owner-scoped invoker
  RPC. They show recorded sessions/time, captured task/subject, first recorded
  contribution and recorded part-12 completion. Missing historical details are
  explicitly unavailable; recorded-only zero is never labeled an old total.
  Independent achievement events are not attributed to buildings without a
  trustworthy stored relationship. Existing achievement evaluation is unchanged.
- Three bounded appearance flags persist through existing preferences: preview
  visibility, preview growth and optional full-City life. A direct City toggle
  writes only its flag; it cannot silently save unsaved appearance drafts.
  Failed/offline saves remain explicitly unconfirmed. Reset keeps its existing
  meaning and restores defaults, including the new flags.
- Four simple people use existing shared geometry in full City only. Opt-in
  movement renders at most 20fps, stops offscreen/in background and honors OS
  reduced motion. Preview has no people or distracting effects. Day/night,
  camera controls, resource disposal and lightweight fallback are retained.
- Reward retry and target changes notify the existing owner-scoped context bus.
  The new public read includes the actual latest ended session target, rather
  than inferring it from the current choice after reload.

### Actual automated evidence

**261 tests passed**: application 37, progression 88, UI 17, AI planner 13,
PWA 3, construction 14, Companion 48, continuity 22, Living City 19.
**1028 PGlite PostgreSQL assertions passed**, including additive upgrades with
existing rewarded sessions/progress, preference preservation, story owner
isolation, anonymous/direct-write denial, task-deletion durability, account
cleanup, no reward on reads, replay and forced transactional rollback/retry.
The SDK/provider boundary and Auth calls in application tests are mocks, not
live services. The database harness has minimal Auth fixtures. It does not
prove Supabase Auth/REST or simultaneous independent database connections.

### Remaining gates — not passed

Docker/Podman and local Supabase ports were still absent on inspection. No
isolated full Supabase stack or authenticated app server is running. Local
upgrade/Auth/REST QA must use the isolation steps above and ALL THREE reviewed
migrations, never a hosted connection. Target app URL after startup remains
http://127.0.0.1:3000/login; it is not currently a working QA session.

The last supported CUA reset/retry exited its trusted Node process, then timed
out (`timed out awaiting tools/call after 300s`). Earlier Windows sandbox/kernel
asset failures are recorded above. Actual interactive desktop/tablet/390px,
RTL/themes, keyboard, 200% zoom, reduced motion, console/network, smoothness,
reconnect/reload and dual-tab behavior are therefore still NOT VERIFIED.

Extend the manual checklist with this single journey: choose long-title task
and building in Focus; start; inspect temporary next part; pause/resume;
reload/recover; finish and approve trusted receipt; save note/assessment;
return to City and open story; sign out/in and verify durability. Repeat with
cancel, failed reward save + retry, hidden/static preview, OS reduced motion,
WebGL failure, full building, legacy progress with missing history, and two
independent tabs replaying the SAME receipt. Compare actual ledger/part/story
counts through LOCAL authenticated/API connections. Reads and note saves must
create no reward. Do not infer completion or readiness from a successful build.

No hosted Supabase schema/data/Auth settings, Vercel environment, deployment,
Git push or merge was changed. No new dependency was installed for Living City.
## Local server and isolated-stack preparation — 2026-10-12

Starting source HEAD: `f3ab598def19acc15e3c74e52b98b48a15c6fc99`;
branch `focusly-city-3d`, initially clean. Application behavior was not changed.

### Actually running now

Next dev is listening on **http://127.0.0.1:3000**. GET `/`, `/login`, `/signup`
returned HTTP 200. `/app/focus` returned a streamed HTTP 200 containing a
`NEXT_REDIRECT`/login instruction, not authenticated content. This is not a
successful authenticated smoke test. The process is left running.

Process-only Supabase URL/key overrides are explicitly empty. Gemini and
privileged credentials/rewards are disabled in this preview. The original
`.env.local` was not edited or copied. Auth, onboarding, private data, Focus
persistence/recovery, reward/part approval, notes, story and AI generation cannot
be tested in this unconfigured server. Landing/login/signup UI is accessible.

### Prepared, not applied

`scripts/prepare-local-qa.mjs all` prepared 26 byte-verified SQL migrations,
including `20261010104312_living_city_memory.sql`, local confirmation/recovery
email templates and two existing security reconciliation patches in:
`../work-cache/living-city-qa`. API/DB/Studio/Mail ports: 55321/55322/55323/55324.
No linked metadata, env files or credentials were copied. A SHA-256 manifest
records every source migration and the post-migration patches. The legacy
preserve-schema script is deliberately NOT copied or run on a fresh database.

`baseline` prepared 23 prior migrations separately in
`../work-cache/living-city-upgrade-qa`, using ports 56321/56322/56323/56324.
The `upgrade` mode later adds the three new reviewed migrations to that same
baseline directory without deleting or rewriting existing files/data.

Docker/Podman remain absent. `supabase status` in the isolated directory confirms
`linked_project:null` and fails with `docker: command not found (podman also not
found)`. No database was started; no migration was applied. No disposable Auth
account or user data exists yet. Real Auth/REST, independent-connection races
and the signed-in journey are BLOCKED, not passed. PGlite results remain separate.

### Shortest way to unblock the full stack

Install/start Docker Desktop with its supported Windows backend, then run the
existing CLI against ONLY the prepared directory. Allow adequate image/data
storage; C had roughly 1.8 GB free, while D has substantially more space.
Do not link, reset, push, or use any hosted URL/key. Commands below have NOT run:

```powershell
$qaCli = (Resolve-Path '..\work-cache\npm\_npx\b96a6bd565c470ce\node_modules\@supabase\cli-windows-x64\bin\supabase.exe').Path
$qaDir = (Resolve-Path '..\work-cache\living-city-qa').Path
& $qaCli --workdir $qaDir start
& $qaCli --workdir $qaDir db query --local --file (Join-Path $qaDir 'supabase\reconciliation\20261002101000_secure_push_subscription_claim.sql')
& $qaCli --workdir $qaDir db query --local --file (Join-Path $qaDir 'supabase\reconciliation\20261002102000_validate_push_endpoint.sql')
```

Start applies the full migration chain to this new local project. Keep email
confirmation enabled. In local Studio/Mailpit use a disposable address such as
`focusly.qa+unique@example.com`, a strong password entered privately, and normal
email/password signup + local confirmation. Do not use a production account.
Set process-only `LOCAL_SUPABASE_URL=http://127.0.0.1:55321` and the actual local
`LOCAL_SUPABASE_PUBLISHABLE_KEY` (obtain privately from the local stack). Stop
ONLY this QA preview, then run `node scripts/run-local-qa.mjs`. The launcher
rejects hosted URLs, unexpected ports and Admin keys, verifies local Auth health,
and prevents `.env.local` fallback. AI remains disabled intentionally.

To verify a real upgrade instead of only a fresh DB, start the already prepared
baseline directory first, create confirmed local account + tasks/subject/planner
and a genuine completed/rewarded session, and record balances/rows. Then run:

```powershell
node scripts/prepare-local-qa.mjs upgrade
$qaDir = (Resolve-Path '..\work-cache\living-city-upgrade-qa').Path
& $qaCli --workdir $qaDir migration up --local
```

Apply the two copied security patches once on that isolated baseline as above;
verify existing rows/balances and new part/story tables through local SQL/REST.
Use local API port 56321 for the app in this upgrade scenario. Do not start both
projects unnecessarily and do not erase/reset the seeded baseline.

### Manual desktop/phone checklist after backend is ready

1. Sign up/confirm/login locally; finish onboarding in Cairo timezone. Create
   yesterday/today/tomorrow tasks and one long mixed Arabic/English title.
2. Select task + building in Focus; run Open Study for >=60 real seconds.
   Pause/resume; reload while active and paused; confirm canonical recovery.
3. Finish; wait for a trusted receipt. Save note + practice/revisit assessment.
   Open City story; sign out/in and verify notes, parts and captured task title.
4. Open a second independent authenticated tab/connection; retry the SAME receipt.
   Local SQL/REST must show one reward, one part, one contribution. Read/story
   calls must create nothing. Actual network connections, not PGlite, are required.
5. Enable browser DevTools Offline, then reconnect/reload/retry. Never treat an
   unconfirmed ghost as permanent. Check cancel, missing WebGL, static/hidden
   preview and reduced-motion preference.
6. English/Arabic, Light/Dark, desktop + 390px emulator: keyboard Tab/Enter/Space,
   visible focus, navigation/dialogs, long text and no horizontal overflow.
   A physical phone needs USB localhost port forwarding for both port 3000 and
   the chosen local API port; no LAN exposure or auth-security relaxation is
   configured by this task. Test actual Cairo midnight/day separation as well.

The supported Computer Use initializer failed again:
`failed to write kernel assets: The system cannot find the path specified.
(os error 3)`. No interactive browser result is claimed.

Validation for the new infrastructure: three QA-environment guard tests passed;
preparation reruns were idempotent and existing files were byte-checked. Existing
application validation at `f3ab598` (261 tests, 1028 PGlite assertions and build)
was reused because no application source or migrations changed. New helper
scripts are not product features. No production write, hosted migration, Auth
setting change, push, merge or deployment occurred.
## Unconfigured Auth messaging and labelled UI preview — 2026-10-12

Confirmed cause: the running QA process intentionally has empty Supabase public
configuration. Auth previously caught that configuration error and returned the
same `unavailable` code used for transient network failures. It now returns
`unconfigured` before calling Auth for login/signup/recovery/reset. Configured
provider failures retain their existing safe transient/credential messages.

Development auth pages display a clear Arabic setup notice (with English help
when appropriate) and disable form inputs/submission. This does not alter
production confirmation requirements, ownership, sessions or RLS.

Actual HTTP checks: `/login`, `/forgot-password`, `/qa` return 200. The first two
contain the Arabic test-environment notice and disabled fieldsets. `/qa` contains
a prominent DEMO label and no authenticated account. Demo fixtures are synthetic
and never use real user data. Dashboard is inert/read-only; the existing Focus
dial uses a fixed illustrative value. City reuses existing geometry/selection
with saving, persistent preference actions, real story RPC and receipt hints
suppressed. Other demo panels illustrate subjects/tasks, weekly dates/progress
and browser-only theme/locale changes. They do not claim functional backend QA.

The preview route is gated by development AND missing Supabase configuration.
The actual page function returned 404 for production (configured or not) and for
configured development; it allowed only unconfigured development. Server Auth
was stubbed only in that gate probe, not bypassed in the running app. `/app`
remains protected. A production build lists `/qa` as dynamic; the runtime gate
still rejects access, and preview data includes no secrets.

Focused validation: 38 application/Auth tests, 15 construction tests, 17 UI
regression tests, 88 progression tests, and one preview-access test: 159 passed.
TypeScript, ESLint, production build with explicit non-production configuration,
and git diff --check passed. Actual desktop/phone interactive/WebGL smoothness
and live Auth/REST/concurrency remain unverified.

Independent cloud test backend inspection: the current Supabase connection
listed one organization and zero visible projects. The user selected that
connected organization. `get_cost` then failed with
`MCP tool get_cost was not returned by tools/list` (UNAVAILABLE). No price was
assumed, no project/branch was created, and no production project was queried or
written. Creating a separate QA project is therefore still pending verified
creation capability/cost confirmation, or a separate user-created QA project.
A staging project must be explicitly identified and kept separate from
`lxlpnynpatnsfvvvxwwx` before any migrations or writes. Do not point this preview
at production as a workaround. No Docker-independent authenticated backend is
running yet.

Live review links: http://127.0.0.1:3000/login and http://127.0.0.1:3000/qa.
The local server is left running. Browser-visible demo interaction is for manual
review; native browser tooling remains blocked as recorded above.
## QA preview layout correction — 2026-10-12

The preview incorrectly used `study-shell` (the desktop two-column application grid) as a main containing separate banner, controls, navigation and page children. CSS places those children into the sidebar/content tracks and stretches grid rows; the flex toolbar inherited the stretched row. This also forced dashboard text into the narrow sidebar track. The real application shell already uses an aside and one content container; it does not have this structural mistake.

The preview now follows that same structure and reuses planner-navigation CSS, the real Button, DashboardExperience, FocusDial and read-only ConstructionCity. The notice is a compact localized paragraph in the topbar. Other views share one study-main container, while Dashboard retains its own main. Mobile navigation wraps below the topbar. No global CSS overrides, timer changes, backend actions, migrations or production changes were made.

Evidence: /qa and both referenced stylesheet resources returned HTTP 200 locally. 34 focused rendering/domain/access tests passed (including EN/AR × light/dark preview frame tests). These are structural/rendering tests, NOT browser visual verification or computed-style measurements.

Browser initialization still fails with `failed to write kernel assets: The system cannot find the path specified. (os error 3)`. Therefore desktop/mobile visuals, actual computed styles, overflow and interactive layout remain unverified in a real browser.

Manual review: open http://127.0.0.1:3000/qa; check desktop and 390px viewport in English and Arabic, light and dark. Switch all preview tabs; ensure topbar controls remain content-sized, dashboard uses the full content track, text does not overlap and mobile navigation wraps without horizontal scrolling. Focus and City remain illustrative/read-only; this preview does not prove authenticated data flows.

Final automated checks for this correction: TypeScript, ESLint, production build and git diff --check passed. The build used explicit empty Supabase/Gemini process variables. The dev server remained responsive at /qa and /login after the build. Real browser visual verification remains pending as stated above.

## QA typography and spacing follow-up — 2026-10-12

The simplified QA cards used unstyled h1/p siblings, so Tailwind's reset left no title/body hierarchy or paragraph rhythm. They now use scoped PreviewHeading/title/description styles with the application's 24px card padding (20px at 390px), 18px content gaps, 8px title-description gap and .96rem body copy. Arabic gets a readable 1.5 heading and 1.8 body line height. Task text and date metadata share a minmax(0,1fr) column beside the checkbox, and the illustrative week uses responsive two/four/seven columns. Timer descendants and geometry were not restyled. Shared Button and glass surfaces are retained.

One shared Dashboard issue was found in code: the direct study-suggestion card had no bottom separation before the following grid. Added the same 18px margin as other sections and Arabic-specific line spacing for non-timer card headings and metric labels. No global typography rules or fixed content heights were added.

34 focused tests, TypeScript, ESLint, production build and git diff --check passed. /qa and its CSS returned 200, and the served stylesheet includes the new typography and 390px rules. CUA initialization again failed with `failed to write kernel assets: The system cannot find the path specified. (os error 3)`. No current attached screenshot could be inspected through this tool. Computed styles, actual desktop/390px appearance, English/Arabic wrapping and visual overflow remain unverified in a browser. Review http://127.0.0.1:3000/qa in both languages and themes; switch Tasks/Focus/Planner/Progress/Appearance and check headings, paragraph gaps, long task titles and wrapping controls. No deployment/backend changes.
