// Living City (C6): home, focus completion, assistant and task receipts, each with the flag on and off.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

registerHooks({ load(url, context, nextLoad) {
  if (url.endsWith(".module.css")) return { format: "module", source: "export default new Proxy({}, { get: (_, key) => String(key) });", shortCircuit: true };
  return nextLoad(url, context);
} });
const model = await import("../src/features/city3d/model"), stateModule = await import("../src/features/city3d/state"), flagModule = await import("../src/features/city3d/flag");
const summary = await import("../src/features/city3d/summary"), receipt = await import("../src/features/city3d/receipt"), copy = await import("../src/features/i18n/city3d");
const { DashboardExperience } = await import("../src/features/dashboard/experience") as unknown as { DashboardExperience: React.ComponentType<{ data: unknown }> };
const { CompletionMoment } = await import("../src/features/focus/completion-card");
const { FocusOutcome } = await import("../src/features/city3d/focus-plan");
const { LocaleProvider } = await import("../src/features/i18n/locale-provider");
const { CityCoinsNotice } = await import("../src/features/city3d/coins-toast");
const registry = await import("../src/features/study-companion/tools/registry");
const { BUILDINGS, TOTAL_FLOORS } = model, { city3dCopy } = copy;
const text = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n");
/** The chat bubble folds anything longer. Read from the panel, so the two cannot drift apart. */
const LIMIT = Number(text("../src/features/study-companion/panel.tsx").match(/message\.text\.length > (\d+)/)![1]);
type Raw = Record<string, unknown>;
type Fn = (...args: unknown[]) => Promise<Raw>;

const A = "a0000000-0000-4000-8000-000000000001";
const answer = (extra: Raw = {}) => ({ engine: "v2", heroOpen: 0, selected: "deco", coins: 16, minFloorSeconds: 1500, today: { floors: 1, cap: 8 }, introSeen: true, showLegacyNotice: false,
  active: null, pendingReward: null, lastSession: { sessionId: A, key: "lib", outcome: "floor" }, recent: [{ sessionId: A, key: "lib", floor: 3 }],
  upgradeCosts: model.DEMO_COSTS, buildings: Object.fromEntries(BUILDINGS.map(b => [b.id, { difficulty: b.difficulty, need: b.need, floors: b.id === "lib" ? 3 : b.id === "deco" ? 2 : 0, upgrades: b.id === "lib" ? 1 : 0, focusSeconds: 60,
    state: b.id === "lib" ? "building_complete" : b.id === "hero" ? "building_locked" : "open" }])), ...extra });

function load(path: string, imports: Raw): Record<string, Fn> {
  const code = ts.transpileModule(text(path), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const exports: Record<string, Fn> = {};
  new Function("require", "exports", code)((name: string) => imports[name] ?? {}, exports);
  return exports;
}
const server = load("../src/features/city3d/server.ts", { "./flag": flagModule, "./state": stateModule });
const MODES = { off: [undefined, "true"], "off without rewards": ["true", undefined], "on, database still old": ["true", "true", "legacy"], on: ["true", "true"], "on, city unreadable": ["true", "true", "broken"] } as const;
type Mode = keyof typeof MODES;
const old = (m: Mode) => m !== "on" && m !== "on, city unreadable";
async function each(run: (mode: Mode, engine: string) => Promise<void>) {
  const keys = ["FOCUSLY_CITY_V2", "FOCUSLY2_REWARDS_ENABLED"], before = keys.map(k => process.env[k]), error = console.error;
  const set = (values: readonly (string | undefined)[]) => keys.forEach((k, i) => { if (values[i] === undefined) delete process.env[k]; else process.env[k] = values[i]; });
  console.error = () => {};
  try { for (const mode of Object.keys(MODES) as Mode[]) { set(MODES[mode]); await run(mode, MODES[mode][2] ?? "v2"); } } finally { console.error = error; set(before); }
}
/** A fake signed-in client that records every table and function touched. */
function fake(engine: string, claim: Raw = {}) {
  const calls: string[] = [], tables: Record<string, unknown> = { progression_profiles: { total_xp: 90, coins: 16, construction_points: 4 }, profiles: { onboarding_completed: true }, user_city_buildings: [{ level: 2 }, { level: 1 }], tasks: { id: A } };
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: "owner" } }, error: null }) },
    rpc: async (name: string) => { calls.push(name); return name !== "get_city_v2" ? { data: claim, error: null } : engine === "broken" ? { data: null, error: { code: "57014" } } : { data: engine === "legacy" ? { engine: "legacy" } : answer(), error: null }; },
    from: (table: string) => {
      calls.push(table); const result = { data: tables[table] ?? null, error: null, count: 2 };
      const chain: Raw = new Proxy({}, { get: (_, k) => k === "then" ? (ok: (v: unknown) => void) => ok(result) : () => chain }); return chain;
    },
  };
  return { client, calls };
}

