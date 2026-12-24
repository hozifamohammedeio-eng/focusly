import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { activeDock, dockItems, meActive, meRoutes, pageGroups, tabGroups } from "../src/components/shell/navigation";
import { navigationGroups } from "../src/features/planning/navigation-model";

const source = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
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
  const shell = source("components/shell/app-shell.tsx") + source("components/shell/pages-sheet.tsx");
  const workspace = readFileSync(new URL("../src/features/planning/workspace.tsx", import.meta.url), "utf8");
  for (const route of old) {
    const viaDockOrMe = dockOwned.has(route) || me.has(route);
    const viaShellLink = shell.includes(`href="${route}"`);
    const viaTabs = [...tabGroups.tasks, ...tabGroups.planner, ...tabGroups.me].some((tab) => tab.href === route);
    const viaWorkspace = workspace.includes(`href="${route}"`);
    assert.ok(viaDockOrMe || viaShellLink || viaTabs || viaWorkspace, `${route} is reachable`);
  }
  // "All pages" alone reaches every one of them, each listed once.
  const listed = [...pageGroups.flatMap((group) => group.pages.map((page) => page.href)), "/app/profile", "/app/settings"];
  assert.deepEqual([...listed].sort(), [...new Set(old)].sort());
  for (const route of listed) assert.ok(existsSync(routeFile(route)), route);
  // The interim /app/more bridge is gone: every route is reached through the dock, the section tabs, Me or Settings.
  assert.ok(!shell.includes("/app/more"));
  assert.ok(!existsSync(routeFile("/app/more")));
  assert.ok(shell.includes('href="/app/settings"'));
});

