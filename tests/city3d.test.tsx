// Living City 3D (C1): city rules, device-clock light, flag, copy, lazy loading and the demo-only preview.
process.env.TZ = "Africa/Cairo";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";

registerHooks({ load(url, context, nextLoad) {
  if (url.endsWith(".module.css")) return { format: "module", source: "export default new Proxy({}, { get: (_, key) => String(key) });", shortCircuit: true };
  return nextLoad(url, context);
} });

const model = await import("../src/features/city3d/model");
const { city3dCopy } = await import("../src/features/i18n/city3d");
const { cityV2Enabled, cityPreviewEnabled } = await import("../src/features/city3d/flag");
const { City3DExperience } = await import("../src/features/city3d/city3d-experience");
const { BUILDINGS, DEMO, DEMO_COSTS, TOTAL_FLOORS, buildingStatus, heroOpenFloors, completedBuildings, normalizeProgress, phase } = model;
const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

const withDone = (n: number, hero = 0) => normalizeProgress({
  floors: BUILDINGS.map((b, k) => k === 0 ? hero : k <= n ? b.need : 0), upgrades: BUILDINGS.map(() => 0),
});

test("12 buildings with the approved floor counts: easy 3, medium 8, hard 14, main tower 60", () => {
  const need = Object.fromEntries(BUILDINGS.map(b => [b.id, b.need]));
  assert.deepEqual(need, { hero: 60, lib: 3, arch: 3, wave: 3, needle: 8, deco: 8, hex: 8, park: 8, sail: 14, twin: 14, gem: 14, arena: 14 });
  assert.equal(TOTAL_FLOORS, 157);
  assert.deepEqual(BUILDINGS.map(b => b.difficulty), ["goal", "easy", "easy", "easy", "medium", "medium", "medium", "medium", "hard", "hard", "hard", "hard"]);
});

test("main tower opens 12 floors at 2, 4, 6, 8 and 11 completed buildings", () => {
  const open = Array.from({ length: 12 }, (_, n) => heroOpenFloors(withDone(n)));
  assert.deepEqual(open, [0, 0, 12, 12, 24, 24, 36, 36, 48, 48, 48, 60]);
  assert.equal(completedBuildings(withDone(11)), 11);
});

test("building status: build, locked main tower (said before any session), upgrades in order, maxed", () => {
  assert.deepEqual(buildingStatus(DEMO.empty, 1), { kind: "build" });
  assert.deepEqual(buildingStatus(DEMO.empty, 0), { kind: "locked", buildingsLeft: 2, started: false });
  assert.deepEqual(buildingStatus(withDone(2, 5), 0), { kind: "build" });
  assert.deepEqual(buildingStatus(withDone(2, 12), 0), { kind: "locked", buildingsLeft: 2, started: true });
  assert.deepEqual(buildingStatus(withDone(11, 60), 0), { kind: "upgrade", next: 0 });
  const p = withDone(3);
  for (const next of [0, 1, 2]) { p.upgrades[1] = next; assert.deepEqual(buildingStatus(p, 1), { kind: "upgrade", next }); }
  p.upgrades[1] = 3; assert.deepEqual(buildingStatus(p, 1), { kind: "maxed" });
});

test("progress is clamped; an unfinished building can never hold upgrades", () => {
  const p = normalizeProgress({ floors: [99, 2, -1, 1.5], upgrades: [9, 3, 3, 3] });
  assert.equal(p.floors[0], 60); assert.equal(p.floors[1], 2); assert.equal(p.floors[2], 0); assert.equal(p.floors[3], 0);
  assert.equal(p.upgrades[0], 3); assert.equal(p.upgrades[1], 0);
  assert.equal(p.floors.length, 12);
});

test("light follows the device clock with seasonal sunrise and sunset (Cairo, 22 Dec 2026)", () => {
  const at = (h: number, m = 0) => phase(new Date(2026, 11, 22, h, m)).key;
  assert.equal(at(0, 30), "night"); assert.equal(at(7), "sunrise"); assert.equal(at(9), "day");
  assert.equal(at(13), "day"); assert.equal(at(16, 30), "sunset"); assert.equal(at(17, 40), "night");
  assert.equal(phase(new Date(2026, 5, 21, 19, 30)).key, "sunset", "summer sunset is later");
  assert.equal(phase(new Date(2026, 5, 21, 17, 30)).key, "day");
});

test("flag is off unless exactly \"true\"; the preview needs development AND the flag", () => {
  for (const v of [undefined, "", "TRUE", "1", " true", "yes"]) assert.equal(cityV2Enabled({ FOCUSLY_CITY_V2: v }), false);
  assert.equal(cityV2Enabled({ FOCUSLY_CITY_V2: "true" }), true);
  assert.equal(cityPreviewEnabled({ FOCUSLY_CITY_V2: "true", NODE_ENV: "production" }), false);
  assert.equal(cityPreviewEnabled({ NODE_ENV: "development" }), false);
  assert.equal(cityPreviewEnabled({ FOCUSLY_CITY_V2: "true", NODE_ENV: "development" }), true);
  assert.match(src("../src/app/city-preview/page.tsx"), /if \(!cityPreviewEnabled\(\)\) notFound\(\);/);
});

