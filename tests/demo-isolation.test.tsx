// The public trial never reaches an account: no server action, no Supabase client, no AI and no saved setting.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { registerHooks } from "node:module";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

registerHooks({ load(url, context, nextLoad) {
  if (url.endsWith(".module.css")) return { format: "module", source: "export default new Proxy({}, { get: (_, key) => String(key) });", shortCircuit: true };
  return nextLoad(url, context);
} });

const root = resolve(import.meta.dirname, "../src"), read = (path: string) => readFileSync(path, "utf8");
const files = (dir: string): string[] => readdirSync(dir).flatMap(name => { const path = join(dir, name); return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(path) ? [path] : []; });
const demo = [...files(join(root, "app/demo")), ...files(join(root, "features/demo"))];
const server = (path: string) => /^\s*["']use server["']/m.test(read(path));
const name = (path: string) => path.slice(root.length + 1).split(sep).join("/");
/** Modules a file really loads. `import type` leaves nothing behind. */
function loads(from: string) {
  const found: { source: string; path: string | null }[] = [];
  for (const m of read(from).matchAll(/(?:import|export)\s+(type\s+)?[^;"']*?\s*from\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|import\s+["']([^"']+)["']/g)) {
    if (m[1]) continue;
    const source = m[2] ?? m[3] ?? m[4]!, base = source.startsWith("@/") ? join(root, source.slice(2)) : source.startsWith(".") ? resolve(dirname(from), source) : null;
    found.push({ source, path: base && ([base, `${base}.ts`, `${base}.tsx`].find(path => existsSync(path) && statSync(path).isFile()) ?? null) });
  }
  return found;
}

test("no file of the trial imports a server action, the Supabase client, server data or AI, or calls a server", () => {
  assert.ok(demo.length >= 14 && demo.some(path => name(path) === "app/demo/city/page.tsx"));
  for (const path of demo) {
    for (const { source, path: target } of loads(path)) {
      assert.doesNotMatch(source, /supabase|server-only|next\/headers|next\/cache|google|gemini|\/actions$|-actions$|\/data$|\/session$/i, `${name(path)} imports ${source}`);
      if (target) assert.ok(!server(target) && !/["']server-only["']/.test(read(target)), `${name(path)} imports ${source}, which runs on the server`);
    }
    assert.doesNotMatch(read(path), /["']use server["']|\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|document\.cookie|process\.env/, name(path));
  }
});

test("a shared screen that knows a server action either lets the trial replace it or is not used by the trial", () => {
  const seen = new Set<string>(), queue = [...demo], reached = new Set<string>();
  while (queue.length) {
    const path = queue.pop()!;
    if (seen.has(path)) continue;
    seen.add(path);
    for (const { path: target } of loads(path)) if (target) { if (server(target)) reached.add(name(path)); else queue.push(target); }
  }
  // A new name here means a new way from the trial to the server: give that component a handler, as the ones below have.
  assert.deepEqual([...reached].sort(), [
    "components/shell/light-switch.tsx", // returns before saving in the trial
    "features/ai-planner/planner-dialog.tsx", // DemoPlan takes the place of its launcher
    "features/city/use-city-preferences.ts", // only behind the old city's preview, which needs `construction`
    "features/focus/settings.tsx", "features/study-companion/host.tsx", "features/study-companion/panel.tsx", // not mounted
    "features/focus/timer.tsx", "features/planning/editor.tsx", "features/planning/workspace.tsx", // `act` and `save`
    "features/study-continuity/reflections.tsx", // `reflect={false}` and no notes
  ].sort());
  const pages = read(join(root, "features/demo/pages.tsx")), shell = read(join(root, "components/shell/app-shell.tsx"));
  for (const needle of ["act={act}", "reflect={false}", "save={save}", "planner={<DemoPlan />}"]) assert.ok(pages.includes(needle), needle);
  assert.match(shell, /\{!trial && <TimeZoneSetup/); assert.match(shell, /trial \? trial\.companion : <CompanionHost/);
  assert.match(read(join(root, "components/shell/light-switch.tsx")), /if \(trial\) return;[^\n]*\n\s*const form/);
  const workspace = read(join(root, "features/planning/workspace.tsx"));
  assert.equal(workspace.match(/save=\{save\}/g)?.length, 2, "the editor and the delete question get the same handler");
  assert.equal(workspace.match(/\bmutate\b/g)?.length, 3, "the import, the default and its type: nothing else calls it");
  assert.equal(read(join(root, "features/focus/timer.tsx")).match(/\bfocusAction\b/g)?.length, 3);
});

test("everything the trial keeps is in this tab, under its own names", () => {
  for (const path of demo) for (const [, key] of read(path).matchAll(/["'`](focusly-[a-z-]*)["'`]/g)) assert.match(key!, /^focusly-demo-/, `${name(path)}: ${key}`);
  assert.match(read(join(root, "features/focus/timer.tsx")), /trial \? "focusly-demo-completion" : `focusly-completion:\$\{userId\}`/);
});

test("the trial is open without signing in, and search engines are asked to leave it out", () => {
  assert.doesNotMatch(read(join(root, "proxy.ts")), /demo/);
  assert.match(read(join(root, "app/demo/layout.tsx")), /robots: \{ index: false, follow: false \}/);
  assert.match(read(join(root, "features/landing/landing.tsx")), /href=\{`\/demo\?lang=\$\{locale\}`\}/);
});

test("links stay as they are in the app and move to /demo only inside the trial", async () => {
  const { AppLink, AreaProvider, appPath, areaHref } = await import("../src/components/shell/area");
  for (const [from, to] of [["/app", "/demo"], ["/app/city", "/demo/city"], ["/app/focus?task=1", "/demo/focus?task=1"], ["/application", "/application"], ["/signup", "/signup"], ["#main", "#main"]] as const) {
    assert.equal(areaHref("/demo", from), to); assert.equal(areaHref("/app", from), from);
  }
  assert.equal(appPath("/demo", "/demo/tasks"), "/app/tasks"); assert.equal(appPath("/app", "/app/tasks"), "/app/tasks");
  const link = <AppLink href="/app/tasks">x</AppLink>;
  assert.match(renderToStaticMarkup(link), /href="\/app\/tasks"/);
  assert.match(renderToStaticMarkup(<AreaProvider value={{ base: "/demo", trial: true }}>{link}</AreaProvider>), /href="\/demo\/tasks"/);
});

test("the menus of the trial open only pages it has", async () => {
  const { dockItems, pageGroups, trialRoutes } = await import("../src/components/shell/navigation");
  for (const route of trialRoutes) assert.ok(existsSync(join(root, "app/demo", route.slice(4), "page.tsx")), route);
  for (const item of dockItems) assert.ok(trialRoutes.includes(item.href), item.href);
  for (const group of pageGroups) assert.ok(group.pages.some(page => trialRoutes.includes(page.href)), "no empty group");
});

test("the city view chosen in the trial never touches the saved one", async () => {
  const store = () => { const map = new Map<string, string>(); return { map, getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); }, removeItem: (k: string) => { map.delete(k); } }; };
  const local = store(), tab = store(), location = { pathname: "/demo/city", search: "" }, g = globalThis as Record<string, unknown>;
  g.window = { localStorage: local, sessionStorage: tab, location, addEventListener() {}, removeEventListener() {} };
  try {
    const view = await import("../src/features/city3d/view-store");
    local.map.set("focusly-city-view", "3d");
    view.chooseView("2d");
    assert.deepEqual([...tab.map], [["focusly-demo-city-view", "2d"]]); assert.deepEqual([...local.map], [["focusly-city-view", "3d"]]);
    location.pathname = "/app/city"; view.chooseView("2d"); assert.equal(local.map.get("focusly-city-view"), "2d");
  } finally { delete g.window; }
});

test("the 2D city offers 3D by its new name, at the top, and only where 3D can run", async () => {
  const { City2DView } = await import("../src/features/city3d/city2d"), { DEMO, DEMO_COSTS } = await import("../src/features/city3d/model");
  const html = (locale: "ar" | "en", can: boolean) => renderToStaticMarkup(<City2DView locale={locale} progress={DEMO.mid} sel={-1} onSelect={() => {}} reason="weak" coins={0} upgradeCosts={DEMO_COSTS} focusHref={String} {...(can ? { on3D: () => {} } : {})} />);
  for (const [locale, text] of [["ar", "عرض المدينة ثلاثية الأبعاد"], ["en", "Show the 3D city"]] as const) {
    assert.match(html(locale, true).split("</header>")[0]!, new RegExp(`<button[^>]*>${text}</button>`)); assert.ok(!html(locale, false).includes(text));
  }
});

test("a new language places the landing drop again at once", () => {
  assert.match(read(join(root, "features/landing/focus-run.tsx")), /\}, \[city, rtl\]\);/);
  assert.match(read(join(root, "features/landing/landing.tsx")), /<FocusRun city=\{city\} rtl=\{ar\}/);
});
