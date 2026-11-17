import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
import { constructionState, isBuildingKey } from "../src/features/city/construction.ts";
import { confirmedFocusXp } from "../src/features/focus/completion.ts";
import { buildingStory } from "../src/features/city/building-story-model.ts";

// Frozen City release: FOCUSLY_CITY_CONSTRUCTION defaults OFF. These tests set it explicitly per case.
const FLAG = "FOCUSLY_CITY_CONSTRUCTION";
const id = "c1000000-0000-4000-8000-000000000001";
const keys = ["focus_tower", "knowledge_center", "library_district", "science_lab", "language_academy", "planner_hall"];
const parts = Object.fromEntries(keys.map(key => [key, 0]));
const part = { sessionId: id, key: "focus_tower", part: 1, at: "2026-10-09T20:00:00Z" };
const saved = { parts: { ...parts, focus_tower: 1 }, target: "focus_tower", active: null, pending: null, activity: [part] };

function moduleAt(path, require) {
  const source = fs.readFileSync(new URL(path, import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {}; new Function("require", "exports", code)(require, exports); return exports;
}
const flagModule = moduleAt("../src/features/city/flag.ts", () => ({}));
const withFlag = async (value, run) => {
  const prior = process.env[FLAG];
  if (value === undefined) delete process.env[FLAG]; else process.env[FLAG] = value;
  try { return await run(); } finally { if (prior === undefined) delete process.env[FLAG]; else process.env[FLAG] = prior; }
};

test("the flag is OFF unless the exact value true is set", async () => {
  for (const value of [undefined, "", "false", "TRUE", "True", "1", "yes", " true"]) {
    await withFlag(value, () => assert.equal(flagModule.cityConstructionEnabled(), false, `value ${JSON.stringify(value)}`));
  }
  await withFlag("true", () => assert.equal(flagModule.cityConstructionEnabled(), true));
  assert.equal(flagModule.cityConstructionEnabled({}), false);
  assert.equal(flagModule.cityConstructionEnabled({ [FLAG]: "true" }), true);
});

test("construction data: OFF never creates a client or calls the RPC; ON is the current behavior", async () => {
  const calls = []; let created = 0, mode = "ok";
  const { getCityConstruction } = moduleAt("../src/features/city/construction-data.ts", name => {
    if (name === "server-only") return {};
    if (name === "./construction") return { constructionState };
    if (name === "./flag") return flagModule;
    if (name === "@/lib/supabase/server") {
      return { createClient: async () => {
        created++;
        return { rpc: async (rpc) => {
          calls.push(rpc);
          if (mode === "error") return { error: { code: "missing" } };
          if (mode === "throw") throw new Error("offline");
          return { data: saved };
        } };
      } };
    }
    return {};
  });
  await withFlag(undefined, async () => { assert.equal(await getCityConstruction(), null); });
  await withFlag("false", async () => { assert.equal(await getCityConstruction(), null); });
  assert.equal(created, 0); assert.deepEqual(calls, []);
  await withFlag("true", async () => {
    assert.deepEqual(await getCityConstruction(), constructionState(saved));
    mode = "error"; assert.equal(await getCityConstruction(), null);
    mode = "throw"; assert.equal(await getCityConstruction(), null);
  });
  assert.equal(created, 3);
  assert.deepEqual(calls, ["get_city_construction", "get_city_construction", "get_city_construction"]);
});

function focusActions(calls) {
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: "owner" } } }) },
    rpc: async name => {
      calls.push(name);
      if (name === "focus_transition") return { data: { session: { id, completed: true, timer_state: "completed", ended_at: "2026-10-09T20:00:00Z", duration_seconds: 1500 }, serverNow: "2026-10-09T20:00:00Z" } };
      if (name === "claim_focus_progression_reward") return { data: { awarded: true, eventId: "event", reward: { xp: 1 } } };
      if (name === "get_city_construction") return { data: saved };
      // Study-message evidence read (not part of this test): an error result means a neutral message.
      return { error: { code: "not-under-test" } };
    },
  };
  return moduleAt("../src/features/focus/actions.ts", name => {
    if (name === "@/lib/supabase/server") return { createClient: async () => client };
    if (name === "next/cache") return { revalidatePath() {} };
    if (name === "./completion") return { confirmedFocusXp };
    if (name === "@/features/city/construction") return { constructionState };
    if (name === "@/features/city/flag") return flagModule;
    if (name === "@/features/challenges/receipt") return { challengeAwardsFromClaim: () => [] };
    if (name === "@/features/city/receipt") return { cityGrowthFromClaim: () => null };
    if (name === "@/features/progression/achievement-receipt") return { achievementAwardsFromEvaluation: () => [] };
    if (name === "@/features/planning/logic") return { UUID: /^[0-9a-f-]{36}$/ };
    return {};
  });
}
const form = (action) => { const f = new FormData(); f.set("action", action); f.set("id", id); return f; };

