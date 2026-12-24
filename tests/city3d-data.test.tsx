// Living City 3D (C3): real data, timer notice, missed rewards, and "flag off = the app of today".
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

registerHooks({ load(url, context, nextLoad) {
  if (url.endsWith(".module.css")) return { format: "module", source: "export default new Proxy({}, { get: (_, key) => String(key) });", shortCircuit: true };
  return nextLoad(url, context);
} });
const stateModule = await import("../src/features/city3d/state");
const model = await import("../src/features/city3d/model");
const flagModule = await import("../src/features/city3d/flag");
const { FocusNote, FocusPlan, FocusOutcome, FocusBuilding, chosenBuilding } = await import("../src/features/city3d/focus-plan");
const { city3dCopy } = await import("../src/features/i18n/city3d");
const { cityV2Read, floorForecast, suggestedBuilding } = stateModule;
const { BUILDINGS } = model;
type Read = import("../src/features/city3d/state").CityV2Read;
type State = import("../src/features/city3d/state").CityV2State;

const A = "c1000000-0000-4000-8000-000000000001", B = "c1000000-0000-4000-8000-000000000002";
type Raw = Record<string, unknown>;
/** The same shape read_city() returns in the migration. */
function answer(floors: Record<string, number> = {}, extra: Raw = {}): Raw {
  const f = BUILDINGS.map(b => floors[b.id] ?? 0), open = model.heroOpenFloors({ floors: f, upgrades: f });
  return {
    engine: "v2", completed: 0, heroOpen: open, nextGate: 2, selected: null, coins: 40, minFloorSeconds: 1500,
    buildings: Object.fromEntries(BUILDINGS.map((b, k) => [b.id, { difficulty: b.difficulty, need: b.need, floors: f[k], upgrades: 0, focusSeconds: f[k]! * 1500,
      state: f[k]! >= b.need ? "building_complete" : k === 0 && f[k]! >= open ? "building_locked" : "open" }])),
    upgradeCosts: { easy: [10, 20, 30], medium: [20, 35, 50], hard: [30, 50, 70], goal: [50, 100, 150] },
    today: { day: "2026-12-22", cap: 8, floors: 2 }, introSeen: true, showLegacyNotice: false, active: null, pendingReward: null, lastSession: null, recent: [], ...extra,
  };
}
const state = (floors?: Record<string, number>, extra?: Raw): State => { const r = cityV2Read(answer(floors, extra)); assert.equal(r.kind, "v2"); return (r as { state: State }).state; };

test("the reader accepts the server's answer and rejects anything that does not match the app", () => {
  assert.deepEqual(cityV2Read({ engine: "legacy" }), { kind: "legacy" });
  assert.deepEqual(state({ lib: 2 }).progress.floors.slice(0, 3), [0, 2, 0]);
  for (const bad of [null, [], "x", {}, { engine: "v3" }, { ...answer(), coins: -1 }, { ...answer(), coins: "9" }, { ...answer(), heroOpen: 12 }, { ...answer(), selected: "tower" },
    { ...answer(), introSeen: undefined }, { ...answer(), today: {} }, { ...answer(), lastSession: { sessionId: A, key: "lib", outcome: "won" } },
    { ...answer(), buildings: { ...(answer().buildings as Raw), lib: { ...((answer().buildings as Raw).lib as Raw), need: 4 } } },
    { ...answer(), buildings: { ...(answer().buildings as Raw), lib: { ...((answer().buildings as Raw).lib as Raw), floors: 4 } } }])
    assert.deepEqual(cityV2Read(bad), { kind: "error" });
});

