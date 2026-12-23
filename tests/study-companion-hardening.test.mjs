import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

// Server-side input cap and the "task completed through chat" signal, at the server-action level (provider and tools stubbed).
process.env.GEMINI_API_KEY = "test-only-key"; process.env.FOCUSLY_AI_PLANNER_MODEL = "test-model";
const stubs = {
  "@/features/study-continuity/preference-actions": `export const experiencePreferences=async()=>({response_length:"short"});`,
  "next/cache": `export const revalidatePath=()=>{};`,
  "./data": `export async function companionStudent(){return {user:{id:"97000000-0000-4000-8000-000000000001"},client:{async rpc(){return {data:{allowed:true},error:null}},from(){return {select(){return this},eq(){return this},update(){return this},async single(){return {data:{id:"97000000-0000-4000-8000-000000000001"},error:null}},async maybeSingle(){return {data:{companion_name:"Buddy",enabled:true,auto_greeting_enabled:true},error:null}}}}}}}`,
  "./provider": `export const companionProviderBusy=()=>false; export const providerFailureKind=()=>({});`,
  "./agent-provider": `export async function interpretAgentMessage(){globalThis.__interpreted=(globalThis.__interpreted??0)+1; return globalThis.__decision;}`,
  "./tools/snapshot": `export async function loadAgentSnapshot(){return {today:"2026-10-04",now:"2026-10-04T10:00:00Z",zone:"Africa/Cairo",goal:120,tasks:[],subjects:[],blocks:[],schedule:[],reminders:[]}}
    export function dayEvents(){return {tasks:[],blocks:[],lessons:[]}}`,
  "./tools/preflight": `export const preflight=calls=>({ok:true,calls});`,
  "./tools/execute": `export async function executeTool(call){ globalThis.__executed=(globalThis.__executed??[]).concat(call.tool);
    return {ok:true,message:"Done: "+call.tool, ...(call.tool==="complete_task"&&globalThis.__newlyCompleted?{taskCompleted:true}:{})}; }`,
};
registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier in stubs) return { url: `data:text/javascript,${encodeURIComponent(stubs[specifier])}`, shortCircuit: true };
  return nextResolve(specifier, context);
} });
const { agentMessage } = await import("../src/features/study-companion/agent-actions.ts");
const { COMPANION_MAX_MESSAGE_CHARS, COMPANION_MAX_OUTPUT_TOKENS, COMPANION_MAX_HISTORY_CHARS } = await import("../src/features/study-companion/limits.ts");
const request = "97000000-0000-4000-8000-000000000099";
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n");

test("the input cap is a named constant (500, equal to the panel's maxLength and the previous server cap)", () => {
  assert.equal(COMPANION_MAX_MESSAGE_CHARS, 500);
  assert.equal(COMPANION_MAX_HISTORY_CHARS, 500);
  assert.match(read("../src/features/study-companion/panel.tsx"), /maxLength=\{500\}/);
  const actions = read("../src/features/study-companion/agent-actions.ts");
  assert.doesNotMatch(actions, /length <= 500/, "no magic number left in the server action");
});