test("home data: the old city is read exactly as before with the flag off, and not at all with it on", () => each(async (mode, engine) => {
  let oldReads = 0; const { client, calls } = fake(engine), legacy = { completedLevels: 3, totalLevels: 18, built: 2, totalBuildings: 6 };
  const student = { client, user: { id: "owner" }, profile: { display_name: "x", daily_goal_minutes: 60 }, settings: { time_zone: "UTC" } };
  const fail = async () => { throw new Error("offline"); };
  const { dashboardData } = load("../src/features/dashboard/data.ts", { "@/features/focus/data": { focusStudent: async () => student, getFocusProgress: fail }, "@/features/challenges/data": { getChallenges: fail },
    "@/features/progression/data": { getAchievements: fail }, "@/features/planning/rows": { ownedRows: fail }, "@/features/planning/logic": { dayInZone: () => "2026-12-22", weekStart: () => "2026-12-19" },
    "@/features/city/data": { getCityDashboardProgress: async () => { oldReads++; return legacy; } }, "@/features/city3d/server": server, "@/features/city3d/summary": summary });
  const data = await dashboardData!();
  if (old(mode)) { assert.deepEqual([data.city, "cityV2" in data, oldReads], [legacy, false, 1], mode); }
  else { assert.deepEqual([data.city, oldReads], [null, 0], mode); assert.equal((data.cityV2 as Raw | null)?.floors ?? null, mode === "on" ? 5 : null); }
  if (mode.startsWith("off")) assert.equal(calls.includes("get_city_v2"), false, "no new request with the flag off");
}));

const home = (locale: "ar" | "en", city: Raw) => renderToStaticMarkup(<LocaleProvider initial={locale}><DashboardExperience data={{ name: "x", now: "2026-12-22T10:00:00Z", today: "2026-12-22", zone: "UTC", goal: 60, progress: null, activeFocus: null, tasks: [], subjects: [], challenges: null, achievements: null, ...city }} /></LocaleProvider>);
test("home tile: floors of the new city; the old tile's markup when the flag is off; unavailable is never shown as zero", () => {
  const read = stateModule.cityV2Read(answer()); assert.equal(read.kind, "v2");
  const v2 = summary.cityV2Summary((read as { state: import("../src/features/city3d/state").CityV2State }).state);
  assert.deepEqual([v2.floors, v2.totalFloors, v2.completed, v2.next, v2.upgrades], [5, TOTAL_FLOORS, 1, { id: "deco", floors: 2, need: 8 }, [{ id: "lib", tier: 1, cost: 20 }]]);
  for (const locale of ["ar", "en"] as const) {
    const t = city3dCopy[locale], html = home(locale, { city: null, cityV2: v2 });
    assert.ok(html.includes(`5 / ${TOTAL_FLOORS}</bdi> <span>${t.home.floors}`)); assert.ok(html.includes(t.home.buildings(1, 11))); assert.ok(html.includes(t.home.next(t.names.deco, 2, 8)));
    const before = home(locale, { city: { completedLevels: 3, totalLevels: 18, built: 2, totalBuildings: 6 } });
    assert.match(before, /3 \/ 18<\/bdi>/); assert.equal(before.includes(t.home.buildings(1, 11)), false);
    assert.equal(home(locale, { city: null, cityV2: null }), home(locale, { city: null }), "unreadable = the same 'unavailable' note as today");
  }
});

