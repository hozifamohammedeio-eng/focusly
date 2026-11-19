import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { registerHooks } from "node:module";

// A fake SDK that counts every client constructed and every provider request made.
const fakeSdk = `
  export const ThinkingLevel = { LOW: "LOW" };
  export class ApiError extends Error { constructor(status) { super("x"); this.status = status; } }
  export class GoogleGenAI {
    constructor() { globalThis.__clients = (globalThis.__clients ?? 0) + 1; }
    models = { generateContent: async () => { globalThis.__requests = (globalThis.__requests ?? 0) + 1; return { text: "{}" }; } };
  }
`;
registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
  if (specifier === "@google/genai") return { url: `data:text/javascript,${encodeURIComponent(fakeSdk)}`, shortCircuit: true };
  return nextResolve(specifier, context);
} });
const { aiEnabled, aiAvailability, requireAi, AiUnavailableError, isAiUnavailable, AI_UNAVAILABLE_MESSAGE } = await import("../src/features/ai/switch.ts");
const { configuredGemini } = await import("../src/features/ai-planner/gemini.ts");
const { requestPlan } = await import("../src/features/ai-planner/provider.ts");
const { interpretAgentMessage } = await import("../src/features/study-companion/agent-provider.ts");

const KEYS = ["FOCUSLY_AI_ENABLED", "GEMINI_API_KEY", "FOCUSLY_AI_PLANNER_MODEL"];
function withEnv(values, run) {
  const saved = Object.fromEntries(KEYS.map(key => [key, process.env[key]]));
  for (const key of KEYS) { if (values[key] === undefined) delete process.env[key]; else process.env[key] = values[key]; }
  globalThis.__clients = 0; globalThis.__requests = 0;
  const restore = () => { for (const key of KEYS) { if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key]; } };
  try { const result = run(); if (result?.then) return result.finally(restore); restore(); return result; } catch (error) { restore(); throw error; }
}
// "ON" = how production runs today: key and model set, FOCUSLY_AI_ENABLED not set at all.
const ON = { GEMINI_API_KEY: "test-only-key", FOCUSLY_AI_PLANNER_MODEL: "test-model" };
const OFF = { ...ON, FOCUSLY_AI_ENABLED: "false" };
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n");

test("AI is ON unless FOCUSLY_AI_ENABLED is exactly 'false' (case-sensitive); unset means enabled, so production is unchanged", () => {
  for (const value of [undefined, "", "true", "TRUE", "FALSE", "False", "0", "no", "off", " false", "false "]) withEnv({ ...ON, FOCUSLY_AI_ENABLED: value }, () => {
    assert.equal(aiEnabled(), true, JSON.stringify(value));
    assert.equal(aiAvailability(), "ready", JSON.stringify(value));
  });
  withEnv(OFF, () => { assert.equal(aiEnabled(), false); assert.equal(aiAvailability(), "disabled"); });
  // The key check is independent of the switch: missing key or model is "unconfigured" (honest message, no crash).
  withEnv({ FOCUSLY_AI_PLANNER_MODEL: "test-model" }, () => assert.equal(aiAvailability(), "unconfigured"));
  withEnv({ GEMINI_API_KEY: "test-only-key" }, () => assert.equal(aiAvailability(), "unconfigured"));
  withEnv({ ...ON, FOCUSLY_AI_PLANNER_MODEL: "" }, () => assert.equal(aiAvailability(), "unconfigured"));
  withEnv({ ...OFF, GEMINI_API_KEY: undefined }, () => assert.equal(aiAvailability(), "disabled"), "switch off wins");
  assert.equal(AI_UNAVAILABLE_MESSAGE.en, "The AI assistant isn't available right now.");
  assert.ok(AI_UNAVAILABLE_MESSAGE.ar.length > 10);
});

test("with FOCUSLY_AI_ENABLED=false no provider client is constructed and no request is made, even with a key and model configured", async () => {
  await withEnv(OFF, async () => {
    assert.throws(() => requireAi(), AiUnavailableError);
    assert.throws(() => configuredGemini(), error => isAiUnavailable(error) && error.reason === "disabled");
    await assert.rejects(requestPlan({ workload: { a: "x" }, backlog: "", exams: "", fixed: [], prioritySubjects: [], locale: "en" }, [], []), isAiUnavailable);
    await assert.rejects(interpretAgentMessage("hello", "en", { today: "2026-10-04", now: "2026-10-04T10:00:00Z", zone: "UTC", goal: 120, tasks: [], subjects: [], blocks: [], schedule: [], reminders: [] }, []), isAiUnavailable);
    assert.equal(globalThis.__clients, 0, "no GoogleGenAI client was ever created");
    assert.equal(globalThis.__requests, 0, "no generateContent request was ever made");
  });
});

test("with no key or model (switch unset) the factory refuses as unconfigured instead of crashing, and makes no request", () => {
  withEnv({}, () => {
    assert.throws(() => configuredGemini(), error => isAiUnavailable(error) && error.reason === "unconfigured");
    assert.equal(globalThis.__clients, 0); assert.equal(globalThis.__requests, 0);
  });
});

