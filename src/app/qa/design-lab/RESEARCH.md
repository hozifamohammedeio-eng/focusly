# Design Lab V2 — research and review boundary

This is a development-only synthetic prototype. Nothing here represents account
data, saved sessions, real rewards, or a replacement for the application City.

## Actual research performed

- Read installed `design`, `design-system` (including token-architecture), and
  `ui-ux-pro-max` guidance. Read UX dataset entries on motion timing, reduced
  motion, contrast, and line height. Python search remains unavailable in this
  execution environment; no generated design-system search result is claimed.
- shadcn MCP `search_items_in_registries` returned `@shadcn/tabs` and
  `@shadcn/tabs-demo`. Actual example retrieval returned:
  - `registry/new-york-v4/examples/tabs-demo.tsx`
  - `registry/new-york-v4/examples/dialog-demo.tsx`
  - `registry/new-york-v4/examples/button-demo.tsx`
- Earlier V1 research returned `@shadcn/dashboard-01` and `card-demo`.
- No 21st.dev tool is exposed in this Codex Desktop session. Therefore a real
  21st.dev call could not be dispatched; no component names/results are invented.

References: https://ui.shadcn.com/docs/components/tabs,
https://ui.shadcn.com/docs/components/dialog,
https://ui.shadcn.com/docs/components/button.

## Applied decisions (our implementation, not copied library code)

- Primitive palette → semantic themes → component/motion tokens.
- shadcn's explicit control labels, grouped controls and title/description/action
  anatomy informed task filtering and details. Filters are native pressed buttons,
  not falsely labeled ARIA tabs; the details overlay uses native HTML dialog
  focus containment, Escape and focus return. No Radix dependency was installed.
- Forma-inspired hierarchy: restrained editorial titles, compact metadata,
  generous but bounded section spacing. This is a user-approved direction, not
  a claim that a Forma template was fetched.
- Bento analytics: uneven Dashboard/Progress columns, concise metrics and labeled
  charts. Subject cards use explicit counts and native progress elements.
- Motion: 160ms interaction feedback, 240ms content entrance; persistent shell is
  not reanimated. Reduced-motion disables both transitions and animations.
- Arabic uses the existing Arabic font with generous line height, logical
  spacing, and isolated LTR timer digits. No global style changes.
- Contribution Skyline and the real City remain deferred.

## Request for the connected Codex CLI session

“Use the connected 21st.dev MCP to search for editorial productivity dashboards,
compact RTL-capable sidebars, task filters, subject progress cards and restrained
page transitions. Return up to five actual component names, canonical references,
dependencies, accessibility notes and useful patterns for Deep Ocean & Warm Cream.
Research only: do not install packages or modify Focusly.”

## Manual browser review (not yet verified)

Run the existing isolated launcher manually, then open `/qa/design-lab`.
The existing development/unconfigured guard must pass; a 404 must be diagnosed,
not bypassed. Test all sidebar destinations and direct URLs, then Back/Forward.
Switch Arabic and Dark; ensure selections persist through client navigation.
At 390px open/close Menu and inspect wrapping, horizontal overflow and dialogs.
Filter tasks, open a task, use Escape, and verify focus returns to its trigger.
Toggle a task and verify the Dashboard/Progress sample completion counts update.
Start the local Focus preview, navigate away/back, pause/resume/reset; reload must
clear demo state. This is not a real Focus session or reward test.
Check empty/loading states, keyboard focus, reduced motion and console/network.
Only local Next route/assets requests are expected; no Auth, Supabase or AI calls.

Automated rendering/model checks do not establish browser history behavior,
computed 390px layout, dialog focus behavior, Web performance, or visual polish.

## V3 refinement — 17 October 2026

Audit before editing: three equally boxed metrics competed with the primary task;
the dashboard's nearly equal columns flattened hierarchy; several chart/subject
labels were 10–11px; task metadata was one undifferentiated line; the checkbox's
visible box did not have a wrapping 44px label target. Navigation needed tighter
icon alignment and separation of Settings. These are code-level findings, not
claims from rendered screenshots.

Research actually performed:
- Read installed UI UX Pro Max, design, design-system states/variants, and
  ui-styling guidance. Retained semantic contrast, logical RTL spacing, 44px
  interaction targets and reduced motion. No skill package installed.
- shadcn MCP: badge-demo returned new-york-v4 badge variants and numeric badges.
  Used compact priority/count treatment; no registry code installed.
- 21st CLI read-only research initially failed at app-server initialization with
  Access denied / state_5.sqlite unavailable. Later the actual 21st MCP became
  accessible: search `dashboard sidebar task progress cards` returned:
  - ProjectProgressCard, ruixen.ui, 8698:
    https://21st.dev/@ruixen.ui/components/project-progress-card
  - Progress Card, lavikatiyar, 7793:
    https://21st.dev/@lavikatiyar/components/progress-card
  - App Dashboard Layout, shadcnstore, 28770:
    https://21st.dev/@shadcnstore/components/app-1
  - Skills Progress Dashboard, shadcnspace, 19138:
    https://21st.dev/@shadcnspace/components/progress-03
  Metadata/descriptions only; no paid code retrieval, installation or copied
  motion dependency. Selected ideas: explicit progress labels, primary next
  action, restrained secondary statistics. Linear/Raycast/Notion are user-given
  craftsmanship references; their websites were not inspected.

Implementation: unified daily-summary strip, asymmetric primary-task/weekly
composition, softer weekly surface, separated subject rows and editorial upcoming
list. Task filters have local counts; metadata wraps independently; completion
labels have 44px targets. Smaller heading cap, more readable secondary labels,
14px surfaces and 8px controls. Existing bilingual fonts/palette retained. Shell
persists; only page content enters (240ms, 3px); interactions use 160ms and honor
reduced motion. No real timer logic or provider state was changed.

Browser QA remains pending. The current browser inventory has no local preview
open; earlier localhost access was rejected by browser URL policy. No alternate
surface was used to bypass that restriction. No local server was launched here.
Manually start the existing isolated launcher and review:
http://127.0.0.1:3000/qa/design-lab
http://127.0.0.1:3000/qa/design-lab/tasks
Use 1440px and 390px, English/Arabic, Light/Dark (all eight combinations). Check
menu, filter/search, checkbox, dialog/Escape/focus return, empty/loading fixtures,
Back/Forward and no overflow. Read actual computed spacing and contrast; automated
render tests cannot prove professional visual quality. Stop for visual approval.
