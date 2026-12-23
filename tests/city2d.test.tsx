// Living City (C5): choosing 2D or 3D before three.js, the 2D city, switching, and remembering the choice.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

registerHooks({ load(url, context, nextLoad) {
  if (url.endsWith(".module.css")) return { format: "module", source: "export default new Proxy({}, { get: (_, key) => String(key) });", shortCircuit: true };
  return nextLoad(url, context);
} });
const { createSlowWatch, decideView, deviceLimit, probeDevice } = await import("../src/features/city3d/capability");
const { City2DView } = await import("../src/features/city3d/city2d");
const { CityView } = await import("../src/features/city3d/city-view");
const { BUILDINGS, DEMO, DEMO_COSTS, normalizeProgress, phase, skyAt, TOUR_SKY } = await import("../src/features/city3d/model");
const { city3dCopy } = await import("../src/features/i18n/city3d");
const src = (p: string) => readFileSync(new URL("../src/features/city3d/" + p, import.meta.url), "utf8").replace(/\r\n/g, "\n");
type Probe = import("../src/features/city3d/capability").DeviceProbe;

const good: Probe = { webgl: "ok", maxTexture: 16384, memory: 8, cores: 8 };
test("weak devices: only what the browser really reports counts; unknown is never weak", () => {
  assert.equal(deviceLimit(good), null);
  assert.equal(deviceLimit({ webgl: "ok", maxTexture: null, memory: null, cores: null }), null, "Safari or Firefox saying nothing");
  assert.equal(deviceLimit({ ...good, memory: null, cores: 2 }), null, "few cores with unknown memory is not proof");
  assert.equal(deviceLimit({ ...good, memory: 2, cores: null }), null);
  assert.equal(deviceLimit({ ...good, memory: 4, cores: 4 }), null);
  assert.equal(deviceLimit({ ...good, memory: 2, cores: 4 }), "weak");
  assert.equal(deviceLimit({ ...good, memory: 1, cores: null }), "weak");
  assert.equal(deviceLimit({ ...good, maxTexture: 2048 }), "weak");
  assert.equal(deviceLimit({ ...good, webgl: "none" }), "no_webgl");
  assert.equal(deviceLimit({ ...good, webgl: "software" }), "software");
});

function canvas(o: { strict?: boolean; loose?: boolean; name?: unknown; throws?: boolean; lost?: () => void }) {
  return () => ({ getContext: (_: string, opts?: { failIfMajorPerformanceCaveat?: boolean }) => {
    if (o.throws) throw new Error("blocked");
    if (!(opts?.failIfMajorPerformanceCaveat ? o.strict : o.loose)) return null;
    return { MAX_TEXTURE_SIZE: 1, RENDERER: 2, getParameter: (p: number) => p === 1 ? 8192 : o.name,
      getExtension: (n: string) => n === "WEBGL_lose_context" ? { loseContext: () => o.lost?.() } : n === "WEBGL_debug_renderer_info" ? { UNMASKED_RENDERER_WEBGL: 3 } : null };
  } }) as unknown as HTMLCanvasElement;
}
test("the device check: real card, software renderer, no WebGL, unknown values, and the test context is released", () => {
  let lost = 0;
  const run = (o: Parameters<typeof canvas>[0], memory: unknown = undefined, cores: unknown = undefined) => probeDevice({ canvas: canvas(o), memory, cores });
  assert.deepEqual(run({ strict: true, name: "ANGLE (AMD Radeon Vega 8)", lost: () => lost++ }), { webgl: "ok", maxTexture: 8192, memory: null, cores: null });
  assert.equal(lost, 1);
  assert.equal(run({ strict: true, name: "ANGLE (Google, Vulkan (SwiftShader Device))" }).webgl, "software");
  assert.equal(run({ strict: true, name: "llvmpipe (LLVM 15)" }).webgl, "software");
  assert.equal(run({ strict: false, loose: true, name: "x" }).webgl, "software");
  assert.equal(run({ strict: true, name: null }).webgl, "ok", "a hidden name is not a software renderer");
  assert.equal(run({}).webgl, "none"); assert.equal(run({ throws: true }).webgl, "none");
  assert.deepEqual([run({ strict: true }, "8", 0).memory, run({ strict: true }, 4, Number.NaN).cores], [null, null]);
});

