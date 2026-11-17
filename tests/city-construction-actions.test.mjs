import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
import { constructionState, isBuildingKey } from "../src/features/city/construction.ts";
import { confirmedFocusXp } from "../src/features/focus/completion.ts";


// Default is OFF (frozen City). The tests in this file cover the construction-enabled path, which must stay exactly the current behavior.
process.env.FOCUSLY_CITY_CONSTRUCTION = "true";
const id = "c1000000-0000-4000-8000-000000000001";
const keys = ["focus_tower", "knowledge_center", "library_district", "science_lab", "language_academy", "planner_hall"];
const empty = () => ({ parts: Object.fromEntries(keys.map(key => [key, 0])), target: "focus_tower", active: null, pending: id, activity: [] });
const part = { sessionId: id, key: "focus_tower", part: 1, at: "2026-10-09T20:00:00Z" };
const saved = () => ({ ...empty(), parts: { ...empty().parts, focus_tower: 1 }, pending: null, activity: [part] });
function moduleAt(path, require) {
  const source = fs.readFileSync(new URL(path, import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {}; new Function("require", "exports", code)(require, exports); return exports;
}
test("Focus construction confirmation is gated by a NEW receipt; read failure never invents success", async () => {
  const prior = process.env.FOCUSLY2_REWARDS_ENABLED; process.env.FOCUSLY2_REWARDS_ENABLED = "true";
  let awarded = true, readFailed = false, authenticated = true;
  const calls = [];
  const client = {
    auth: { getUser: async () => ({ data: { user: authenticated ? { id: "owner" } : null } }) },
    rpc: async name => {
      calls.push(name);
      if (name === "focus_transition") return { data: { session: { id, completed: true, timer_state: "completed" }, serverNow: "2026-10-09T20:00:00Z" } };
      if (name === "claim_focus_progression_reward") return { data: { awarded, eventId: "event", reward: { xp: 1 } } };
      if (name === "get_city_construction") return readFailed ? { error: { code: "unavailable" } } : { data: saved() };
      throw new Error("Unexpected RPC");
    },
  };
  const actions = moduleAt("../src/features/focus/actions.ts", name => {
    if (name === "@/lib/supabase/server") return { createClient: async () => client };
    if (name === "next/cache") return { revalidatePath() {} };
    if (name === "./completion") return { confirmedFocusXp };
    if (name === "@/features/city/construction") return { constructionState };
    if (name === "@/features/city/flag") return { cityConstructionEnabled: () => process.env.FOCUSLY_CITY_CONSTRUCTION === "true" };
    if (name === "@/features/challenges/receipt") return { challengeAwardsFromClaim: () => [] };
    if (name === "@/features/city/receipt") return { cityGrowthFromClaim: () => null };
    if (name === "@/features/progression/achievement-receipt") return { achievementAwardsFromEvaluation: () => [] };
    if (name === "@/features/planning/logic") return { UUID: /^[0-9a-f-]{36}$/ };
    return {};
  });
  const form = new FormData(); form.set("action", "finish"); form.set("id", id);
  try {
    assert.deepEqual((await actions.focusAction(form)).cityPart, part);
    awarded = false; assert.equal((await actions.focusAction(form)).cityPart, null);
    awarded = true; readFailed = true;
    const unavailable = await actions.focusAction(form);
    assert.equal(unavailable.cityPart, null); assert.equal(unavailable.construction, null);
    assert.equal(unavailable.session.completed, true); assert.equal(unavailable.focusXp, 1);
    const before = calls.length; authenticated = false;
    assert.deepEqual(await actions.focusAction(form), { error: true }); assert.equal(calls.length, before);
    assert.equal(calls.filter(name => name === "claim_focus_progression_reward").length, 3);
  } finally { if (prior === undefined) delete process.env.FOCUSLY2_REWARDS_ENABLED; else process.env.FOCUSLY2_REWARDS_ENABLED = prior; }
});
test("target mutation validates identity and key and never accepts owner or progress parameters", async () => {
  let authenticated = false; const calls = [];
  const actions = moduleAt("../src/features/city/construction-actions.ts", name => {
    if (name === "next/cache") return { revalidatePath() {} };
    if (name === "./construction") return { isBuildingKey };
    if (name === "./flag") return { cityConstructionEnabled: () => process.env.FOCUSLY_CITY_CONSTRUCTION === "true" };
    if (name === "@/features/planning/logic") return { UUID: /^[0-9a-f-]{36}$/ };
    if (name === "@/lib/supabase/server") return { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: authenticated ? { id: "owner" } : null } }) }, rpc: async (...args) => { calls.push(args); return {}; } }) };
    return {};
  });
  assert.deepEqual(await actions.selectConstructionTarget("unknown"), { ok: false });
  assert.deepEqual(await actions.selectConstructionTarget("focus_tower"), { ok: false });
  assert.equal(calls.length, 0); authenticated = true;
  assert.deepEqual(await actions.selectConstructionTarget("focus_tower"), { ok: true });
  assert.deepEqual(calls, [["select_city_construction_target", { p_key: "focus_tower" }]]);
});
test("safe save retry reuses existing gated reward RPC and cannot award a foreign/unlisted session", async () => {
  const prior = process.env.FOCUSLY2_REWARDS_ENABLED; process.env.FOCUSLY2_REWARDS_ENABLED = "false";
  let claimed = false, awarded = true, failed = false; const calls = [];
  const actions = moduleAt("../src/features/city/construction-actions.ts", name => {
    if (name === "next/cache") return { revalidatePath() {} };
    if (name === "./construction") return { isBuildingKey };
    if (name === "./flag") return { cityConstructionEnabled: () => process.env.FOCUSLY_CITY_CONSTRUCTION === "true" };
    if (name === "@/features/planning/logic") return { UUID: /^[0-9a-f-]{36}$/ };
    if (name === "./construction-data") return { getCityConstruction: async () => claimed ? saved() : empty() };
    if (name === "@/lib/supabase/server") return { createClient: async () => ({
      auth: { getUser: async () => ({ data: { user: { id: "owner" } } }) },
      rpc: async (...args) => { calls.push(args); if (failed) return { error: {} }; claimed = true; return { data: { awarded } }; },
    }) };
    return {};
  });
  try {
    assert.deepEqual(await actions.retryConstructionReward(id), { ok: false }); assert.equal(calls.length, 0);
    process.env.FOCUSLY2_REWARDS_ENABLED = "true";
    assert.deepEqual(await actions.retryConstructionReward("c1000000-0000-4000-8000-000000000099"), { ok: false }); assert.equal(calls.length, 0);
    failed = true; assert.deepEqual(await actions.retryConstructionReward(id), { ok: false });
    failed = false; assert.deepEqual((await actions.retryConstructionReward(id)).part, part);
    assert.deepEqual(await actions.retryConstructionReward(id), { ok: false });
    claimed = false; awarded = false; assert.equal((await actions.retryConstructionReward(id)).part, null);
    assert.ok(calls.every(([name, args]) => name === "claim_focus_progression_reward" && args.p_session_id === id && Object.keys(args).length === 1));
  } finally { if (prior === undefined) delete process.env.FOCUSLY2_REWARDS_ENABLED; else process.env.FOCUSLY2_REWARDS_ENABLED = prior; }
});