/** Follows every import that ships with the home page (type-only imports do not). */
test("the home page can never load three.js, not even later", () => {
  const seen = new Set<string>(), root = fileURLToPath(new URL("../src/", import.meta.url));
  const visit = (file: string) => {
    if (seen.has(file)) return; seen.add(file);
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /from "three|import\("three|import\("\.\/scene/, file);
    for (const m of source.matchAll(/^(?:import|export)(?! type)[^;]*?from "([^"]+)"|import\("([^"]+)"\)/gm)) {
      const name = (m[1] ?? m[2])!, base = name.startsWith("@/") ? resolve(root, name.slice(2)) : name.startsWith(".") ? resolve(dirname(file), name) : null;
      const hit = base && [base, base + ".ts", base + ".tsx", base + "/index.ts"].find(p => /\.tsx?$/.test(p) && existsSync(p)); if (hit) visit(hit);
    }
  };
  visit(resolve(root, "app/app/page.tsx")); assert.ok(seen.size > 15); assert.ok([...seen].some(f => f.endsWith("experience.tsx")));
  assert.equal([...seen].some(f => /scene\.ts|city3d-experience|city-view/.test(f)), false);
});

const claimed = { awarded: true, eventId: "e", reward: { xp: 15, coins: 2 }, cityConstruction: [{ building: { building_key: "library_district", level: 1 } }] };
const oldReceipts = { "@/features/challenges/receipt": { challengeAwardsFromClaim: () => [{ eventId: "c", cityGrew: true }] }, "@/features/city/receipt": { cityGrowthFromClaim: () => ({ eventId: "e", source: "direct", buildings: [] }) },
  "@/features/progression/achievement-receipt": { achievementAwardsFromEvaluation: () => [] }, "next/cache": { revalidatePath: () => {} } };
const form = (values: Raw) => { const f = new FormData(); for (const [k, v] of Object.entries(values)) f.set(k, String(v)); return f; };

test("task receipt: coins for the new city with the flag on, today's answer with it off, and never a floor", () => each(async (mode, engine) => {
  const run = async (claim: Raw) => {
    const { client, calls } = fake(engine, claim), logic = await import("../src/features/planning/logic");
    const { mutate } = load("../src/features/planning/actions.ts", { ...oldReceipts, "@/lib/supabase/server": { createClient: async () => client }, "./logic": logic, "@/features/city3d/server": server, "@/features/city3d/receipt": receipt });
    return { reply: await mutate!(form({ entity: "tasks", action: "complete", id: A, completed: "true" })), calls };
  };
  const { reply, calls } = await run(claimed);
  assert.equal(reply.success, "saved", mode);
  const rewards = mode !== "off without rewards";
  if (old(mode)) {
    assert.deepEqual(Object.keys(reply).sort(), ["achievementAwards", "challengeAwards", "cityGrowth", "success"], mode);
    assert.equal(Boolean(reply.cityGrowth), rewards); assert.deepEqual(reply.challengeAwards, rewards ? [{ eventId: "c", cityGrew: true }] : []);
  } else {
    assert.equal(reply.cityGrowth, null); assert.deepEqual(reply.challengeAwards, [{ eventId: "c", cityGrew: false }]);
    assert.deepEqual(reply.cityCoins, mode === "on" ? { earned: 2, balance: 16 } : undefined, mode);
  }
  if (mode.startsWith("off")) assert.equal(calls.includes("get_city_v2"), false);
  assert.equal(calls.some(c => /upgrade_city|select_city/.test(c)), false);
  assert.equal("cityCoins" in (await run({ ...claimed, awarded: false })).reply, false, "the same task twice earns nothing new");
}));
test("task receipt text: coins and balance, nothing about building", () => {
  for (const locale of ["ar", "en"] as const) {
    const html = renderToStaticMarkup(<LocaleProvider initial={locale}><CityCoinsNotice coins={{ earned: 2, balance: 16 }} message="done!" onDismiss={() => {}} /></LocaleProvider>);
    assert.ok(html.includes(city3dCopy[locale].taskCoins(2, 16))); assert.ok(html.includes("done!")); assert.equal(html.split("study-toast").length, 2, "one notice, nothing covers it"); assert.match(html, /href="\/app\/city"/); assert.doesNotMatch(html, /floor|اتبنى|كبرت/);
  }
});