test("the decision: device, then problems, then the student's own choice; no WebGL can never be forced to 3D", () => {
  const d = (o = {}) => decideView({ limit: null, choice: null, problem: null, slowBefore: false, forced: false, ...o });
  assert.deepEqual(d(), { view: "3d", reason: null, can3D: true });
  for (const limit of ["software", "weak"] as const) {
    assert.deepEqual(d({ limit }), { view: "2d", reason: limit, can3D: true });
    assert.equal(d({ limit, choice: "3d" }).view, "3d", "allowed to try");
  }
  assert.deepEqual(d({ limit: "no_webgl", choice: "3d" }), { view: "2d", reason: "no_webgl", can3D: false });
  assert.deepEqual(d({ choice: "2d" }), { view: "2d", reason: "choice", can3D: true });
  for (const problem of ["failed", "slow"] as const) assert.deepEqual(d({ choice: "3d", problem }), { view: "2d", reason: problem, can3D: true });
  assert.equal(d({ slowBefore: true }).view, "2d"); assert.equal(d({ slowBefore: true, choice: "3d" }).view, "3d");
  assert.equal(d({ forced: true, choice: "3d" }).reason, "forced");
});

test("too slow while running: two bad windows in a row, not one hiccup, a sleep, or the first seconds", () => {
  const run = (parts: [fps: number, seconds: number, lowest?: boolean][]) => {
    let hits = 0; const w = createSlowWatch(() => hits++);
    for (const [fps, seconds, lowest = false] of parts) for (let i = 0; i < fps * seconds; i++) w.frame(1 / fps, lowest);
    return hits;
  };
  assert.equal(run([[60, 60]]), 0); assert.equal(run([[30, 60, true]]), 0, "30 fps power saving is fine");
  assert.equal(run([[5, 12]]), 1, "reported once"); assert.equal(run([[1, 14]]), 1, "frames slower than half a second count too");
  assert.equal(run([[16, 40]]), 0, "the scene lowers its resolution first"); assert.equal(run([[16, 12, true]]), 1);
  assert.equal(run([[60, 5], [5, 3], [60, 20]]), 0);
  let hits = 0; const w = createSlowWatch(() => hits++);
  for (let i = 0; i < 300; i++) w.frame(1 / 60, true);
  w.frame(3600, true); w.frame(Number.NaN, true); w.reset(); for (let i = 0; i < 10; i++) w.frame(0.2, true);
  assert.equal(hits, 0);
});

test("the choice is remembered on this device, survives blocked storage, and a slow device is not asked to load 3D again", async () => {
  const store = new Map<string, string>(); let blocked = false, search = "";
  const g = globalThis as Record<string, unknown>;
  const localStorage = { getItem: (k: string) => { if (blocked) throw new Error(); return store.get(k) ?? null; }, setItem: (k: string, v: string) => { if (blocked) throw new Error(); store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } };
  g.window = { localStorage, location: { get search() { return search; } }, addEventListener() {}, removeEventListener() {} };
  g.document = { createElement: canvas({ strict: true, name: "ANGLE (AMD)" }) };
  try {
    let n = 0;
    const visit = async () => import(`../src/features/city3d/view-store?visit=${n++}`) as Promise<typeof import("../src/features/city3d/view-store")>;
    let v = await visit(), seen = 0; const stop = v.subscribeView(() => seen++);
    assert.equal(v.currentView().view, "3d"); assert.equal(v.currentView(), v.currentView(), "stable value for React");
    v.chooseView("2d"); assert.equal(v.currentView().view, "2d"); assert.equal(seen, 1); stop();
    v = await visit(); assert.deepEqual([v.currentView().view, v.currentView().reason], ["2d", "choice"], "next visit");
    v.chooseView("3d"); v.reportViewProblem("slow"); assert.equal(v.currentView().view, "3d", "their own choice wins over slow");
    v.reportViewProblem("failed"); assert.deepEqual([v.currentView().view, v.currentView().reason], ["2d", "failed"]);
    store.clear();
    v = await visit(); v.reportViewProblem("slow"); assert.equal(v.currentView().reason, "slow");
    v = await visit(); assert.equal(v.currentView().reason, "slow", "next visit does not download 3D to find out again");
    v.chooseView("3d"); assert.equal(v.currentView().view, "3d");
    store.clear(); blocked = true;
    v = await visit(); assert.equal(v.currentView().view, "3d"); v.chooseView("2d"); assert.equal(v.currentView().view, "2d", "works for this visit");
    blocked = false; search = "?view=2d"; v = await visit(); assert.equal(v.currentView().reason, "forced");
  } finally { delete g.window; delete g.document; }
});