test("forecast: the 25-minute rule, 50 minutes, open study, the daily limit, and no building", () => {
  const s = state({ lib: 1 });
  assert.deepEqual(floorForecast(s, "lib", 25), { kind: "floor", building: "lib", floor: 2, need: 3, minMinutes: 25, leftToday: 6, cap: 8 });
  assert.equal(floorForecast(s, "lib", 50).kind, "floor");
  assert.equal(floorForecast(s, "lib", null).kind, "floor");
  for (const m of [24, 5, 0, Number.NaN]) assert.equal(floorForecast(s, "lib", m).kind, "too_short");
  assert.equal(floorForecast(s, null, 25).kind, "no_building");
  assert.equal(floorForecast(s, "hero", 25).kind, "no_building", "a locked tower never promises a floor");
  const full = state({}, { today: { day: "2026-12-22", cap: 8, floors: 8 } });
  assert.deepEqual([floorForecast(full, "lib", 50).kind, floorForecast(full, "lib", 50).leftToday], ["daily_cap", 0]);
  const done = state(Object.fromEntries(BUILDINGS.map(b => [b.id, b.need])));
  assert.equal(floorForecast(done, null, 50).kind, "all_complete");
});

test("the preselected building: the link, then the saved one, then a started one, then the easiest", () => {
  assert.equal(suggestedBuilding(state()), "lib");
  assert.equal(suggestedBuilding(state({ lib: 3, hex: 2 })), "hex");
  assert.equal(chosenBuilding(state({}, { selected: "sail" }), null), "sail");
  assert.equal(chosenBuilding(state({}, { selected: "sail" }), "park"), "park");
  assert.equal(chosenBuilding(state({}, { selected: "sail" }), "none"), null);
  assert.equal(chosenBuilding(state({ lib: 3 }), "lib"), "arch", "a finished building is replaced");
});

const plan = (read: Read, choice: Parameters<typeof chosenBuilding>[1], minutes: number | null, locale: "ar" | "en" = "ar") =>
  renderToStaticMarkup(<FocusPlan locale={locale} read={read} choice={choice} onChoice={() => {}} minutes={minutes} disabled={false} />);
test("before the session: will it build, where, and how many floors are left today, in both languages", () => {
  const read = cityV2Read(answer({ lib: 1 }));
  const yes = plan(read, "lib", 25);
  for (const words of ["ستبني هذه الجلسة طابقًا", "الطابق 2 من 3 في مكتبة الصبر", "25 دقيقة", "المتبقي اليوم: 6 من 8", "ابدأ بدون بناء"]) assert.ok(yes.includes(words), words);
  assert.match(yes, /data-builds="true"/);
  assert.match(plan(read, "lib", 25, "en"), /This session will build a floor.*Floor 2 of 3 in Patience Library.*6 of 8 floors left today/);
  for (const [c, m] of [["lib", 20], ["none", 25]] as const) { const html = plan(read, c, m); assert.match(html, /لن تبني هذه الجلسة طابقًا/); assert.match(html, /data-builds="false"/); assert.match(html, /المتبقي اليوم: 6 من 8 طوابق/); }
  assert.match(plan(read, "lib", null), /إذا أكملت 25 دقيقة/);
  assert.match(plan(cityV2Read(answer({ lib: 3 })), "lib", 25), /مكتبة الصبر: مكتمل/);
  assert.match(plan(read, "hero", 25), /برج المواظبة: مقفل حتى الآن/);
});

