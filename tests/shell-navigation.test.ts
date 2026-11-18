import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { activeDock, dockItems, meActive, meRoutes, tabGroups } from "../src/components/shell/navigation";
import { navigationGroups } from "../src/features/planning/navigation-model";

const routeFile = (route: string) => new URL(`../src/app${route}/page.tsx`, import.meta.url);

test("the dock has the five destinations in order, each a real route", () => {
  assert.deepEqual(dockItems.map((item) => item.key), ["home", "tasks", "focus", "planner", "city"]);
  for (const item of dockItems) assert.ok(existsSync(routeFile(item.href)), `${item.href} has a page`);
  assert.equal(dockItems[2]!.key, "focus", "Focus is the centre item");
});

test("secondary screens keep their parent dock item lit", () => {
  assert.equal(activeDock("/app"), "home");
  assert.equal(activeDock("/app/subjects"), "tasks");
  assert.equal(activeDock("/app/tasks"), "tasks");
  assert.equal(activeDock("/app/calendar"), "planner");
  assert.equal(activeDock("/app/schedule"), "planner");
  assert.equal(activeDock("/app/city"), "city");
  assert.equal(activeDock("/app/statistics"), null);
  assert.equal(meActive("/app/statistics"), true);
  assert.equal(meActive("/app/focus"), false);
});

test("every route from the previous sidebar is still reachable after the redesign", () => {
  const old = ["/app", ...navigationGroups.flatMap((group) => group.pages.map((page) => page.url)), "/app/profile", "/app/settings"];
  const dockOwned = new Set(dockItems.flatMap((item) => [...item.owns]));
  const me = new Set<string>(meRoutes);
  const shell = readFileSync(new URL("../src/components/shell/app-shell.tsx", import.meta.url), "utf8");
  const workspace = readFileSync(new URL("../src/features/planning/workspace.tsx", import.meta.url), "utf8");
  for (const route of old) {
    const viaDockOrMe = dockOwned.has(route) || me.has(route);
    const viaShellLink = shell.includes(`href="${route}"`);
    const viaTabs = [...tabGroups.tasks, ...tabGroups.planner, ...tabGroups.me].some((tab) => tab.href === route);
    const viaWorkspace = workspace.includes(`href="${route}"`);
    assert.ok(viaDockOrMe || viaShellLink || viaTabs || viaWorkspace, `${route} is reachable`);
  }
  // The interim /app/more bridge is gone: every route is reached through the dock, the section tabs, Me or Settings.
  assert.ok(!shell.includes("/app/more"));
  assert.ok(!existsSync(routeFile("/app/more")));
  assert.ok(shell.includes('href="/app/settings"'));
});

test("icon-only controls in the shell have accessible names", () => {
  const shell = readFileSync(new URL("../src/components/shell/app-shell.tsx", import.meta.url), "utf8");
  for (const needle of ["t.assistant", "t.settings", "t.me", "t.logo", "t.dock"]) assert.ok(shell.includes(`aria-label={${needle}}`), `aria-label for ${needle}`);
  assert.ok(shell.includes("aria-current"));
});

test("Tasks & Subjects and Planner screens are linked by section tabs on the real routes", () => {
  const tasks = readFileSync(new URL("../src/app/app/tasks/page.tsx", import.meta.url), "utf8");
  const subjects = readFileSync(new URL("../src/app/app/subjects/page.tsx", import.meta.url), "utf8");
  assert.ok(tasks.includes('<SectionTabs group="tasks" />') && subjects.includes('<SectionTabs group="tasks" />'));
  assert.deepEqual(tabGroups.tasks.map((t) => t.href), ["/app/tasks", "/app/subjects"]);
  assert.deepEqual(tabGroups.planner.map((t) => t.href), ["/app/planner", "/app/calendar", "/app/schedule"]);
  for (const tab of [...tabGroups.tasks, ...tabGroups.planner]) assert.ok(existsSync(routeFile(tab.href)), tab.href);
});

test("Me groups progress, challenges, achievements and profile; the avatar opens it", () => {
  assert.deepEqual(tabGroups.me.map((t) => t.href), ["/app/statistics", "/app/challenges", "/app/achievements", "/app/profile"]);
  for (const tab of tabGroups.me) assert.ok(existsSync(routeFile(tab.href)), tab.href);
  const shell = readFileSync(new URL("../src/components/shell/app-shell.tsx", import.meta.url), "utf8");
  assert.ok(shell.includes('href="/app/statistics" className={styles.avatar}'));
  for (const page of ["statistics", "challenges", "achievements", "profile"]) {
    assert.ok(readFileSync(new URL(`../src/app/app/${page}/page.tsx`, import.meta.url), "utf8").includes('<SectionTabs group="me" />'), page);
  }
});

test("Settings holds logout, language, theme and the on-device display options", () => {
  const settings = readFileSync(new URL("../src/features/profile/profile-ui.tsx", import.meta.url), "utf8");
  const panel = settings.slice(settings.indexOf("export function SettingsPanel"));
  for (const piece of ["<LogoutButton />", "<LanguageSettings", "<AppearanceSettings />", "<DisplaySettings />"]) assert.ok(panel.includes(piece), piece);
  const display = readFileSync(new URL("../src/components/shell/display-settings.tsx", import.meta.url), "utf8");
  assert.ok(display.includes("focusly-motion") && !display.includes("GraphicsToggle"), "the blur-era graphics switch is gone");
});