test("with nothing set but the key and model (production today) the provider is reachable exactly as before", () => {
  withEnv(ON, () => { const { model } = configuredGemini(); assert.equal(model, "test-model"); assert.equal(globalThis.__clients, 1); });
});

// ---- exhaustive static proof: every path that can reach an AI provider -------------------------------------------------
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) { const path = join(dir, name); if (statSync(path).isDirectory()) walk(path, out); else if (/\.(ts|tsx)$/.test(name)) out.push(path); }
  return out;
}
const files = walk(join(process.cwd(), "src")).map(path => ({ path: path.replace(process.cwd() + "\\", "").replace(/\\/g, "/"), text: readFileSync(path, "utf8") }));
const containing = (re) => files.filter(file => re.test(file.text)).map(file => file.path).sort();

test("every AI provider call site is known, and each one obtains its client only from the gated factory", () => {
  assert.deepEqual(containing(/\.generateContent\(/), ["src/features/ai-planner/provider.ts", "src/features/study-companion/agent-provider.ts"]);
  assert.deepEqual(containing(/new GoogleGenAI\(/), ["src/features/ai-planner/gemini.ts"], "the only place a provider client is created");
  assert.deepEqual(containing(/from "@google\/genai"/), ["src/features/ai-planner/gemini.ts", "src/features/ai-planner/provider.ts", "src/features/study-companion/agent-provider.ts", "src/features/study-companion/provider.ts"]);
  for (const path of ["src/features/ai-planner/provider.ts", "src/features/study-companion/agent-provider.ts"]) {
    const text = files.find(file => file.path === path).text;
    assert.match(text, /configuredGemini\(\)/, `${path} gets its client from configuredGemini()`);
    assert.ok(text.indexOf("configuredGemini()") < text.indexOf(".generateContent("), `${path}: factory runs before the request`);
  }
  // The factory's first action is the master switch.
  const factory = read("../src/features/ai-planner/gemini.ts");
  assert.ok(factory.indexOf("requireAi()") > -1 && factory.indexOf("requireAi()") < factory.indexOf("process.env.GEMINI_API_KEY"));
  assert.ok(factory.indexOf("requireAi()") < factory.indexOf("new GoogleGenAI("));
  // No other provider SDKs or raw HTTP to a model API.
  assert.deepEqual(containing(/api\.openai|anthropic|generativelanguage\.googleapis|@ai-sdk|openai/i), []);
});

test("entry points: companion free text, AI Weekly Planner and the weekly report are each gated before their request", () => {
  const companion = read("../src/features/study-companion/agent-actions.ts");
  assert.ok(companion.indexOf('aiAvailability() !== "ready"') > -1);
  assert.ok(companion.indexOf('aiAvailability() !== "ready"') < companion.indexOf("await interpretAgentMessage("), "companion: checked before the model call");
  assert.ok(companion.indexOf("fastDecision(") < companion.indexOf('aiAvailability() !== "ready"'), "companion: grammar shortcuts run before the AI gate, so they keep working");
  const planner = read("../src/features/ai-planner/actions.ts");
  const generate = planner.slice(planner.indexOf("export async function generateAiPlan"), planner.indexOf("export async function saveAiPlan"));
  assert.ok(generate.indexOf('aiAvailability() !== "ready"') > -1 && generate.indexOf('aiAvailability() !== "ready"') < generate.indexOf("await context(input)"), "planner: before any database read");
  assert.ok(generate.indexOf('aiAvailability() !== "ready"') < generate.indexOf("requestPlan("));
  const report = read("../src/features/focus/weekly-ai-report.tsx");
  const fn = report.slice(report.indexOf("async function generateReport()"), report.indexOf("async function downloadPdf()"));
  assert.ok(fn.indexOf("if (!aiEnabled)") > -1 && fn.indexOf("if (!aiEnabled)") < fn.indexOf("functions.invoke"), "report: guard comes before the function call");
  assert.equal(containing(/functions\.invoke(?:<[^>]*>)?\(\s*"generate-weekly-report"/).join(), "src/features/focus/weekly-ai-report.tsx");
  assert.match(read("../src/app/app/statistics/page.tsx"), /aiEnabled=\{aiEnabled\(\)\}/);
  // The only other edge-function call in the app is the push-notification test, which is not an AI call.
  assert.deepEqual(containing(/functions\.invoke(?:<[^>]*>)?\(/), ["src/features/focus/weekly-ai-report.tsx", "src/features/schedule/push-notifications.tsx"]);
  assert.match(read("../src/features/schedule/push-notifications.tsx"), /"send-test-push"/);
});

test("the switch is server-only: no NEXT_PUBLIC variable, and client components only receive a server-computed boolean", () => {
  assert.deepEqual(containing(/NEXT_PUBLIC_[A-Z_]*AI/), []);
  const launcher = read("../src/features/ai-planner/launcher.tsx");
  assert.ok(launcher.startsWith('"use client"') && !/process\.env/.test(launcher));
  assert.match(launcher, /available && open/);
  assert.match(read("../src/features/planning/data.ts"), /aiAvailable: aiAvailability\(\) === "ready"/);
  assert.match(read("../src/features/planning/workspace.tsx"), /available=\{data\.aiAvailable === true\}/);
  assert.match(read("../.env.example"), /FOCUSLY_AI_ENABLED=/);
});
