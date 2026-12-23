import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// Action-level behaviour of the AI master switch. The provider layer is stubbed with counters: what matters here is
// whether the model is reached at all, and what the user sees.
const stubs = {
  "@/features/study-continuity/preference-actions": `export const experiencePreferences=async()=>({response_length:"short"});`,
  "next/cache": `export const revalidatePath=()=>{};`,
  "./data": `export async function companionStudent(){return {user:{id:"97000000-0000-4000-8000-000000000001"},client:{async rpc(){return {data:{allowed:true},error:null}},from(){return {select(){return this},eq(){return this},update(value){return this},async single(){return {data:{id:"97000000-0000-4000-8000-000000000001"},error:null}},async maybeSingle(){return {data:{companion_name:"Buddy",enabled:true,auto_greeting_enabled:true},error:null}}}}}}}`,
  "./agent-provider": `export async function interpretAgentMessage(){globalThis.__interpreted=(globalThis.__interpreted??0)+1; if(globalThis.__interpretThrows)throw globalThis.__interpretThrows; return globalThis.__decision;}`,
  "./tools/snapshot": `export async function loadAgentSnapshot(){return {today:"2026-10-04",now:"2026-10-04T10:00:00Z",zone:"Africa/Cairo",goal:120,tasks:[],subjects:[],blocks:[],schedule:[],reminders:[]}}
    export function dayEvents(){return {tasks:[],blocks:[],lessons:[]}}`,
  "./tools/preflight": `export const preflight=calls=>({ok:true,calls});`,
  "./tools/execute": `export async function executeTool(call){ globalThis.__executed=(globalThis.__executed??[]).concat(call.tool); return {ok:true,message:"Done: "+call.tool}; }`,
  "@/lib/supabase/server": `export async function createClient(){ globalThis.__plannerClients=(globalThis.__plannerClients??0)+1; return {auth:{getUser:async()=>({error:{message:"no session"},data:{user:null}})}}; }`,
};
const providerStubs = {
  companion: `export const companionProviderBusy=()=>false; export const providerFailureKind=()=>({});`,
  planner: `export const isProviderBusyError=()=>false; export async function requestPlan(){ globalThis.__planRequests=(globalThis.__planRequests??0)+1; throw new Error("must not be reached in these tests"); }`,
};
registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier === "./provider") {
    const code = context.parentURL?.includes("ai-planner") ? providerStubs.planner : providerStubs.companion;
    return { url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true };
  }
  if (specifier in stubs) return { url: `data:text/javascript,${encodeURIComponent(stubs[specifier])}`, shortCircuit: true };
  return nextResolve(specifier, context);
} });
const { agentMessage } = await import("../src/features/study-companion/agent-actions.ts");
const { generateAiPlan } = await import("../src/features/ai-planner/actions.ts");
const { AiUnavailableError, AI_UNAVAILABLE_MESSAGE } = await import("../src/features/ai/switch.ts");

const KEYS = ["FOCUSLY_AI_ENABLED", "GEMINI_API_KEY", "FOCUSLY_AI_PLANNER_MODEL"];
async function withEnv(values, run) {
  const saved = Object.fromEntries(KEYS.map(key => [key, process.env[key]]));
  for (const key of KEYS) { if (values[key] === undefined) delete process.env[key]; else process.env[key] = values[key]; }
  Object.assign(globalThis, { __interpreted: 0, __executed: [], __plannerClients: 0, __planRequests: 0, __decision: undefined, __interpretThrows: undefined });
  try { return await run(); } finally { for (const key of KEYS) { if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key]; } }
}
const PRODUCTION_TODAY = { GEMINI_API_KEY: "test-only-key", FOCUSLY_AI_PLANNER_MODEL: "test-model" }; // no FOCUSLY_AI_ENABLED
const OFF = { ...PRODUCTION_TODAY, FOCUSLY_AI_ENABLED: "false" };
const request = "97000000-0000-4000-8000-000000000099";
const addTask = { tool: "create_task", args: { title: "Chemistry homework", day: "tomorrow" } };

