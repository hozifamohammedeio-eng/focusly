import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { groupForRoute, navigationGroups, routeIsActive } from "../src/features/planning/navigation-model";

test("four primary destinations cover every existing study and progress page without duplicates", () => {
  assert.deepEqual(navigationGroups.map(({ key }) => key), ["study", "focus", "progress"]);
  const urls = ["/app", ...navigationGroups.flatMap(({ pages }) => pages.map(({ url }) => url))];
  assert.equal(new Set(urls).size, urls.length);
  assert.deepEqual(urls, [
    "/app", "/app/subjects", "/app/tasks", "/app/planner", "/app/calendar", "/app/schedule",
    "/app/focus", "/app/statistics", "/app/challenges", "/app/achievements", "/app/city",
  ]);
});

test("the current route opens its group and highlights only its own page", () => {
  for (const group of navigationGroups) {
    for (const page of group.pages) {
      assert.equal(groupForRoute(page.url), group.key);
      assert.equal(groupForRoute(`${page.url}/detail`), group.key);
      assert.equal(routeIsActive(page.url, page.url), true);
    }
  }
  assert.equal(groupForRoute("/app"), null);
  assert.equal(groupForRoute("/app/profile"), null);
  assert.equal(groupForRoute("/app/settings"), null);
  assert.equal(routeIsActive("/app/tasks", "/app"), false);
  assert.equal(routeIsActive("/app/tasks-old", "/app/tasks"), false);
});

test("the compact timer and the pages sheet retain mobile and reduced-motion boundaries", () => {
  const timer = readFileSync(new URL("../src/features/focus/timer.module.css", import.meta.url), "utf8");
  const glass = readFileSync(new URL("../src/styles/liquid.css", import.meta.url), "utf8"), app = readFileSync(new URL("../src/styles/tactile-app.css", import.meta.url), "utf8");
  assert.match(timer, /\.dial \{[^}]*block-size: var\(--stage, 300px\);/);
  assert.match(timer, /--stage: 300px;[\s\S]*@media \(max-width: 679px\) and \(max-height: 740px\)[\s\S]*?--stage: 240px;/);
  assert.doesNotMatch(timer, /animation:|transition:/); // all movement is the liquid engine's, which stops on request
  // The old side drawer is gone: "All pages" is a glass sheet that never leaves the screen.
  assert.match(glass, /\.lq-sheet \{[^}]*inline-size: calc\(100% - 24px\);[^}]*max-inline-size: 560px;[^}]*max-block-size: calc\(100dvh - 40px\);[^}]*overflow: hidden auto;/);
  assert.match(app, /prefers-reduced-motion: reduce\) \{\s*\[data-fx-shell\] \* \{ animation-duration: 0\.01ms !important; transition-duration: 0\.01ms !important;/);
});
