# Study continuity — local review

This work extends the uncommitted construction City work on
`focusly-city-3d`, based on `612834a2bb9a43befcfbd2e5077d2201b9b6c66d`.
No hosted migration, deployment, authentication configuration change or live
provider request was performed.

## Canonical context

Task dates remain calendar dates in the saved timezone. Shared classification
and ranking distinguish completed, today, overdue and upcoming tasks. Owner
queries retain older overdue work instead of hiding it behind a week filter.
Dashboard suggestions link to an owned unfinished task in Focus. Visibility,
connection, midnight and owner-scoped cross-tab events refresh server context.
These events contain no credentials or task contents.

## Reflection and personal preferences

`20261010103000_study_continuity.sql` adds two owner-scoped RLS tables only:
`study_reflections` and `study_experience_preferences`. Reflection writes require
a canonical completed session owned by the authenticated user. Task and subject
relationships come from that session, never client-supplied ownership fields.
There are no reward functions or triggers in this migration.

Notes and self-assessments are optional and never gate rewards. Latest explicit
assessment determines the review list; time and XP do not imply understanding.
Reviewing a completed task starts subject/general Focus without reopening it.
Appearance and companion preferences support preview, explicit save and reset;
reset removes only the new preference row, preserving existing theme/accent.

Drafts remain in component memory on failure. No offline write queue, local
reward, sensitive-response cache or full offline capability is introduced.
Explicit retry and canonical server recovery remain required after reconnect.
Account-keyed providers discard drafts/context when the owner changes.

## Companion and presentation

Current snapshots override historical conversation context. Planning mutations
require review; relative dates are frozen before approval. Response length,
motivation and proactive-message preferences are configurable. Long titles and
messages remain accessible. New encouragement uses confirmed activity and never
claims objective mastery. Timer geometry, timing and authoritative receipt rules
remain unchanged.

## Verification and release gates

Local suites cover application, progression, UI, AI planner, PWA, construction,
companion and study continuity. The ephemeral PGlite database suite reports 1002
assertions, including ownership, anonymous denial, canonical completed-session
writes, idempotent reflection saves and unchanged reward/City data. PGlite is
not hosted Supabase and its queued concurrency is not multi-connection stress.

Browser tooling was unavailable in this execution environment. Static rendering
and automated tests do not establish actual 390px/tablet/desktop, Arabic RTL,
200% zoom, keyboard focus, reduced motion, WebGL smoothness or console health.
Before release, apply the reviewed migrations to an isolated local Supabase
instance and perform authenticated browser QA, including midnight/DST,
cross-tab refresh, account switching, interrupted saves and canonical reconnect
recovery. Review the construction migration separately. Neither migration has
been applied to hosted Supabase by this task.


See [actual verification and pending manual gates](study-continuity-qa.md). Full
local Supabase is blocked by a missing Docker-compatible runtime; browser tooling
is blocked by Windows sandbox/kernel setup errors. No authenticated QA passed.


Living City extends this work with shared Focus next-part preview, trusted
building stories and optional full-City life. See the current QA report for
261 test results, 1028 PGlite assertions and the still-pending real service and
browser gates. The new local-only migration is 20261010104312_living_city_memory.sql.