test("focus actions: flag OFF skips only the construction read; rewards and the session flow are untouched", async () => {
  const prior = process.env.FOCUSLY2_REWARDS_ENABLED; process.env.FOCUSLY2_REWARDS_ENABLED = "true";
  try {
    await withFlag(undefined, async () => {
      const calls = []; const actions = focusActions(calls);
      const finish = await actions.focusAction(form("finish"));
      assert.equal(finish.session.completed, true); assert.equal(finish.focusXp, 1);
      assert.equal(finish.cityPart, null);
      assert.equal("construction" in finish, false, "no construction state is returned when frozen");
      assert.ok(calls.includes("focus_transition") && calls.includes("claim_focus_progression_reward"), "reward claim still runs");
      assert.ok(!calls.includes("get_city_construction"));
      const start = await actions.focusAction(form("start"));
      assert.equal("construction" in start, false); assert.ok(!calls.includes("get_city_construction"));
    });
    await withFlag("true", async () => {
      const calls = []; const actions = focusActions(calls);
      const finish = await actions.focusAction(form("finish"));
      assert.deepEqual(finish.cityPart, part); assert.equal(finish.focusXp, 1);
      assert.deepEqual(finish.construction, constructionState(saved));
      assert.ok(calls.includes("get_city_construction") && calls.includes("claim_focus_progression_reward"));
    });
  } finally { if (prior === undefined) delete process.env.FOCUSLY2_REWARDS_ENABLED; else process.env.FOCUSLY2_REWARDS_ENABLED = prior; }
});

test("construction and story actions are safely unavailable when frozen and never touch the database", async () => {
  let created = 0;
  const base = name => {
    if (name === "next/cache") return { revalidatePath() {} };
    if (name === "./construction") return { isBuildingKey };
    if (name === "./flag") return flagModule;
    if (name === "@/features/planning/logic") return { UUID: /^[0-9a-f-]{36}$/ };
    if (name === "./construction-data") return { getCityConstruction: async () => saved };
    if (name === "./building-story-model") return { buildingStory };
    if (name === "@/lib/supabase/server") {
      return { createClient: async () => {
        created++;
        return { auth: { getUser: async () => ({ data: { user: { id: "owner" } } }) }, rpc: async () => ({ data: null, error: { code: "missing" } }) };
      } };
    }
    return {};
  };
  const actions = moduleAt("../src/features/city/construction-actions.ts", base);
  const story = moduleAt("../src/features/city/building-story-actions.ts", base);
  const prior = process.env.FOCUSLY2_REWARDS_ENABLED; process.env.FOCUSLY2_REWARDS_ENABLED = "true";
  try {
    await withFlag(undefined, async () => {
      assert.deepEqual(await actions.selectConstructionTarget("focus_tower"), { ok: false });
      assert.deepEqual(await actions.retryConstructionReward(id), { ok: false });
      assert.equal(await story.getBuildingStory("focus_tower"), null);
    });
    assert.equal(created, 0, "no client is created while frozen");
    await withFlag("true", async () => {
      assert.deepEqual(await actions.selectConstructionTarget("unknown"), { ok: false });
      assert.deepEqual(await actions.selectConstructionTarget("focus_tower"), { ok: false }, "a missing RPC still fails safely when enabled");
    });
    assert.ok(created >= 1, "the enabled path reaches the database client");
  } finally { if (prior === undefined) delete process.env.FOCUSLY2_REWARDS_ENABLED; else process.env.FOCUSLY2_REWARDS_ENABLED = prior; }
});

test("the Focus page renders the construction target only when the flag is on", () => {
  const page = fs.readFileSync(new URL("../src/app/app/focus/page.tsx", import.meta.url), "utf8");
  assert.match(page, /cityConstructionEnabled\(\)/);
  assert.match(page, /\{cityEnabled && <ConstructionTarget /);
  assert.ok(!/<ConstructionTarget/.test(page.replace(/\{cityEnabled && <ConstructionTarget/, "")), "no unconditional ConstructionTarget");
});

test(".env.example documents the flag as off", () => {
  const env = fs.readFileSync(new URL("../.env.example", import.meta.url), "utf8");
  assert.match(env, /^FOCUSLY_CITY_CONSTRUCTION=false\r?$/m);
});