test("task receipt sits outside the animated page, so it is on the screen and not at the end of the page", () => {
  assert.match(text("../src/features/city3d/coins-toast.tsx"), /createPortal\(<CityCoinsNotice[^\n]*\[data-fx-shell\]/);
});

test("focus reply: the new city replaces the old growth notice with the flag on; today's answer with it off", () => each(async (mode, engine) => {
  const { client } = fake(engine, { ...claimed, session: { id: A, completed: true, timer_state: "completed", ended_at: null } });
  const { focusAction } = load("../src/features/focus/actions.ts", { ...oldReceipts, "@/lib/supabase/server": { createClient: async () => client }, "@/features/planning/logic": { UUID: /^[0-9a-f-]{36}$/ },
    "./completion": { confirmedFocusXp: () => 15 }, "@/features/city/flag": { cityConstructionEnabled: () => false }, "@/features/city3d/server": server });
  const reply = await focusAction!(form({ action: "finish", id: A }));
  if (old(mode)) { assert.equal("cityV2" in reply, false, mode); assert.equal(Boolean(reply.cityGrowth), mode !== "off without rewards"); }
  else { assert.equal(reply.cityGrowth, null); assert.deepEqual(reply.challengeAwards, [{ eventId: "c", cityGrew: false }]); assert.equal((reply.cityV2 as Raw).kind, mode === "on" ? "v2" : "error"); }
}));
test("focus completion card: the floor is part of it with the flag on; the same card as today with it off", () => {
  const card = (children?: React.ReactNode) => renderToStaticMarkup(<CompletionMoment locale="ar" message={0} xp={15} growth={null}>{children}</CompletionMoment>);
  const p = city3dCopy.ar.plan, html = card(<FocusOutcome locale="ar" read={stateModule.cityV2Read(answer())} sessionId={A} pending={false} onRetry={() => {}} />);
  assert.ok(html.includes(p.grew)); assert.ok(html.includes(p.built(city3dCopy.ar.names.lib, 3, 3))); assert.match(html, /href="\/app\/city"/);
  const none = card(<FocusOutcome locale="ar" read={stateModule.cityV2Read(answer({ lastSession: { sessionId: A, key: "lib", outcome: "too_short" } }))} sessionId={A} pending={false} onRetry={() => {}} />);
  assert.ok(none.includes(p.outcome.too_short)); assert.equal(none.includes(p.grew), false, "no celebration when nothing was built");
  assert.equal(card(), card(null)); assert.doesNotMatch(card(), new RegExp(p.grew));
  assert.match(text("../src/features/focus/timer.tsx"), /\{city && completion\?\.id !== session\.id && <FocusOutcome/, "shown once, not twice");
});

test("assistant: reads the new city with the flag on, answers as today with it off, and touches nothing", () => each(async (mode, engine) => {
  for (const tool of ["read_city", "read_progress"]) for (const locale of ["ar", "en"] as const) {
    const { client, calls } = fake(engine);
    const { executeTool } = load("../src/features/study-companion/tools/execute.ts", { "@/features/city3d/server": server, "@/features/city3d/summary": summary, "@/features/i18n/city3d": copy,
      "@/features/city/data": { getCityOverview: async () => ({ buildings: [{ level: 2 }, { level: 1 }], balances: { coins: 16, constructionPoints: 4 } }) }, "node:crypto": await import("node:crypto") });
    const result = await executeTool!({ tool, args: {} }, { locale, today: "2026-12-22", zone: "UTC", tasks: [], subjects: [], blocks: [], reminders: [] }, { client, user: { id: "owner" } }, locale, null, "request", 0);
    const message = String(result.message), t = city3dCopy[locale].assistant;
    if (old(mode)) assert.match(message, tool === "read_city" ? locale === "ar" ? /^مدينتك فيها 3 مستويات مباني\. عندك 16 عملة و4 نقطة بناء\.$/ : /^Your City has 3 building levels\./ : locale === "ar" ? /و3 مستويات مدينة\.$/ : /and 3 City levels\.$/, mode);
    else if (mode === "on") { const v = summary.cityV2Summary((stateModule.cityV2Read(answer()) as { state: import("../src/features/city3d/state").CityV2State }).state); assert.ok(message.includes(tool === "read_city" ? t.city(v) : t.floors(v)), message); assert.doesNotMatch(message, /مستويات|levels|نقطة بناء|construction/); }
    else assert.ok(message.includes(t.unavailable), message);
    assert.equal(calls.some(c => /upgrade|select_city|mark_city|claim/.test(c)), false); if (mode.startsWith("off")) assert.equal(calls.includes("get_city_v2"), false);
  }
}));
test("assistant: the longest possible answer still shows that it cannot buy or change anything", () => {
  const worst = { floors: 100, totalFloors: TOTAL_FLOORS, completed: 10, others: 11, hero: 59, heroNeed: 60, coins: 99999, today: { floors: 8, cap: 8 }, upgrades: [{ id: "lib" as const, tier: 1, cost: 150 }] };
  for (const locale of ["ar", "en"] as const) for (const b of BUILDINGS) assert.ok(city3dCopy[locale].assistant.city({ ...worst, next: { id: b.id, floors: 1, need: 3 } }).length <= LIMIT, b.id);
});
test("assistant: no tool, name or import can buy an upgrade or change the city", () => {
  assert.deepEqual(registry.toolKeys.filter(k => /city|upgrade|build|coin/.test(k)), ["read_city"]); assert.equal(registry.writeTools.has("read_city"), false);
  for (const tool of ["upgrade_city", "buy_upgrade", "select_city_v2_building"]) assert.equal(registry.parseAgentDecision({ message: "", explicit: true, calls: [{ tool, args: {} }] }), null);
  assert.equal(registry.parseAgentDecision({ message: "", explicit: true, calls: [{ tool: "read_city", args: { value: "lib" } }] }), null, "read_city takes no input");
  for (const f of ["tools/execute.ts", "agent-actions.ts", "agent-provider.ts"]) assert.doesNotMatch(text("../src/features/study-companion/" + f), /city3d\/actions|upgrade_city|select_city|chooseBuilding|claimMissedRewards/, f);
  assert.match(text("../src/features/study-companion/agent-provider.ts"), /\$\{cityV2Live\(\) \? " The City:[^"]*cannot buy[^"]*" : ""\}/, "the instruction exists only with the flag on");
});

test("privacy page: the saved 2D/3D choice is named in both languages", () => {
  const legal = text("../src/features/legal/content.ts");
  assert.match(legal, /واختيارك لعرض المدينة \(2D أو 3D\) بيتحفظ في المتصفح على جهازك\./); assert.match(legal, /Your choice of the 2D or 3D city view is saved in the browser on your device\./);
});