test("Welcome and sign-in offer a language choice that does not touch the database", () => {
  const form = readFileSync(new URL("../src/features/auth/auth-form.tsx", import.meta.url), "utf8");
  assert.ok(form.includes("<LanguageChoice />") && form.includes("FocuslyLogo"));
  const choice = readFileSync(new URL("../src/features/auth/language-choice.tsx", import.meta.url), "utf8");
  assert.ok(choice.includes("setLocale(\"ar\")") && choice.includes("setLocale(\"en\")"));
  assert.ok(!choice.includes("mutate(") && !choice.includes("supabase"), "guests have no account to write to");
});

test("the saved accent re-derives the whole accent set (gradient, button text, accent text) in the Tactile tokens", () => {
  const tokens = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");
  for (const accent of ["violet", "blue", "green", "orange"]) {
    const rule = new RegExp(`:root\\[data-accent="${accent}"\\] \\{([^}]*)\\}`).exec(tokens);
    assert.ok(rule, accent);
    for (const name of ["--fx-accent-a", "--fx-accent-b", "--fx-accent-ink", "--fx-at-light", "--fx-at-dark", "--fx-decor"]) assert.ok(rule![1]!.includes(`${name}:`), `${accent} ${name}`);
  }
  const app = readFileSync(new URL("../src/styles/tactile-app.css", import.meta.url), "utf8");
  assert.match(app, /\.focusly-button\.button-primary \{[^}]*background: var\(--fx-accent-fill\)/, "the primary button follows the accent gradient");
  assert.match(app, /outline: 2px solid var\(--fx-accent-text\)/, "the focus ring follows the accent");
});

test("Tactile shell: a docked rail on desktop, a flush bottom bar on phones, and content that is never hidden behind it", () => {
  const css = readFileSync(new URL("../src/components/shell/app-shell.module.css", import.meta.url), "utf8");
  assert.match(css, /\.dock \{[^}]*position: fixed;[^}]*inset-block: 0;[^}]*inset-inline-start: 0;[^}]*inline-size: var\(--fx-rail-width\)/, "desktop: docked rail, on the right in RTL through logical properties");
  assert.match(css, /--fx-rail-width/);
  assert.match(css, /@media \(max-width: 768px\) \{[\s\S]*\.dock \{[^}]*inset-block: auto 0;[^}]*inset-inline: 0;[^}]*block-size: calc\(var\(--fx-bottom-bar\) \+ env\(safe-area-inset-bottom/, "phone: bottom bar flush with the screen edge");
  assert.match(css, /\.content \{ padding-block-end: calc\(var\(--fx-bottom-bar\) \+ env\(safe-area-inset-bottom, 0px\) \+ var\(--fx-space-6\)\); \}/, "bottom padding clears the bar");
  assert.doesNotMatch(css, /(margin|padding|inset)-(left|right)\s*:|(^|[;{\s])(left|right)\s*:/m, "no physical directions");
  const tokens = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");
  assert.match(tokens, /--fx-rail-width: 112px;/);
  assert.match(tokens, /--fx-bottom-bar: 92px;/);
});

test("the header carries a greeting and at most three stat pills, a More menu and the avatar; the other actions live in the menu", () => {
  const shell = readFileSync(new URL("../src/components/shell/app-shell.tsx", import.meta.url), "utf8");
  const header = shell.slice(shell.indexOf("<header"), shell.indexOf("</header>"));
  assert.equal((header.match(/styles\.chip\b/g) ?? []).length, 3, "level, coins, streak");
  assert.ok(header.includes("t.more") && header.includes("styles.avatar"));
  const menu = header.slice(header.indexOf('id="shell-more-menu"'));
  for (const needle of ["t.assistant", "<ThemeToggle menuItem />", 'href="/app/settings"']) assert.ok(menu.includes(needle), `${needle} is reachable from the menu`);
  assert.ok(!header.slice(0, header.indexOf('id="shell-more-menu"')).includes("<ThemeToggle"), "no theme button in the primary row");
});

test("the study companion starts collapsed and never opens by itself or remembers an automatic opening", () => {
  const host = readFileSync(new URL("../src/features/study-companion/host.tsx", import.meta.url), "utf8");
  assert.ok(!host.includes("shouldAutoOpen") && !host.includes("automaticGreeting") && !host.includes("focusly-companion-greeted"));
  const opens = [...host.matchAll(/setOpen\(true\)/g)].length;
  assert.equal(opens, 2, "only the 'open' event and the launcher button open the panel");
  const css = readFileSync(new URL("../src/features/study-companion/companion.module.css", import.meta.url), "utf8");
  assert.match(css, /\.host \{ position: fixed; inset-inline-start:/, "bottom inline-start corner");
  assert.match(css, /@media \(max-width: 768px\) \{ \.host \{[^}]*inset-block-end: calc\(var\(--fx-bottom-bar, 92px\)/, "clear of the phone bottom bar");
});
