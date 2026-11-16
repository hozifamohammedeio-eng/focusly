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
  const more = readFileSync(new URL("../src/features/focus/more.tsx", import.meta.url), "utf8");
  const workspace = readFileSync(new URL("../src/features/planning/workspace.tsx", import.meta.url), "utf8");
  for (const route of old) {
    const key = route.replace("/app/", "");
    const viaDockOrMe = dockOwned.has(route) || me.has(route);
    const viaShellLink = shell.includes(`href="${route}"`);
    const viaMore = more.includes(`"${key}"`) || more.includes(`href="${route}"`);
    const viaWorkspace = workspace.includes(`href="${route}"`);
    assert.ok(viaDockOrMe || viaShellLink || viaMore || viaWorkspace, `${route} is reachable`);
  }
  // Interim bridge until the Me and Settings steps: the shell links to the existing /app/more list.
  assert.ok(shell.includes('href="/app/more"'));
  assert.ok(existsSync(routeFile("/app/more")));
});

test("icon-only controls in the shell have accessible names", () => {
  const shell = readFileSync(new URL("../src/components/shell/app-shell.tsx", import.meta.url), "utf8");
  for (const needle of ["t.assistant", "t.allPages", "t.settings", "t.me", "t.logo", "t.dock"]) assert.ok(shell.includes(`aria-label={${needle}}`), `aria-label for ${needle}`);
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