test("a message over the cap is rejected by the server action with a friendly EN/AR message and never reaches the model", async () => {
  globalThis.__interpreted = 0; globalThis.__executed = [];
  const tooLong = "a".repeat(COMPANION_MAX_MESSAGE_CHARS + 1);
  const en = await agentMessage(tooLong, "en", [], null, request);
  const ar = await agentMessage(tooLong, "ar", [], null, request);
  assert.equal(en.ok, false); assert.equal(ar.ok, false);
  assert.match(en.text, /too long.*500 characters/);
  assert.match(ar.text, /طويلة.*500/);
  assert.doesNotMatch(en.text + ar.text, /isn't clear|غير واضح/, "not the old generic message");
  assert.equal(globalThis.__interpreted, 0); assert.deepEqual(globalThis.__executed, []);
  // Exactly at the cap is still accepted (and goes to the model).
  globalThis.__decision = { message: "ok", explicit: false, calls: [] };
  const atCap = await agentMessage("b".repeat(COMPANION_MAX_MESSAGE_CHARS), "en", [], null, request);
  assert.equal(atCap.ok, true); assert.equal(globalThis.__interpreted, 1);
});

test("history turns over the cap and other invalid input keep the existing generic rejection", async () => {
  globalThis.__interpreted = 0;
  const result = await agentMessage("hello", "en", [{ role: "student", text: "c".repeat(COMPANION_MAX_HISTORY_CHARS + 1) }], null, request);
  assert.equal(result.ok, false); assert.match(result.text, /isn't clear/);
  assert.equal((await agentMessage("   ", "en", [], null, request)).ok, false);
  assert.equal(globalThis.__interpreted, 0);
});

test("the Gemini call has a hard output cap (named constant), and nothing else about the call changed", () => {
  assert.equal(COMPANION_MAX_OUTPUT_TOKENS, 4096);
  assert.match(read("../src/features/study-companion/limits.ts"), /INCLUDES THE MODEL'S THINKING TOKENS[\s\S]*NOT tested against the live model/);
  const provider = read("../src/features/study-companion/agent-provider.ts");
  assert.match(provider, /maxOutputTokens: COMPANION_MAX_OUTPUT_TOKENS/);
  assert.match(provider, /temperature: 0\.25/); assert.match(provider, /thinkingLevel: ThinkingLevel\.LOW/);
  assert.match(provider, /retryOptions: \{ attempts: 1 \}/); assert.match(provider, /AbortSignal\.timeout\(22000\)/);
});

test("a task completed through the companion's chat reports taskCompleted; nothing else does", async () => {
  globalThis.__executed = [];
  globalThis.__decision = { message: "", explicit: true, calls: [{ tool: "complete_task", args: { query: "Physics" } }] };
  globalThis.__newlyCompleted = true;
  const done = await agentMessage("Mark my Physics task as done", "en", [], null, request);
  assert.equal(done.ok, true); assert.equal(done.taskCompleted, true); assert.deepEqual(globalThis.__executed, ["complete_task"]);
  globalThis.__newlyCompleted = false; globalThis.__executed = [];
  const already = await agentMessage("Mark my Physics task as done", "en", [], null, request);
  assert.equal(already.ok, true); assert.equal("taskCompleted" in already, false);
  globalThis.__decision = { message: "", explicit: true, calls: [{ tool: "create_task", args: { title: "Chemistry", day: "tomorrow" } }] };
  const created = await agentMessage("Add a Chemistry task tomorrow", "en", [], null, request);
  assert.equal(created.ok, true); assert.equal("taskCompleted" in created, false);
});

test("the panel dispatches the same focusly-task-completed event the Tasks view uses when the server reports a completion", () => {
  const panel = read("../src/features/study-companion/panel.tsx");
  const state = read("../src/features/study-companion/state.ts");
  const workspace = read("../src/features/planning/workspace.tsx");
  assert.match(state, /COMPANION_TASK_COMPLETED_EVENT = "focusly-task-completed"/);
  assert.match(panel, /if \(result\.taskCompleted\) window\.dispatchEvent\(new Event\(COMPANION_TASK_COMPLETED_EVENT\)\)/);
  assert.match(workspace, /new Event\(COMPANION_TASK_COMPLETED_EVENT\)/);
  const show = panel.slice(panel.indexOf("function showAgentResult"), panel.indexOf("function confirmAgent"));
  assert.ok(show.indexOf("if (!result.ok) return;") < show.indexOf("result.taskCompleted"), "only successful results can celebrate");
  // Confirmed proposals and chosen candidates also flow through showAgentResult, so they celebrate too.
  assert.ok(panel.includes("showAgentResult(await confirmAgentCalls(") && panel.includes("showAgentResult(await chooseAgentCandidate("));
});
