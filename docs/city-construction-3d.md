# Focusly interactive construction City — local review

Implemented on `focusly-city-3d`, starting from the clean handoff commit
`612834a`. This work is not deployed and does not change hosted Supabase.

## Geometry and interaction

`src/features/city/city-geometry.ts` creates shared low-poly geometry and twelve
separate groups per building. Each group remains in the scene; authoritative
progress toggles its visibility. Newly confirmed pieces animate into place
without rebuilding the model or resetting the camera. The six rooftop designs,
lots, roads, square, benches, gardens, trees, lamps, scaffold and crane are real
Three.js meshes, not stage images. `three@0.186.1` is the only added runtime
dependency; `@types/three@0.186.0` supplies development types.

The engine is dynamically imported only by City. OrbitControls enforce bounded
zoom/polar angles and disable panning. Native building buttons provide keyboard
and no-WebGL selection. On small screens, touch orbit is opt-in so scrolling the
page remains possible; enable “Touch orbit” for drag and pinch. Visible zoom,
rotate, reset and day/night controls remain available. Canvas direction remains
LTR while labels, details, controls and activity follow the saved locale.

Rendering is event-driven, with a short animation loop only for a new earned
piece. There are no shadow maps, postprocessing, downloaded models, ambient
animation, physics or network calls from the engine. DPR is capped at 1.25 on a
small canvas / 1.5 otherwise. Hidden/offscreen rendering pauses. Controls,
observers, listeners, materials and geometries are disposed on exit. Reduced
motion reveals the confirmed part immediately and retains textual feedback.

## Trusted construction and compatibility

New local migration: `20261009200746_city_construction_3d.sql`.

It adds owner-scoped, SELECT-only RLS tables for parts, target preferences,
immutable session snapshots and construction receipts. No old table, column,
policy, timer function, price, threshold or reward amount is replaced. Initial
legacy levels map once to four parts each (1 → 4, 2 → 8, 3 → 12). Original levels,
balances and transactions are preserved exactly. The existing 18-level economy
and its automatic progression continue under their original rules; the new
72-part architectural layer does not spend currency or manufacture XP.

There was no existing per-piece rule. A new eligible Focus reward earns **one**
part at its saved target. The authoritative session must be completed, have at
least 60 seconds, and finish its planned duration when using a countdown. Early
countdown completion still follows the existing XP rules but builds no part.
Open Study uses the existing 60-second eligibility minimum. Task, achievement
and challenge rewards never grant new architectural parts.

An AFTER INSERT trigger on canonical Focus sessions snapshots the selected
building. An AFTER INSERT trigger on a **new** `focus_completed` reward attaches
the part inside the existing reward transaction. The existing server-only
`FOCUSLY2_REWARDS_ENABLED` gate still applies. Changing the selection cannot
redirect an active session. No session snapshot is fabricated for old sessions.
No historical reward is replayed. Row locks always acquire preferences before
parts; unique session/part/event constraints and `parts < 12` enforce idempotency
and the cap. Completing a selected building clears that preference. Studying
without a target, or after all buildings complete, remains possible.

Privileged functions are in the non-exposed `focusly_construction_internal`
schema with empty search paths and explicit PUBLIC/anon execute revocations.
Authenticated receives only schema USAGE plus EXECUTE on the owner-validating
target setter, needed by its public SECURITY INVOKER wrapper. Trigger functions
are not client-executable. The public read RPC is SECURITY INVOKER and performs
no writes or reward evaluation. There are no client-supplied owner IDs, rewards,
costs or part counts.

An owner-scoped pending-session read lets the Focus target notice offer a safe
save retry. This reuses the existing reward RPC, requires verified auth and the
server reward flag, and only retries a pending canonical session. A failed read
is unavailable, never fake zero. The timer's clock, controls, layout, modes and
recovery behavior are unchanged. Only its current completion moment receives
an optional confirmed-part line. An exact recent server receipt corroborates
the one-shot browser animation hint; opening City or reloading cannot award.

## Validation and review limits

Run `npm run test:city-construction` for geometry, camera math, read-model parsing,
bilingual native controls, receipt validation and server-action tests.
`npm run test:db -- ..\work-cache\db-test\node_modules\@electric-sql\pglite\dist\index.js`
runs the real SQL chain in ephemeral PostgreSQL. Construction fixtures are
created before this migration is applied last, after the existing secure Focus
migration. Assertions cover preservation, eligible/early/discarded sessions,
frozen targets, replay, cap, owner isolation, grants, rollback and pure reads.
PGlite queues concurrent requests on a single connection: these tests do **not**
claim to be a multi-connection lock-contention test.

The reference preview could not be loaded in this execution environment. Browser
automation also fails during kernel startup. Geometry/rendered-markup tests are
not a substitute for actual WebGL/mobile visual QA. That review remains required:
desktop and 390px mobile, both locales/themes, touch/keyboard picking, repeated
selection without camera jitter, day/night, reduced motion, context-loss retry,
hidden-tab pause, network/console inspection and an authenticated local Focus →
part → City check.

Before any future rollout, apply this migration only to a dedicated local
Supabase instance first and configure the local app to that instance. Verify the
existing reward flag and complete the browser checks above. Do not point test
accounts or destructive fixtures at production. Hosted migration application,
production deployment and any production merge require a later separate task.
Without this migration, existing City and timer behavior remain usable and the
new construction read is unavailable; it does not pretend to save parts.

Completed automated validation: 37 application/auth tests, 88 progression tests,
17 UI/timer tests, 13 AI Planner tests, 3 PWA tests, 46 Companion tests and 14 new
City construction tests (218 total). The ephemeral PostgreSQL suite passed 976
assertions. TypeScript, ESLint, production build and `git diff --check` passed.
No hosted migration, deployment, Git push or production merge was performed.