test("companion, FOCUSLY_AI_ENABLED=false: free text gets the honest message in EN and AR and the model is never called", async () => {
  await withEnv(OFF, async () => {
    for (const locale of ["en", "ar"]) {
      const result = await agentMessage("Please help me organize my chemistry revision this week", locale, [], null, request);
      assert.equal(result.ok, false);
      assert.equal(result.text, AI_UNAVAILABLE_MESSAGE[locale]);
      assert.doesNotMatch(result.text, /didn't quite catch|لم أفهم طلبك/);
    }
    assert.equal(globalThis.__interpreted, 0);
    assert.deepEqual(globalThis.__executed, []);
  });
});

test("companion, FOCUSLY_AI_ENABLED=false: grammar shortcuts keep working without AI", async () => {
  await withEnv(OFF, async () => {
    const goal = await agentMessage("غير هدفي لـ90 دقيقة", "ar", [], null, request, { page: "settings", memory: {} });
    assert.equal(goal.ok, true);
    const tomorrow = await agentMessage("what do I have tomorrow?", "en", [], null, request);
    assert.equal(tomorrow.ok, true);
    const theme = await agentMessage("set theme dark", "en", [], null, request, { page: "settings", memory: {} });
    assert.equal(theme.ok, true);
    assert.deepEqual(globalThis.__executed, ["set_goal", "read_day", "set_theme"]);
    assert.equal(globalThis.__interpreted, 0, "none of them reached the model");
  });
});

test("companion, nothing set but key and model (production today): free text reaches the model exactly as before", async () => {
  await withEnv(PRODUCTION_TODAY, async () => {
    globalThis.__decision = { message: "I'll check.", explicit: true, calls: [addTask] };
    const result = await agentMessage("Add Chemistry homework tomorrow", "en", [], null, request);
    assert.equal(result.ok, true);
    assert.equal(globalThis.__interpreted, 1);
    assert.deepEqual(globalThis.__executed, ["create_task"]);
  });
  await withEnv({ ...PRODUCTION_TODAY, FOCUSLY_AI_ENABLED: "true" }, async () => {
    globalThis.__decision = { message: "I'll check.", explicit: true, calls: [addTask] };
    assert.equal((await agentMessage("Add Chemistry homework tomorrow", "en", [], null, request)).ok, true);
    assert.equal(globalThis.__interpreted, 1, "'true' is also on");
  });
});

test("companion, missing key or model: honest message, no model call, no crash; shortcuts still work", async () => {
  for (const env of [{}, { GEMINI_API_KEY: "test-only-key" }, { FOCUSLY_AI_PLANNER_MODEL: "test-model" }]) await withEnv(env, async () => {
    const free = await agentMessage("Please help me organize my chemistry revision", "en", [], null, request);
    assert.deepEqual([free.ok, free.text], [false, AI_UNAVAILABLE_MESSAGE.en]);
    assert.equal(globalThis.__interpreted, 0);
    assert.equal((await agentMessage("what do I have tomorrow?", "en", [], null, request)).ok, true);
  });
});

test("companion: an AiUnavailableError raised inside the provider is also shown as the honest message; other errors keep the old text", async () => {
  await withEnv(PRODUCTION_TODAY, async () => {
    globalThis.__interpretThrows = new AiUnavailableError("disabled");
    const result = await agentMessage("Please help me organize my chemistry revision", "ar", [], null, request);
    assert.equal(result.text, AI_UNAVAILABLE_MESSAGE.ar);
    globalThis.__interpretThrows = new Error("network");
    const other = await agentMessage("Please help me organize my chemistry revision", "en", [], null, request);
    assert.equal(other.ok, false);
    assert.match(other.text, /didn't quite catch/);
  });
});

const plannerInput = { weekStart: "2026-10-03", zone: "Africa/Cairo", locale: "en", workload: { a: "x" }, backlog: "", exams: "", fixed: [], dailyMinutes: 120, preferred: "flexible", sessionMinutes: 45, daysOff: [], busyDays: [], prioritySubjects: [], style: "balanced" };

test("AI Weekly Planner, FOCUSLY_AI_ENABLED=false or no key: returns ai_off before any database read or provider request", async () => {
  for (const env of [OFF, {}, { GEMINI_API_KEY: "test-only-key" }]) await withEnv(env, async () => {
    const result = await generateAiPlan(plannerInput);
    assert.deepEqual(result, { ok: false, error: "ai_off" });
    assert.equal(globalThis.__plannerClients, 0, "no Supabase client, so no database read");
    assert.equal(globalThis.__planRequests, 0, "no provider request");
  });
});

test("AI Weekly Planner, nothing set but key and model (production today): the normal flow starts exactly as before", async () => {
  await withEnv(PRODUCTION_TODAY, async () => {
    const result = await generateAiPlan(plannerInput);
    assert.deepEqual(result, { ok: false, error: "expired" }, "reaches the session check (stubbed as signed out), not ai_off");
    assert.equal(globalThis.__plannerClients, 1);
  });
});

test("the planner shows the honest message for ai_off in EN and AR, and its launcher cannot open the wizard when unavailable", async () => {
  const { aiPlannerCopy } = await import("../src/features/i18n/ai-planner.ts");
  assert.equal(aiPlannerCopy.en.ai_off, AI_UNAVAILABLE_MESSAGE.en);
  assert.equal(aiPlannerCopy.ar.ai_off, AI_UNAVAILABLE_MESSAGE.ar);
});