test("the one line under the start button says what this session builds, or why it doesn't", () => {
  const read = cityV2Read(answer({ lib: 1 }));
  const note = (r: Read, choice: Parameters<typeof chosenBuilding>[1], minutes: number | null, locale: "ar" | "en" = "ar") =>
    renderToStaticMarkup(<FocusNote locale={locale} read={r} choice={choice} minutes={minutes} />);
  assert.match(note(read, "lib", 25), /role="status" data-builds="true".*ستبني الطابق 2 في مكتبة الصبر/);
  assert.match(note(read, "lib", 25, "en"), /You&#x27;ll build floor 2 in Patience Library/);
  assert.match(note(read, "lib", null), /أكمل 25 دقيقة لتبني طابقًا/);
  assert.match(note(read, "lib", 20), /data-builds="false".*اختر 25 دقيقة أو أكثر لتبني طابقًا/);
  assert.match(note(read, "none", 25), /جلسة بدون بناء/);
  assert.match(note(cityV2Read(answer({ lib: 1 }, { today: { day: "2026-12-22", cap: 8, floors: 8 } })), "lib", 25), /وصلت إلى حد اليوم: 8 طوابق/);
});

test("a city that is off or can't be read leaves no trace before the session: no note, no field, no error", () => {
  for (const kind of ["error", "legacy"] as const) {
    assert.equal(plan({ kind }, null, 25), "");
    assert.equal(renderToStaticMarkup(<FocusNote locale="ar" read={{ kind }} choice={null} minutes={25} />), "");
  }
});

test("during and after the session: only what the server saved", () => {
  const during = cityV2Read(answer({}, { active: { sessionId: A, key: "lib", tracked: true } }));
  assert.match(renderToStaticMarkup(<FocusBuilding locale="ar" read={during} sessionId={A} />), /البناء في مكتبة الصبر/);
  assert.equal(renderToStaticMarkup(<FocusBuilding locale="ar" read={during} sessionId={B} />), "");
  const after = (extra: Raw, id = A) => renderToStaticMarkup(<FocusOutcome locale="ar" read={cityV2Read(answer({ lib: 1 }, extra))} sessionId={id} pending={false} onRetry={() => {}} />);
  const built = { lastSession: { sessionId: A, key: "lib", outcome: "floor" }, recent: [{ sessionId: A, key: "lib", floor: 1, at: "2026-12-22T10:00:00Z" }] };
  assert.match(after(built), /اكتمل بناء الطابق 1 من 3 في مكتبة الصبر/);
  assert.equal(after(built, B), "");
  assert.match(after({ pendingReward: A }), /المكافأة لم تصل بعد/);
  for (const o of ["too_short", "daily_cap", "no_building", "error"] as const) assert.ok(after({ lastSession: { sessionId: A, key: null, outcome: o } }).includes(city3dCopy.ar.plan.outcome[o]));
});

// ---------- Server side, on a fake database ----------
function load(path: string, imports: Record<string, unknown>) {
  const code = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports: Record<string, (...args: never[]) => Promise<unknown>> = {};
  new Function("require", "exports", code)((name: string) => imports[name] ?? {}, exports);
  return exports;
}
type Db = { calls: [string, Raw | undefined][]; pending: string[]; claims: Record<string, number>; engine: string; claimError: boolean; upgradeError: string | null; selectError: string | null; user: boolean };
const db = (o: Partial<Db> = {}): Db => ({ calls: [], pending: [], claims: {}, engine: "v2", claimError: false, upgradeError: null, selectError: null, user: true, ...o });
function client(d: Db) {
  return {
    auth: { getUser: async () => ({ data: { user: d.user ? { id: "owner" } : null }, error: null }) },
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ error: {} }) }) }) }),
    rpc: async (name: string, args?: Raw) => {
      d.calls.push([name, args]);
      if (name === "get_city_v2") return { data: d.engine === "legacy" ? { engine: "legacy" } : answer({}, { pendingReward: d.pending[0] ?? null }), error: null };
      if (name === "focus_transition") return { data: { session: args!.p_action === "finish" ? { id: A, completed: true, timer_state: "completed", ended_at: "2026-12-22T10:00:00Z", duration_seconds: 1500 } : { id: A, completed: false, timer_state: "running" }, serverNow: "2026-12-22T10:00:00Z" }, error: null };
      if (name === "claim_focus_progression_reward") {
        if (d.claimError) return { data: null, error: { code: "57014" } };
        const id = String(args!.p_session_id), awarded = !d.claims[id];
        d.claims[id] = (d.claims[id] ?? 0) + 1; d.pending = d.pending.filter(p => p !== id);
        return { data: { awarded, eventId: "event", reward: { xp: 25 } }, error: null };
      }
      if (name === "upgrade_city_v2_building" && d.upgradeError) return { data: null, error: { code: "55000", message: d.upgradeError } };
      if (name === "select_city_v2_building" && args!.p_key && d.selectError) return { data: null, error: { code: "55000", message: d.selectError } };
      return { data: null, error: name === "focus_progress" ? { code: "x" } : null };
    },
  };
}
const server = load("../src/features/city3d/server.ts", { "./flag": flagModule, "./state": stateModule });
const common = (d: Db) => ({ "@/lib/supabase/server": { createClient: async () => client(d) }, "next/cache": { revalidatePath: () => {} },
  "@/features/planning/logic": { UUID: /^[0-9a-f-]{36}$/, validZone: () => true, dayInZone: () => "" } });