test("copy: both languages complete, approved English names, no prototype note, Latin digits", () => {
  assert.deepEqual(city3dCopy.en.names, { hero: "Perseverance Tower", lib: "Patience Library", arch: "Future Gate", wave: "Endurance Tower", needle: "Goal Observatory", deco: "Beginnings Tower", hex: "Focus Tower", park: "Calm Gardens", sail: "Ambition Tower", twin: "Companion Towers", gem: "Mastery Tower", arena: "Achievement Arena" });
  for (const locale of ["ar", "en"] as const) {
    const t = city3dCopy[locale];
    for (const b of BUILDINGS) { assert.ok(t.names[b.id]); assert.ok(t.descriptions[b.id]); }
    assert.equal(t.tour.length, 4);
    const sample = [t.summary(24, 60, 5, 11), t.minutes(125), t.metres(400), t.sessionsLeft(13), t.locked(2, true), t.of(3, 8)].join(" ");
    assert.doesNotMatch(sample, /[\u0660-\u0669]/, "no Arabic-Indic digits");
  }
  const all = src("../src/features/i18n/city3d.ts") + src("../src/features/city3d/city3d-experience.tsx");
  assert.doesNotMatch(all, /نموذج|تجريبية|prototype/i);
  assert.equal(city3dCopy.ar.sessionsLeft(2), "جلستان");
  assert.equal(city3dCopy.ar.minutes(150), "2.5 ساعة");
});

test("lazy loading: three.js only through a dynamic import of the scene, never from shared code", () => {
  const ui = src("../src/features/city3d/city3d-experience.tsx");
  assert.match(ui, /import\("\.\/scene"\)/);
  assert.doesNotMatch(ui, /^import (?!type)[^\n]*["']\.\/scene["']/m, "no static value import of the scene");
  assert.doesNotMatch(ui + src("../src/features/city3d/model.ts"), /from "three"/);
  for (const shared of ["../src/app/layout.tsx", "../src/app/page.tsx"]) assert.doesNotMatch(src(shared), /city3d/);
  // Since C3 the timer shows the floor notice: text only. Neither it nor what it imports may pull in the 3D view.
  const timer = src("../src/features/focus/timer.tsx");
  assert.deepEqual([...timer.matchAll(/^import (?!type)[^;]*?from "@\/features\/city3d\/([\w-]+)"/gm)].map(m => m[1]), ["focus-plan"]);
  for (const file of ["focus-plan.tsx", "state.ts", "model.ts"]) assert.doesNotMatch(src("../src/features/city3d/" + file), /from "three|\.\/scene"|city3d-experience"|import\(/, file);
});

test("scene cleanup: every listener is removed and the renderer is disposed; hidden tab stops the loop", () => {
  const s = src("../src/features/city3d/scene.ts");
  const added = [...s.matchAll(/canvas\.addEventListener\("(\w+)"/g)].map(m => m[1]).sort();
  const removed = [...s.matchAll(/canvas\.removeEventListener\("(\w+)"/g)].map(m => m[1]).sort();
  assert.deepEqual(removed, added);
  assert.match(s, /document\.removeEventListener\("visibilitychange"/);
  assert.match(s, /G\.dispose\(\)/); assert.match(s, /pm\.dispose\(\)/); assert.match(s, /ro\.disconnect\(\)/);
  assert.match(s, /if \(document\.hidden\) stop\(\)/);
  assert.match(s, /webglcontextlost/);
  assert.doesNotMatch(s, /localStorage|fetch\(|cdn\./, "the scene never stores or loads anything");
});

test("the city UI renders real numbers, a text alternative, RTL/LTR, and never adds a floor from the focus button", () => {
  for (const locale of ["ar", "en"] as const) {
    const html = renderToStaticMarkup(<City3DExperience locale={locale} progress={DEMO.mid} coins={0} upgradeCosts={DEMO_COSTS} introSeen focusHref={id => `/app/focus?building=${id}`} />);
    assert.match(html, new RegExp(`dir="${locale === "ar" ? "rtl" : "ltr"}"`));
    assert.match(html, new RegExp(city3dCopy[locale].summary(24, 60, 5, 11)));
    for (const b of BUILDINGS) assert.ok(html.includes(city3dCopy[locale].names[b.id]));
    assert.ok(html.includes(city3dCopy[locale].buildingLine(city3dCopy[locale].names.needle, 8, 8, 2)), "text alternative");
    assert.match(html, /<canvas[^>]+tabindex="0"[^>]+aria-label=/);
  }
  const ui = src("../src/features/city3d/city3d-experience.tsx") + src("../src/features/city3d/building-card.tsx");
  assert.match(ui, /<Link className=\{`lq-b lq-p \$\{styles\.go\}`\} href=\{focusHref\(b\.id\)\}>/, "the focus button is only a link to the timer");
  assert.doesNotMatch(ui, /"use server"|fetch\(|localStorage|sessionStorage/, "the UI and its intro write nothing themselves");
});
