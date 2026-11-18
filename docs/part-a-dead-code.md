# Part A dead code: proposal (nothing deleted yet)

Sizes are bytes on disk. "Importers" is a repo-wide search of `src/` and `tests/`, excluding the gitignored backup files.

## Safe to delete together (the old sidebar shell)

| File | Size | Importers |
|---|---|---|
| `src/features/planning/shell.tsx` | 9,123 | none (the new `AppShell` replaced it) |
| `src/features/theme/quick-theme-switcher.tsx` | 5,238 | only `planning/shell.tsx` |
| `src/features/i18n/auth-locale-toggle.tsx` | 1,245 | only `planning/shell.tsx` |
| `src/features/focus/more.tsx` | 1,724 | none (the `/app/more` route was removed in Step 8) |
| `src/features/planning/fix-liquid-nav-text.cjs` | 1,977 | one-off script, not run by any npm script |

## Not dead yet: needs a replacement first

`src/features/planning/planner-navigation.module.css` (formerly `liquid-navigation.module.css`) (5,661 bytes) has no app importer, but it is still used by:

- `src/app/qa/preview.tsx` (the older `/qa` demo pages: sidebar, group buttons, logo styles), and
- `tests/navigation-focus-ui.test.ts` (asserts the drawer width and a reduced-motion rule in that file).

Deleting it means either porting those `/qa` demo pages to the new shell or deleting them, and rewriting that one test assertion. I recommend deleting the old `/qa` demo pages (they are superseded by the fixture pages under `src/app/qa/*`), then deleting the CSS and the test assertion.

## Gitignored backup files (not in the repo, local disk only)

44 files, about 1.29 MB: `src/app/globals.before-*.css` (5 files, 284 KB), `src/features/planning/*.before-*` and `*.bak`, `*.bak` elsewhere (814 KB in total across `.bak`). They are ignored by `.gitignore` (`**/*.bak`) or otherwise untracked, so they do not affect the repo, but they clutter search results. Safe to delete locally after you confirm you do not need them.

## Not changed

Nothing above has been deleted. Reply "approve" (all, or a subset) and I will delete, run typecheck, lint, all test suites and the build, and commit.