const actions = (d: Db) => load("../src/features/city3d/actions.ts", { ...common(d), "./flag": flagModule, "./server": server, "./state": stateModule, "./model": model });
const focus = async (d: Db) => load("../src/features/focus/actions.ts", { ...common(d), "./completion": { confirmedFocusXp: () => 25 }, "@/features/challenges/receipt": { challengeAwardsFromClaim: () => [] },
  "@/features/city/receipt": { cityGrowthFromClaim: () => null }, "@/features/progression/achievement-receipt": { achievementAwardsFromEvaluation: () => [] },
  "@/features/city/flag": { cityConstructionEnabled: () => false }, "@/features/city3d/flag": flagModule, "@/features/city3d/server": server, "@/features/city3d/state": stateModule });
async function env<T>(city: string | undefined, rewards: string | undefined, run: () => Promise<T>): Promise<T> {
  const before = [process.env.FOCUSLY_CITY_V2, process.env.FOCUSLY2_REWARDS_ENABLED];
  const set = (k: string, v: string | undefined) => { if (v === undefined) delete process.env[k]; else process.env[k] = v; };
  set("FOCUSLY_CITY_V2", city); set("FOCUSLY2_REWARDS_ENABLED", rewards);
  const error = console.error; console.error = () => {};
  try { return await run(); } finally { console.error = error; set("FOCUSLY_CITY_V2", before[0]); set("FOCUSLY2_REWARDS_ENABLED", before[1]); }
}
const form = (values: Raw) => { const f = new FormData(); for (const [k, v] of Object.entries(values)) f.set(k, String(v)); return f as never; };
const names = (d: Db) => d.calls.map(c => c[0]);

test("flag off: focus sends exactly today's calls and returns no city field, whatever the form says", async () => {
  for (const [city, rewards] of [[undefined, "true"], ["false", "true"], ["true", undefined]] as const) await env(city, rewards, async () => {
    const d = db({ pending: [B] }), { focusAction } = await focus(d);
    for (const action of ["start", "recover", "finish"]) {
      const reply = await focusAction!(form({ action, id: A, building: "lib" })) as Raw;
      assert.equal("cityV2" in reply, false); assert.equal("recoveredRewards" in reply, false);
    }
    assert.deepEqual(names(d).filter(n => n.includes("city")), []);
    assert.equal(d.claims[B], undefined);
    assert.deepEqual(names(d).filter(n => n === "claim_focus_progression_reward").length, rewards === "true" ? 1 : 0);
    assert.deepEqual(await server.readCityV2!(client(d) as never), { kind: "legacy" });
    assert.equal(await actions(d).recoverCityRewards!(), null);
    assert.equal((await actions(d).upgradeCityBuilding!("lib" as never, 1 as never, A as never) as Raw).result, "failed");
    assert.deepEqual(await actions(d).markCitySeen!("intro" as never), { ok: false });
    assert.deepEqual(names(d).filter(n => n.includes("city")), []);
  });
});