const flat = (locale: "ar" | "en", sel = -1, progress = DEMO.mid, extra = {}) => renderToStaticMarkup(
  <City2DView locale={locale} progress={progress} sel={sel} onSelect={() => {}} reason="weak" coins={100} upgradeCosts={DEMO_COSTS} on3D={() => {}} focusHref={id => `/app/focus?building=${id}`} {...extra} />);
test("2D city: all 12 buildings with the account's numbers, in both languages and directions, readable without seeing it", () => {
  for (const locale of ["ar", "en"] as const) {
    const t = city3dCopy[locale], html = flat(locale);
    assert.match(html, new RegExp(`dir="${locale === "ar" ? "rtl" : "ltr"}" lang="${locale}"`));
    assert.equal(html.match(/data-building=/g)?.length, 12); assert.equal(html.match(/aria-pressed="false"/g)?.length, 12);
    BUILDINGS.forEach((b, k) => assert.ok(html.includes(t.buildingLine(t.names[b.id], DEMO.mid.floors[k]!, b.need, DEMO.mid.upgrades[k]!)), b.id));
    assert.ok(html.includes(t.summary(24, 60, 5, 11))); assert.ok(html.includes(t.why2D.weak)); assert.ok(html.includes(t.view3D));
    assert.doesNotMatch(html, /[\u0660-\u0669]|<table|<canvas|<img/);
  }
  assert.ok(flat("ar").includes(city3dCopy.ar.locked(1, true)), "the lock reason is spoken without opening the card");
  assert.doesNotMatch(flat("en", -1, DEMO.mid, { on3D: undefined }), /<button[^>]*>3D view/, "no 3D button without WebGL");
});

test("2D city: the same card and actions as 3D: start a session, buy with the real price, missing coins, lock reason", () => {
  const costs = { easy: [10, 20, 30], medium: [20, 35, 50], hard: [30, 50, 70], goal: [50, 100, 150] }, focusSeconds = BUILDINGS.map(() => 193);
  const p = normalizeProgress({ floors: BUILDINGS.map(b => b.id === "lib" ? 3 : 0), upgrades: BUILDINGS.map(b => b.id === "lib" ? 1 : 0) });
  const card = (k: number, coins: number, extra = {}) => flat("ar", k, p, { upgradeCosts: costs, focusSeconds, coins, onUpgrade: () => {}, ...extra });
  assert.match(card(2, 0), /href="\/app\/focus\?building=arch"/);
  assert.match(card(1, 40), /<button type="button" class="lq-b lq-p go">تطوير: حدائق معلّقة/);
  assert.match(card(1, 40), /التكلفة 20 عملة\. رصيدك 40\./); assert.match(card(1, 40), /3 دقائق/);
  assert.match(card(1, 14), /ينقصك 6\./); assert.match(card(1, 14), /class="lq-b lq-p go" disabled=""/);
  assert.match(card(1, 40, { busy: true }), /disabled="">جارٍ الحفظ…/);
  assert.match(card(0, 40), /disabled="">أكمل مبنى واحدًا لبدء البرج/);
  for (const file of ["city2d.tsx", "city3d-experience.tsx"]) assert.match(src(file), /<BuildingCard \{\.\.\.city\}/, file);
});

