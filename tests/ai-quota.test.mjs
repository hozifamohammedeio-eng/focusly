// The limit is consulted before every provider request: helper, companion, planner and the weekly report function.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";

process.env.GEMINI_API_KEY = "test-only-key"; process.env.FOCUSLY_AI_PLANNER_MODEL = "test-model";
const stubs = {
  "@/features/study-continuity/preference-actions": `export const experiencePreferences=async()=>({response_length:"short"});`,
  "next/cache": `export const revalidatePath=()=>{};`,
  "./data": `export async function companionStudent(){return {user:{id:"97000000-0000-4000-8000-000000000001"},client:{async rpc(name,args){globalThis.__rpc.push([name,args.p_feature]); if(globalThis.__rpcThrows)throw new Error("down"); return globalThis.__quota;},from(){return {select(){return this},eq(){return this},async maybeSingle(){return {data:{companion_name:"Buddy",enabled:true,auto_greeting_enabled:true},error:null}}}}}}}`,
  "./provider": `export const companionProviderBusy=()=>false; export const providerFailureKind=()=>({});`,
  "./agent-provider": `export async function interpretAgentMessage(){globalThis.__modelCalls++; return {message:"ok",explicit:false,calls:[]};}`,
  "./tools/snapshot": `export async function loadAgentSnapshot(){return {today:"2026-12-21",now:"2026-12-21T10:00:00Z",zone:"Africa/Cairo",goal:120,tasks:[],subjects:[],blocks:[],schedule:[],reminders:[]}}
    export function dayEvents(){return {tasks:[],blocks:[],lessons:[]}}`,
  "./tools/preflight": `export const preflight=calls=>({ok:true,calls});`,
  "./tools/execute": `export async function executeTool(){return {ok:true,message:"done"}}`,
};
registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier in stubs) return { url: `data:text/javascript,${encodeURIComponent(stubs[specifier])}`, shortCircuit: true };
  return nextResolve(specifier, context);
} });
const { consumeAiQuota, AI_LIMIT_MESSAGE } = await import("../src/features/ai/quota.ts");
const { agentMessage } = await import("../src/features/study-companion/agent-actions.ts");
const request = "97000000-0000-4000-8000-000000000099";
const ask = (locale = "en") => agentMessage("Please help me organize my chemistry revision", locale, [], null, request);
const reset = (quota, throws = false) => Object.assign(globalThis, { __rpc: [], __modelCalls: 0, __quota: quota, __rpcThrows: throws });

test("helper: allows only an explicit yes and fails closed on everything else", async () => {
  const client = (reply) => ({ rpc: async () => reply });
  assert.deepEqual(await consumeAiQuota(client({ data: { allowed: true }, error: null }), "companion"), { allowed: true });
  assert.deepEqual(await consumeAiQuota(client({ data: { allowed: false, reason: "day" }, error: null }), "planner"), { allowed: false, reason: "day" });
  for (const broken of [client({ data: null, error: { code: "PGRST202" } }), client({ data: {}, error: null }), client({ data: { allowed: "yes" }, error: null }), undefined, {}])
    assert.deepEqual(await consumeAiQuota(broken, "companion"), { allowed: false, reason: "unavailable" });
});

test("companion: the limit is checked before the model, and a refusal never reaches it (EN and AR)", async () => {
  for (const [reason, locale] of [["day", "en"], ["day", "ar"], ["minute", "en"]]) {
    reset({ data: { allowed: false, reason }, error: null });
    const result = await ask(locale);
    assert.equal(result.ok, false); assert.equal(result.text, AI_LIMIT_MESSAGE[reason][locale]);
    assert.equal(globalThis.__modelCalls, 0); assert.deepEqual(globalThis.__rpc, [["consume_ai_quota", "companion"]]);
  }
  reset({ data: null, error: { code: "PGRST202" } });
  assert.equal((await ask()).text, AI_LIMIT_MESSAGE.unavailable.en); assert.equal(globalThis.__modelCalls, 0);
  reset(undefined, true);
  assert.equal((await ask()).ok, false); assert.equal(globalThis.__modelCalls, 0);
  reset({ data: { allowed: true }, error: null });
  assert.equal((await ask()).ok, true); assert.equal(globalThis.__modelCalls, 1);
});