test("start saves the building shown, then starts; a refused building never stops the session or builds elsewhere", () => env("true", "true", async () => {
  let d = db(); const start = async (building: string) => (await focus(d)).focusAction!(form({ action: "start", id: A, building })) as Promise<Raw>;
  assert.ok((await start("lib")).session);
  assert.deepEqual(d.calls.slice(0, 2).map(c => c[0]), ["select_city_v2_building", "focus_transition"]);
  assert.deepEqual(d.calls[0]![1], { p_key: "lib" });
  for (const none of ["", "nonsense"]) { d = db(); await start(none); assert.deepEqual(d.calls[0]![1], { p_key: null }); }
  d = db({ selectError: "building_complete" });
  assert.ok((await start("lib")).session);
  assert.deepEqual(d.calls.slice(0, 3).map(c => [c[0], c[1]!.p_key]), [["select_city_v2_building", "lib"], ["select_city_v2_building", null], ["focus_transition", undefined]]);
}));

test("a missed reward is claimed by the app: on opening the timer, on the city page, and after the next session", () => env("true", "true", async () => {
  let d = db({ pending: [B] });
  const timer = await (await focus(d)).focusAction!(form({ action: "recover" })) as Raw;
  assert.deepEqual([timer.recoveredRewards, d.claims], [1, { [B]: 1 }]);
  d = db({ pending: [B, A] });
  const page = await actions(d).recoverCityRewards!() as Raw;
  assert.deepEqual([page.recovered, d.claims], [2, { [B]: 1, [A]: 1 }]);
  assert.equal(((page.read as { state: State }).state).pendingReward, null);
  assert.equal((await actions(d).recoverCityRewards!() as Raw).recovered, 0, "nothing left to claim");
  d = db({ pending: [B] });
  const next = await (await focus(d)).focusAction!(form({ action: "finish", id: A })) as Raw;
  assert.deepEqual([next.recoveredRewards, d.claims], [1, { [A]: 1, [B]: 1 }]);
  d = db({ pending: [B], claimError: true });
  const down = await actions(d).recoverCityRewards!() as Raw;
  assert.equal(down.recovered, 0); assert.equal(((down.read as { state: State }).state).pendingReward, B, "still pending, no endless loop");
  assert.equal(names(d).filter(n => n === "claim_focus_progression_reward").length, 1);
}));

test("upgrades: bad input never reaches the database; refusals are named; anonymous users get nothing", () => env("true", "true", async () => {
  let d = db(); const buy = (k: unknown, tier: unknown, id: unknown) => actions(d).upgradeCityBuilding!(k as never, tier as never, id as never) as Promise<Raw>;
  for (const [k, tier, id] of [["x", 1, A], ["lib", 0, A], ["lib", 4, A], ["lib", 1.5, A], ["lib", 1, "no"]]) assert.equal((await buy(k, tier, id)).result, "failed");
  assert.deepEqual(d.calls, []);
  assert.equal((await buy("lib", 1, A)).result, "ok");
  assert.deepEqual(d.calls[0], ["upgrade_city_v2_building", { p_key: "lib", p_tier: 1, p_request_id: A }]);
  for (const [message, result] of [["not_enough_coins", "not_enough_coins"], ["upgrade_not_next", "changed"], ["boom", "failed"]]) { d = db({ upgradeError: message! }); assert.equal((await buy("lib", 1, A)).result, result); }
  d = db({ user: false }); assert.equal((await buy("lib", 1, A)).result, "failed"); assert.equal(await actions(d).recoverCityRewards!(), null); assert.deepEqual(d.calls, []);
}));

test("flag on but the database still on the old engine: the app behaves like today", () => env("true", "true", async () => {
  const d = db({ engine: "legacy" });
  assert.deepEqual(await server.readCityV2!(client(d) as never), { kind: "legacy" });
  const reply = await (await focus(d)).focusAction!(form({ action: "recover" })) as Raw;
  assert.equal("cityV2" in reply, false);
}));

