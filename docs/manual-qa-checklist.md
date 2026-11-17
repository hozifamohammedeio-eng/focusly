# Manual QA checklist (TEST Supabase project only)

**Never run this against production.** Use a separate Supabase project with email confirmation ON, and a `.env.local` that points to it.

## Setup
1. Create or reuse a TEST Supabase project. Apply the migrations in `supabase/migrations` in order.
2. In `.env.local` set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SITE_URL=http://localhost:3000` from the TEST project. Confirm the URL is not your production one.
3. `npm install`, then `npm run dev`, open `http://localhost:3000`.
4. Use two throwaway mailboxes (for example `+ar` and `+en` aliases). Check the TEST project's Auth settings: Confirm email must be ON.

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
- [ ] Pause, resume, then let a short session finish (or end it). A completion state appears.
- [ ] Reload mid-session: the session is still running (continuity).
- [ ] Progress tab shows the focused minutes; the day bar fills.
- [ ] Check the numbers are Latin digits (0-9) in Arabic too.

## 4. Complete a task
- [ ] Tasks tab > add a task, tick it complete. It moves to done; Home counts update.
- [ ] Challenges tab: the daily tasks challenge progress moves (it may take a refresh).

## 5. City
- [ ] City tab opens. The 3D scene loads (or the 2D fallback explains why not).
- [ ] The building list shows the new names (Resolve Lighthouse, Streak Tower, ...).
- [ ] After a completed focus session, a building part or growth shows when you return to the City.

## 6. Theme, accent and quality
- [ ] Top bar moon/sun toggles light and dark; the choice survives a reload.
- [ ] Settings > Appearance: change the accent (violet, blue, green, orange). Only the soft background glow and the AI Planner icon chip change. Buttons stay mint.
- [ ] Settings > Display: **Reduce motion** on: background drift stops. **Graphics: Light**: the background glow and blur turn off. Reload: both are remembered on this device.
- [ ] Open the City after setting Graphics to Light: scene still works.

## 7. Layout, languages, accessibility
- [ ] Phone width (390 px): no horizontal scroll on Home, Tasks, Planner, City, Me, Settings.
- [ ] Arabic layout is mirrored everywhere above.
- [ ] Tab through the dock and a form: a clear focus ring is visible.

## 8. Logout
- [ ] Settings > Security > Sign out. You land on the public page. Opening `/app` redirects to sign in.
- [ ] Sign back in with the same account: language, theme and data are intact.

Record anything that fails with the page URL, the language and theme, and a screenshot.