test("companion: shortcuts that need no AI do not use up the limit", async () => {
  reset({ data: { allowed: false, reason: "day" }, error: null });
  assert.equal((await agentMessage("what do I have tomorrow?", "en", [], null, request)).ok, true);
  assert.deepEqual(globalThis.__rpc, []);
});

test("planner: consumes its own limit after validation and before the provider, with both refusal messages", () => {
  const source = readFileSync(new URL("../src/features/ai-planner/actions.ts", import.meta.url), "utf8");
  const quota = source.indexOf('consumeAiQuota(ctx.client, "planner")'), provider = source.indexOf("await requestPlan(");
  assert.ok(quota > source.indexOf("hasWorkload(input)") && quota < provider, "checked after validation, before the request");
  assert.match(source, /"limit_day"[\s\S]{0,60}"limit_minute"/);
});

// Run the real Edge Function source with stubbed Deno and Supabase, to check the order: cache, then limit, then work.
async function weekly({ cached = null, quota, quotaError = null }) {
  const calls = { rpc: [], inserts: 0, authorization: null };
  let handler;
  const builder = (table) => {
    const query = { select() { return query; }, eq() { return query; }, gte() { return query; }, lt() { return query; }, is() { return query; }, order() { return query; }, limit() { return query; },
      maybeSingle: async () => ({ data: table === "weekly_ai_reports" ? cached : null }), single: async () => ({ data: {}, error: null }),
      insert(row) { calls.inserts++; return { select: () => ({ single: async () => ({ data: row, error: null }) }) }; },
      then(resolve) { resolve({ data: [], error: null }); } };
    return query;
  };
  globalThis.__createClient = (_url, _key, options) => ({
    auth: { getUser: async () => ({ data: { user: { id: "u1" } }, error: null }) },
    from: builder,
    rpc: async (name, args) => { calls.rpc.push([name, args.p_feature]); calls.authorization = options?.global?.headers?.Authorization ?? null; return { data: quota, error: quotaError }; },
  });
  globalThis.Deno = { env: { get: (name) => (name === "ANTHROPIC_API_KEY" ? "" : "stub") }, serve: (fn) => { handler = fn; } };
  const source = readFileSync(new URL("../supabase/functions/generate-weekly-report/index.ts", import.meta.url), "utf8")
    .replace(/^import "jsr:[^\n]*\n/m, "").replace(/^import \{ createClient \} from "npm:[^\n]*\n/m, "const createClient = globalThis.__createClient;\n");
  await import(`data:text/javascript,${encodeURIComponent(stripTypeScriptTypes(source))}#${Math.random()}`);
  const run = async (body) => handler(new Request("https://example.test", { method: "POST", headers: { Authorization: "Bearer user-token" }, body: JSON.stringify(body) }));
  return { run, calls };
}

test("weekly report function: force:true cannot skip the limit, and the limit is charged to the caller", async () => {
  const refused = await weekly({ cached: { id: "r" }, quota: { allowed: false, reason: "day" } });
  const response = await refused.run({ force: true });
  assert.equal(response.status, 429); assert.equal((await response.json()).reason, "day"); assert.equal(refused.calls.inserts, 0);
  assert.deepEqual(refused.calls.rpc, [["consume_ai_quota", "weekly_report"]]); assert.equal(refused.calls.authorization, "Bearer user-token");
});

test("weekly report function: a cached report is free; an allowed request generates; a broken counter blocks", async () => {
  const cached = await weekly({ cached: { id: "r" }, quota: { allowed: false } });
  assert.equal((await cached.run({})).status, 200); assert.deepEqual(cached.calls.rpc, []);
  const allowed = await weekly({ quota: { allowed: true } });
  assert.equal((await allowed.run({ force: true })).status, 200); assert.equal(allowed.calls.inserts, 1);
  const broken = await weekly({ quota: null, quotaError: { code: "PGRST202" } });
  assert.equal((await broken.run({ force: true })).status, 503); assert.equal(broken.calls.inserts, 0);
});