test("three.js stays out: nothing before or inside the 2D city can load it, and nothing is decided on the server", () => {
  for (const file of ["capability.ts", "view-store.ts", "city-view.tsx", "city2d.tsx", "city2d-art.tsx", "building-card.tsx"]) assert.doesNotMatch(src(file), /from "three|\.\/scene"|import\(/, file);
  assert.equal(src("city3d-experience.tsx").match(/import\("\.\/scene"\)/g)?.length, 1);
  const first = renderToStaticMarkup(<CityView locale="ar" progress={DEMO.mid} coins={0} upgradeCosts={DEMO_COSTS} introSeen focusHref={String} />);
  assert.doesNotMatch(first, /<canvas/); assert.ok(first.includes(city3dCopy.ar.loading));
  assert.match(src("view-store.ts"), /process\.env\.NODE_ENV !== "production" && !forcedOff/, "the test link does nothing in production");
});

test("an upgrade is never offered without its price and the balance, in the shared card, the preview included", () => {
  for (const locale of ["ar", "en"] as const) BUILDINGS.forEach((b, k) => {
    const html = flat(locale, k, DEMO.mid, { onUpgrade: () => {}, coins: 100 }), tier = DEMO.mid.upgrades[k]!;
    const offered = DEMO.mid.floors[k]! >= b.need && tier < 3;
    assert.equal(html.includes(city3dCopy[locale].price(DEMO_COSTS[b.difficulty][tier] ?? -1, 100)), offered, b.id);
  });
  const broken = flat("en", 2, DEMO.mid, { onUpgrade: () => {}, upgradeCosts: { ...DEMO_COSTS, easy: [10] } });
  assert.match(broken, /class="lq-b lq-p go" disabled=""/, "no price, no purchase");
  assert.match(src("building-card.tsx"), /\n  coins: number;\n  upgradeCosts: Record/);
});

test("the sky and its label always come from the same decision: clock, forced light and intro night", () => {
  for (let h = 0; h < 24; h++) { const d = new Date(2026, 11, 22, h, 20), s = skyAt(d); assert.deepEqual([s.index, s.key, s.live], [phase(d).index, phase(d).key, true]); }
  const noon = new Date(2026, 11, 22, 12), night = new Date(2026, 11, 22, 23);
  assert.deepEqual(skyAt(night, 0), { index: 0, key: "day", live: false }); assert.deepEqual(skyAt(noon, 2), { index: 2, key: "night", live: false });
  for (const locale of ["ar", "en"] as const) (["day", "sunset", "night"] as const).forEach((key, i) => {
    const html = flat(locale, -1, DEMO.mid, { todOverride: i });
    assert.match(html, new RegExp(`data-light="${key}"`)); assert.ok(html.includes(`<b>${city3dCopy[locale].phases[key]}</b></p>`), "forced light: label only, no clock");
  });
  assert.deepEqual(TOUR_SKY, [null, null, 2, null]);
  assert.match(src("scene.ts"), /light\(TOUR_SKY\[2\]!/); assert.match(src("city3d-experience.tsx"), /skyAt\(now, TOUR_SKY\[tour\] \?\? todOverride\)/);
  for (const f of ["city2d.tsx", "city3d-experience.tsx"]) assert.doesNotMatch(src(f), /phase\(/, f);
});

test("light theme: headings over the city take the colour of the piece they are on, never the page's own ink", () => {
  for (const file of ["city3d", "city2d"]) {
    const css = readFileSync(new URL(`../src/features/city3d/${file}.module.css`, import.meta.url), "utf8");
    assert.match(css, /\.city\.city :is\(h1, h2, h3\)[^{]*\{ color: inherit; \}/, file);
  }
});
