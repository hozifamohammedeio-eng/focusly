# Manual QA checklist (TEST Supabase project only)

**Never run this against production.** Use a separate Supabase project with email confirmation ON, and a `.env.local` (or Vercel preview environment) that points to it.

This checklist is for the **frozen City release**: the 3D City (migrations `city_construction_3d` and `living_city_memory`) is **not** applied and the flag `FOCUSLY_CITY_CONSTRUCTION` is **unset or `false`**. Only `study_continuity` is new in the database.

## Setup
1. Create or reuse a TEST Supabase project whose schema matches the hosted project. The repo's `supabase/migrations` cannot rebuild hosted on its own (seven hosted migrations have no SQL file), so load a **schema-only** copy of hosted into TEST. Never copy user data.
2. Apply **only** `20261010103000_study_continuity.sql` on top. Do **not** apply `20261009200746_city_construction_3d.sql` or `20261010104312_living_city_memory.sql`.
3. In `.env.local` set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SITE_URL=http://localhost:3000` from the TEST project. Confirm the URL is not your production one. Leave `FOCUSLY_CITY_CONSTRUCTION` unset.
4. `npm install`, then `npm run dev`, open `http://localhost:3000`.
5. Use two throwaway mailboxes (for example `+ar` and `+en` aliases). In the TEST project's Auth settings, Confirm email must be ON.

## 1. Sign up in Arabic
- [ ] Open `/signup`. Tap **العربية**: the page flips to RTL and the copy is Arabic.
- [ ] Submit the form with name, email, password. You land on "check your email" (Arabic).
- [ ] Open the confirmation email, click the link. You are signed in and taken to onboarding.
- [ ] Onboarding is in Arabic. Finish it keeping Arabic.
- [ ] Settings > Language shows Arabic. Reload: still Arabic. (This is the "onboarding saves the language" check.)

## 2. Sign up in English
- [ ] Sign out. In a private window open `/signup`, keep **English**, sign up with the second mailbox, confirm, finish onboarding.
- [ ] Settings > Language shows English. Reload: still English.
- [ ] In the TEST project, Table editor > `user_settings`: the `locale` column is `ar` for the first user and `en` for the second.

## 3. Full focus session
- [ ] Home > **Start Focus** (or Focus tab). The orb appears and counts down.
- [ ] The Focus page shows **no** "City progress is temporarily unavailable" notice above the timer, and no construction target picker.
- [ ] Pause, resume, then let a short session finish (or end it). A completion state appears.
- [ ] No building-part message appears (frozen). XP and coins still behave as before if rewards are enabled.
- [ ] Reload mid-session: the session is still running (continuity).
- [ ] Progress tab shows the focused minutes; the day bar fills.
- [ ] Check the numbers are Latin digits (0-9) in Arabic too.

## 4. Complete a task
- [ ] Tasks tab > add a task, tick it complete. It moves to done; Home counts update.
- [ ] Challenges tab: the daily tasks challenge progress moves (it may take a refresh).

## 5. City (frozen)
- [ ] City tab opens. **No 3D canvas** and no "build here next" or construction controls. This is expected.
- [ ] The fallback scene shows: the Streak Tower illustration in a raised card (its stage matches the Focus Tower level), the six-building map, and a details card beside the map (below it on phones).
- [ ] Selecting a building in the map updates the details card. Building names are the new ones (Resolve Lighthouse, Streak Tower, Continuity Library, Patience Lab, Grit Observatory, Perseverance Hall).
- [ ] After a completed focus session the City shows **no building-part award**. Existing level, coin and XP behavior is unchanged.
- [ ] The Graphics High/Light toggle is present; **no** City-specific options (preview, motion, city life) appear anywhere.
- [ ] Light and dark themes: the scene turns to a dusk palette in dark. Arabic is mirrored and numbers are Latin digits.

## 6. Theme, accent and quality
- [ ] Top bar moon/sun toggles light and dark; the choice survives a reload.
- [ ] Settings > Appearance: change the accent (Amber, which is the default and is stored as `violet`, Blue, Green, Orange). The primary button gradient, the active navigation text, the progress fills and the focus ring all follow the accent, and every text stays readable in light and dark.
- [ ] Settings > Display: **Reduce motion** on: background drift stops. **Graphics: Light**: the background glow and blur turn off. Reload: both are remembered on this device.
- [ ] Open the City after setting Graphics to Light: the fallback scene still renders.