test("icon-only controls in the shell have accessible names", () => {
  const shell = source("components/shell/app-shell.tsx"), sheet = source("components/shell/pages-sheet.tsx");
  for (const needle of ["t.logo", "t.dock", "t.allPages"]) assert.ok(shell.includes(`aria-label={${needle}}`), `aria-label for ${needle}`);
  for (const needle of ["t.assistant", "t.settings", "t.close"]) assert.ok(sheet.includes(`aria-label={${needle}}`), `aria-label for ${needle}`);
  assert.match(shell, /aria-label=\{\[t\.me, [^\n]*t\.streak[^\n]*t\.coins/, "the stats link names the page and both numbers");
  assert.ok(shell.includes("aria-current") && sheet.includes("aria-current"));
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
  assert.match(shell, /<Link href="\/app\/statistics"[^>]*>[\s\S]*?styles\.avatar[\s\S]*?<\/Link>/);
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
  const frame = readFileSync(new URL("../src/features/auth/auth-frame.tsx", import.meta.url), "utf8");
  assert.ok(form.includes("<AuthFrame ") && frame.includes("<LanguageChoice />") && frame.includes("<Logo "));
  const choice = readFileSync(new URL("../src/features/auth/language-choice.tsx", import.meta.url), "utf8");
  assert.ok(choice.includes("setLocale(\"ar\")") && choice.includes("setLocale(\"en\")"));
  assert.ok(!choice.includes("mutate(") && !choice.includes("supabase"), "guests have no account to write to");
});

test("the saved accent re-derives the whole liquid (fill, text on it, accent text, drop) in the tokens", () => {
  const tokens = source("styles/tokens.css");
  for (const accent of ["violet", "blue", "green", "orange"]) {
    const rule = new RegExp(`:root\\[data-accent="${accent}"\\][^{}]*\\{([^}]*)\\}`).exec(tokens);
    assert.ok(rule, accent);
    for (const name of ["--fx-at-light", "--fx-at-dark", "--fx-on-dark", "--fx-liq", "--fx-liq2", "--fx-glow", "--fx-drop"]) assert.ok(rule![1]!.includes(`${name}:`), `${accent} ${name}`);
  }
  assert.match(source("styles/liquid.css"), /\.focusly-button\.button-primary \{[^}]*background: [^;]*var\(--fx-accent-fill\)/, "the primary button follows the accent");
  assert.match(source("styles/tactile-app.css"), /outline: 2px solid var\(--fx-accent-text\)/, "the focus ring follows the accent");
});

test("Liquid shell: a floating bar at the bottom, at the top on wide screens, and content that is never hidden behind it", () => {
  const css = source("components/shell/app-shell.module.css");
  assert.match(css, /\n\.dock \{[^}]*position: fixed;[^}]*inset-block-end: calc\(16px \+ env\(safe-area-inset-bottom, 0px\)\);[^}]*inset-inline: 16px 94px;[^}]*max-inline-size: 480px;/, "beside the assistant, mirrored in RTL through logical properties");
  assert.match(css, /@media \(min-width: 1024px\), \(min-width: 680px\) and \(orientation: landscape\) \{\s*\.dock \{ inset-inline: 16px; inset-block: 12px auto; \}/, "wide screens: top centre");
  assert.match(css, /\.content \{[^}]*padding-block: var\(--fx-topbar-height\) calc\(var\(--fx-bottom-bar\) \+ env\(safe-area-inset-bottom, 0px\) \+ var\(--fx-space-6\)\);/, "padding clears the header and the bar");
  assert.match(css, /\.topbar::before \{[^}]*linear-gradient\(180deg, var\(--fx-bg\) 80%, transparent\)/, "the page is out of sight behind the header");
  assert.match(css, /\.floor \{[^}]*block-size: calc\(112px \+ env\(safe-area-inset-bottom, 0px\)\)/, "and behind the bar and the assistant's button");
  assert.match(css, /\.content \{ padding-inline: clamp\(0px, 84px - \(100vw - var\(--fx-content-max\) - 96px\) \/ 2, 84px\); \}/, "on wide screens the button stands beside the page");
  assert.match(css, /data-scrolled="1"[^{]*\.topbar:not\(:focus-within\)/, "keyboard focus always brings the header back");
  assert.doesNotMatch(css, /(margin|padding|inset)-(left|right)\s*:|(^|[;{\s])(left|right)\s*:/m, "no physical directions");
  const tokens = source("styles/tokens.css");
  assert.match(tokens, /--fx-bottom-bar: 100px;/, "16px gap + 68px bar + 16px");
  assert.match(tokens, /@media \(min-width: 1024px\), \(min-width: 680px\) and \(orientation: landscape\) \{\s*:root \{ --fx-bottom-bar: 0px;/);
});

test("the header carries the streak, the coins and the avatar in one link, and one menu button; everything else is in \"All pages\"", () => {
  const shell = source("components/shell/app-shell.tsx"), sheet = source("components/shell/pages-sheet.tsx");
  const header = shell.slice(shell.indexOf("<header"), shell.indexOf("</header>"));
  assert.equal((header.match(/styles\.stat\b/g) ?? []).length, 2, "streak, coins");
  assert.equal((header.match(/<button/g) ?? []).length, 1);
  assert.ok(header.includes("styles.avatar") && header.includes("setOpenAt(path)"));
  for (const needle of ["t.assistant", "<LightSwitch />", 'href="/app/settings"', 'href="/app/profile"', "t.level", "pageGroups.map"]) assert.ok(sheet.includes(needle), `${needle} is reachable from the sheet`);
  assert.ok(!header.includes("LightSwitch"), "no light switch in the primary row");
  assert.ok(sheet.includes("showModal()") && sheet.includes("onCancel") && sheet.includes("opener.focus("), "modal: Escape closes it and focus returns");
});

test("the study companion starts collapsed and never opens by itself or remembers an automatic opening", () => {
  const host = readFileSync(new URL("../src/features/study-companion/host.tsx", import.meta.url), "utf8");
  assert.ok(!host.includes("shouldAutoOpen") && !host.includes("automaticGreeting") && !host.includes("focusly-companion-greeted"));
  const opens = [...host.matchAll(/setOpen\(true\)/g)].length;
  assert.equal(opens, 2, "only the 'open' event and the launcher button open the panel");
  const css = readFileSync(new URL("../src/features/study-companion/companion.module.css", import.meta.url), "utf8");
  assert.match(css, /\n\.host \{ position: fixed; inset-inline-end: 16px; inset-block-end: calc\(16px \+ env\(safe-area-inset-bottom, 0px\)\);/, "bottom corner, at the end side of the bar");
  assert.match(css, /\.bubble \{[^}]*inline-size: 68px;/, "16 + 68 stays inside the 94px the bar leaves free");
});
test("what the keyboard reaches is never hidden, at any zoom", () => {
  const shell = source("components/shell/app-shell.module.css"), globals = source("app/globals.css"), planning = source("features/planning/planning.module.css");
  assert.match(shell, /:global\(html\):has\(\.root\) \{ scroll-padding-block: var\(--fx-topbar-height\) calc\(var\(--fx-dock-clearance\)/);
  assert.match(globals, /\.skip-link \{\s*position: fixed;/);
  assert.match(planning, /\.headText \{[^}]*min-inline-size: min-content;/);
});
test("on a wide screen the city starts below the bar, in one frame with its label and its line", () => {
  const css = source("features/city3d/city3d.module.css"), shell = source("components/shell/app-shell.module.css");
  assert.match(css, /@supports \(-webkit-box-reflect: above\) \{\s*@media \(min-width: 1024px\) and \(min-height: 600px\)[^{]*\{\s*\.view, \.lead \{ inset-block-start: 64px; block-size: calc\(100% - 64px\); \}\s*\.view \{ -webkit-box-reflect: above; \}\s*\.tip\.tip, \[dir="rtl"\] \.tip\.tip \{ inset-block-start: 64px; \}/);
  assert.match(shell, /:has\(\[data-city-full\]\[data-sky="day"\]\)\) \.logo > span \{ color: #0d1514 !important; \}/);
});