test("pages: the new city is behind the flag, the old page follows unchanged, and the browser never picks session ids", () => {
  const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const city = src("../src/app/app/city/page.tsx");
  assert.ok(city.indexOf("if (cityV2Live())") < city.indexOf("getCityOverview(), getFocusProgress()"));
  assert.match(city, /return <CityExperience timezone=/);
  assert.match(src("../src/app/app/focus/page.tsx"), /cityV2Live\(\) \? focusStudent\(\)\.then\(student => readCityV2\(student\.client\)\) : null/);
  assert.match(src("../src/features/city3d/city3d-live.tsx"), /recoverCityRewards\(\)/);
  assert.equal(flagModule.cityV2Live({ FOCUSLY_CITY_V2: "true" }), false);
  assert.equal(flagModule.cityV2Live({ FOCUSLY_CITY_V2: "true", FOCUSLY2_REWARDS_ENABLED: "true" }), true);
});

// ---------- C4: intro, message for existing users, building card ----------
const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n");
test("intro: the only thing it can save is \"intro\", once per visit, and a replay saves nothing", () => env("true", "true", async () => {
  const d = db();
  assert.deepEqual(await actions(d).markCitySeen!("intro" as never), { ok: true });
  assert.deepEqual(d.calls, [["mark_city_v2_seen", { p_what: "intro" }]], "one call, nothing else");
  assert.deepEqual(await actions(d).markCitySeen!("floors" as never), { ok: false });
  assert.equal(d.calls.length, 1);
  const ui = read("../src/features/city3d/city3d-experience.tsx"), live = read("../src/features/city3d/city3d-live.tsx"), scene = read("../src/features/city3d/scene.ts");
  assert.equal(ui.split("onIntroShown?.()").length, 2, "called from the automatic intro only");
  assert.match(ui, /if \(!introSeen && !autoShown\.current\) \{ autoShown\.current = true; beginTour\(\); onIntroShown\?\.\(\); \}/);
  assert.match(ui, /onClick=\{beginTour\}[^>]*>\{t\.seeFinished\}/);
  assert.doesNotMatch(ui, /from "\.\/actions"/, "the intro has no access to any server action");
  assert.match(live, /if \(introSaved\.current\) return;/);
  assert.match(scene, /if \(i === 3\) light\(clockTod, \(\) => \{ restore\(\);/, "the last step shows the real progress again");
  assert.match(scene, /endTour\(clockTod\) \{\n\s+clearInterval\(grow\); grow = undefined; restore\(\);/, "skipping shows it too");
}));

test("the message for existing users: only when the server says so, saved when it appears, never over the intro", () => {
  const live = read("../src/features/city3d/city3d-live.tsx");
  assert.match(live, /const noticeOpen = introOver && notice && !noticeClosed;/);
  assert.match(live, /if \(!noticeOpen \|\| noticeSaved\.current\) return;/);
  assert.match(read("../src/features/city3d/city3d-experience.tsx"), /if \(status === "failed"\) \{ onIntroOver\?\.\(\);/, "still shown when 3D cannot start");
  for (const l of ["ar", "en"] as const) assert.ok(city3dCopy[l].legacyNotice.length < 200, "one short message");
});

test("card: every number comes from the account, and upgrades stay visible on short screens", () => {
  const ui = read("../src/features/city3d/building-card.tsx"), css = read("../src/features/city3d/city3d.module.css");
  assert.match(read("../src/features/city3d/city3d-live.tsx"), /focusSeconds=\{state\.focusSeconds\}/);
  assert.match(ui, /minutes = focusSeconds \? Math\.round\(\(focusSeconds\[sel\] \?\? 0\) \/ 60\)/, "measured time, not 25 x floors");
  assert.match(ui, /t\.upgradesDone\(ups, UPGRADE_COUNT\)/);
  assert.doesNotMatch(css, /@(media|container)[^{]*max-height[^{]*\{[^}]*\.upgrades[^}]*display: none/);
  assert.equal(city3dCopy.ar.upgradesDone(1, 3), "التطويرات: 1 من 3");
  assert.equal(city3dCopy.en.upgradesDone(0, 3), "Upgrades: 0 of 3");
  assert.equal(state({ lib: 2 }).focusSeconds[1], 3000);
});