## 7. Settings save (study_continuity only)
- [ ] Settings > Appearance and companion style: change background, density, response length, motivational messages and the proactive checkbox, then **Save**. It reports success (not "failed"). Reload: the values persist.
- [ ] The three City checkboxes (construction preview, preview growth, city life) are **not** shown.
- [ ] **Delete preferences and restore defaults** works.
- [ ] After a completed session, write a reflection note in the note editor on the finished-session screen of the Focus page and save it. It appears in the Statistics review list and survives a reload.

## 8. Old link
- [ ] Open `/app/more` while signed in: it redirects permanently (308) to `/app/statistics` (Me). While signed out it ends at sign-in.

## 9. Layout, languages, accessibility
- [ ] Phone width (390 px): no horizontal scroll on Home, Tasks, Planner, City, Me, Settings.
- [ ] Arabic layout is mirrored everywhere above.
- [ ] Tab through the dock and a form: a clear focus ring is visible.

## 10. Logout
- [ ] Settings > Security > Sign out. You land on the public page. Opening `/app` redirects to sign in.
- [ ] Sign back in with the same account: language, theme and data are intact.

Record anything that fails with the page URL, the language and theme, and a screenshot.

---

# Release notes: frozen City release

**What ships:** the new visual identity on the existing site, with the current reward and City behavior unchanged. The 3D City is frozen (code present, switched off), and the Papercut fallback City is restyled. The live site builds from branch `focusly-2`, which is an ancestor of this branch, so a fast-forward is possible and no merge is needed.

**Database plan (study_continuity only):**
1. Test first on a TEST project (see Setup). Production is never used for testing.
2. Back up hosted before applying (dashboard backup or point-in-time recovery, plus a logical dump).
3. Apply `20261010103000_study_continuity` alone, through the authenticated Supabase migration tool, one file. Do not use `supabase db push` (hosted versions differ from the local filenames; see `supabase/reconciliation/README.md`).
4. Do **not** apply `city_construction_3d` or `living_city_memory`. They add triggers on `focus_sessions` and `progression_reward_events` and stay frozen.
5. Rollback is dropping the two new tables (`study_reflections`, `study_experience_preferences`); export them first because that removes user notes and preferences. The app tolerates their absence.

**Flag:** `FOCUSLY_CITY_CONSTRUCTION` (server-only, default off). Only the exact value `true` enables the 3D City. Leave it unset or `false` for this release.

**Vercel preview environment variables.** The TEST project is the only target for a preview. Use TEST values and never production values:

| Variable | Value for a preview |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | the TEST project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the TEST project publishable key |
| `SITE_URL` | the preview deployment's own origin (for example `https://<preview>.vercel.app`) |
| `FOCUSLY2_REWARDS_ENABLED` | `true` only if the TEST database has the Focusly 2 reward functions; otherwise `false` |
| `GEMINI_API_KEY` | a TEST or throwaway key, never the production one |
| `FOCUSLY_AI_PLANNER_MODEL` | optional, same as production |
| `FOCUSLY_CITY_CONSTRUCTION` | leave unset or `false` |

**TEST Supabase Auth settings must allow the preview URL.** In the TEST project's Auth URL configuration, set **Site URL** to the preview origin and add it to **Redirect URLs**. Sign-up confirmation links go to `${SITE_URL}/auth/confirm` and password-reset links go to `${SITE_URL}/auth/callback?flow=recovery` (see `src/features/auth/actions.ts`), so both paths must be allowed (a pattern such as `https://<preview>.vercel.app/**` works). If the preview URL is missing from this list, sign-up confirmation and password reset fail even though the app is correct. The exact dashboard wording may differ by Supabase version.

## Rebrand (Tactile identity)

- [ ] The logo everywhere is the amber focus ring with a gap and a centre dot (rail, sign-in, onboarding, landing header, confirmation screen). There is no mint, sky or purple mark, no "f." badge and no "focusly." text wordmark.
- [ ] The browser tab shows the amber mark on a dark square (favicon), and the installed app icon and splash use the dark `#171a20` background.
- [ ] Settings no longer offers "Glass opacity". Accounts that saved it before still open Settings without errors.
- [ ] The accent list reads Amber, Blue, Green, Orange. An account that stored the old value renders amber.
