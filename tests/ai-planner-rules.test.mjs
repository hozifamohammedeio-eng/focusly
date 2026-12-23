// The AI planner's hard rules, enforced on the server whatever the model returns: nothing before "now" in the student's
// timezone, no session longer than the chosen length, and an explanation that only states what was verified.
// Scenario from the manual TEST run: Monday 2026-12-21, 22:50 Cairo, sessions of 45 minutes.
import { afterEach, beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

process.env.GEMINI_API_KEY = "test-only-key"; process.env.FOCUSLY_AI_PLANNER_MODEL = "test-model";
const owner = "97000000-0000-4000-8000-000000000001";
const chem = "97000000-0000-4000-8000-0000000000c1", arabic = "97000000-0000-4000-8000-0000000000a1";
const subjects = [{ id: chem, name: "Chemistry", archived_at: null }, { id: arabic, name: "Arabic", archived_at: null }];

const query = rows => { const q = { select: () => q, eq: () => q, is: () => q, order: () => q, range: () => q,
  single: async () => ({ data: rows[0] ?? null, error: null }), then: (a, b) => Promise.resolve({ data: rows, error: null }).then(a, b) }; return q; };
globalThis.__saved = [];
globalThis.__client = {
  auth: { getUser: async () => ({ data: { user: { id: owner } }, error: null }) },
  from: table => query(({ profiles: [{ onboarding_completed: true }], user_settings: [{ time_zone: "Africa/Cairo" }], subjects, study_blocks: [] })[table] ?? []),
  rpc: async (name, args) => {
    if (name === "save_ai_weekly_plan") { globalThis.__saved.push(args.p_payload); return { data: { tasks: 1, sessions: 1, alreadySaved: false }, error: null }; }
    return { data: { allowed: true }, error: null };
  },
};
const js = code => ({ url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true });
registerHooks({ resolve(specifier, context, next) {
  if (specifier === "next/cache") return js("export const revalidatePath=()=>{};");
  if (specifier === "@/lib/supabase/server") return js("export const createClient=async()=>globalThis.__client;");
  if (specifier === "./provider" && context.parentURL?.includes("ai-planner"))
    return js(`export const isProviderBusyError=()=>false; export async function requestPlan(input, subjects, existing, current, adjustment, options){
      globalThis.__asked.push({ input, current, adjustment, options }); return globalThis.__replies.shift() ?? globalThis.__replies.last; }`);
  return next(specifier, context);
} });

const model = await import("../src/features/ai-planner/model.ts");
const { generateAiPlan, saveAiPlan } = await import("../src/features/ai-planner/actions.ts");
const { aiPlannerCopy } = await import("../src/features/i18n/ai-planner.ts");
const explain = await import("../src/features/ai-planner/explain.ts").catch(() => ({}));

const at = iso => Date.parse(iso);
const MON_2250 = at("2026-12-21T20:50:00Z"); // 22:50 in Cairo (UTC+2)
const input = { weekStart: "2026-12-19", zone: "Africa/Cairo", locale: "ar", workload: { [chem]: "محاضرة وواجب" }, backlog: "", exams: "",
  fixed: [], dailyMinutes: 120, preferred: "flexible", sessionMinutes: 45, daysOff: [], busyDays: [], prioritySubjects: [], style: "balanced" };
const item = (id, minutes, subjectId = chem) => ({ id, subjectId, title: `Work ${id}`, type: "lecture", estimatedMinutes: minutes, priority: "medium", isBacklog: false, deadline: null });
const session = (id, workItemId, date, start, end, subjectId = chem) => ({ id, workItemId, subjectId, title: `Session ${id}`, date, start, end, type: "lecture" });
const claim = ["Every session respects the 45 minute maximum."];
/** What the TEST run produced: both 90-minute sessions on days that were already over, with a reassuring explanation. */
const badPlan = () => ({ items: [item("a", 90), item("b", 90)], summary: "Balanced week", reasoning: claim,
  sessions: [session("s1", "a", "2026-12-19", "10:00", "11:30"), session("s2", "b", "2026-12-20", "10:00", "11:30")] });
const goodPlan = () => ({ items: [item("a", 90), item("b", 90)], summary: "Balanced week", reasoning: claim,
  sessions: [session("s1", "a", "2026-12-22", "10:00", "10:45"), session("s2", "a", "2026-12-22", "11:00", "11:45"),
    session("s3", "b", "2026-12-23", "10:00", "10:45"), session("s4", "b", "2026-12-23", "11:00", "11:45")] });
const replies = (...list) => { globalThis.__replies = list; globalThis.__replies.last = list.at(-1); globalThis.__asked = []; };
const minutesOf = s => (Number(s.end.slice(0, 2)) * 60 + Number(s.end.slice(3))) - (Number(s.start.slice(0, 2)) * 60 + Number(s.start.slice(3)));
const startMs = s => Date.parse(`${s.date}T${s.start}:00+02:00`);

beforeEach(() => { mock.timers.enable({ apis: ["Date"], now: MON_2250 }); globalThis.__saved = []; });
afterEach(() => mock.timers.reset());

// ---- 1. nothing before now ----------------------------------------------------------------------------------------
test("sessions on days that are already over are rejected by the server, and the model is told why on the retry", async () => {
  replies(badPlan(), goodPlan());
  const result = await generateAiPlan(input);
  assert.equal(result.ok, true);
  assert.ok(result.plan.sessions.every(s => startMs(s) >= MON_2250), "no session starts before now");
  assert.equal(globalThis.__asked.length, 2);
  assert.match(String(globalThis.__asked[1].options.feedback), /before|earliest|past/i);
});

test("a model that keeps returning past sessions gets no plan at all", async () => {
  replies(badPlan());
  const result = await generateAiPlan(input);
  assert.equal(result.ok, false);
});

test("no past hours today: 22:50 now, so a 22:55 start is refused and 23:00 is the first allowed start", () => {
  const one = (start, end) => ({ items: [item("a", 45)], summary: "x", reasoning: ["y"], sessions: [session("s1", "a", "2026-12-21", start, end)] });
  const check = (plan) => model.validatePlan(plan, input, new Set([chem, arabic]), [], { now: MON_2250, lead: 10 });
  assert.equal(check(one("22:00", "22:45")).ok, false);
  assert.equal(check(one("22:55", "23:40")).ok, false);
  assert.equal(check(one("23:00", "23:45")).ok, true);
  // Saving is strict about "now" itself, so a plan that was valid when generated survives a short review.
  assert.equal(model.validatePlan(one("23:00", "23:45"), input, new Set([chem]), [], { now: MON_2250 + 5 * 60000 }).ok, true);
  assert.equal(model.validatePlan(one("23:00", "23:45"), input, new Set([chem]), [], { now: MON_2250 + 11 * 60000 }).ok, false);
});

test("a week that has not started yet is not affected by the past rule", () => {
  const next = { ...input, weekStart: "2026-12-26" };
  const plan = { items: [item("a", 45)], summary: "x", reasoning: ["y"], sessions: [session("s1", "a", "2026-12-26", "08:00", "08:45")] };
  assert.equal(model.validatePlan(plan, next, new Set([chem]), [], { now: MON_2250, lead: 10 }).ok, true);
});

// ---- 2. the chosen session length ---------------------------------------------------------------------------------
test("a 90-minute session is refused when the student chose 45, and work is split into several sessions", () => {
  const ids = new Set([chem]);
  const long = { items: [item("a", 90)], summary: "x", reasoning: ["y"], sessions: [session("s1", "a", "2026-12-22", "10:00", "11:30")] };
  const check = plan => model.validatePlan(plan, input, ids, [], { now: MON_2250, lead: 10 });
  assert.equal(check(long).ok, false);
  assert.equal(check({ ...long, sessions: [session("s1", "a", "2026-12-22", "10:00", "10:45"), session("s2", "a", "2026-12-22", "11:00", "11:45")] }).ok, true);
  assert.equal(model.validatePlan(long, { ...input, sessionMinutes: 90 }, ids, [], { now: MON_2250, lead: 10 }).ok, true);
  assert.equal(model.validatePlan(long, { ...input, sessionMinutes: 60 }, ids, [], { now: MON_2250, lead: 10 }).ok, false);
});

test("the explanation is written from what was verified, not from the model's claim", async () => {
  replies(goodPlan());
  const result = await generateAiPlan(input);
  assert.equal(result.ok, true);
  assert.notDeepEqual(result.plan.reasoning, claim);
  assert.notEqual(result.plan.summary, "Balanced week");
  const text = result.plan.reasoning.join(" ");
  assert.match(text, /45/);
  assert.ok(result.plan.sessions.every(s => minutesOf(s) <= 45), "what the text says is true of the plan");
  assert.ok(result.plan.reasoning.length <= 5 && result.plan.reasoning.every(line => line.length <= 300));
  assert.equal(typeof explain.explainPlan, "function");
});

test("a student who chose 90 minutes can get a 90-minute session, and the explanation says 90", async () => {
  replies({ items: [item("a", 90)], summary: "x", reasoning: claim, sessions: [session("s1", "a", "2026-12-22", "10:00", "11:30")] });
  const result = await generateAiPlan({ ...input, sessionMinutes: 90 });
  assert.equal(result.ok, true);
  assert.match(result.plan.reasoning.join(" "), /90/);
  assert.doesNotMatch(result.plan.reasoning.join(" "), /\b45\b/);
});

// ---- 3. not everything fits ---------------------------------------------------------------------------------------
const onlyTuesday = { ...input, dailyMinutes: 60, daysOff: ["2026-12-19", "2026-12-20", "2026-12-21", "2026-12-23", "2026-12-24", "2026-12-25"] };
const partial = () => ({ items: [item("a", 150)], summary: "x", reasoning: claim,
  sessions: [session("s1", "a", "2026-12-22", "10:00", "10:45"), session("s2", "a", "2026-12-22", "11:00", "11:15")] });

test("when the rest of the week cannot hold the work, the plan says so with the missing minutes", async () => {
  replies(partial());
  const result = await generateAiPlan(onlyTuesday);
  assert.equal(result.ok, true);
  assert.equal(result.plan.shortfall.minutes, 90);
  assert.equal(result.plan.items[0].estimatedMinutes, 60, "the saved task matches what is actually scheduled");
  assert.match(result.plan.reasoning.join(" "), /90/);
});

test("a plan that leaves work out while free time remains is not accepted as 'it did not fit'", async () => {
  replies(partial());
  const result = await generateAiPlan({ ...onlyTuesday, daysOff: onlyTuesday.daysOff.filter(day => day !== "2026-12-23") });
  assert.equal(result.ok, false);
});

test("nothing left in the week: a clear 'does not fit' answer, not an empty plan", async () => {
  mock.timers.reset(); mock.timers.enable({ apis: ["Date"], now: at("2026-12-25T20:50:00Z") }); // Friday 22:50 Cairo
  replies({ items: [item("a", 45)], summary: "x", reasoning: claim, sessions: [] });
  const result = await generateAiPlan(input);
  assert.deepEqual(result, { ok: false, error: "nofit" });
  assert.ok(aiPlannerCopy.ar.nofit && aiPlannerCopy.en.nofit);
});

// ---- 4. "Adjust plan" and "Different distribution" go through the same rules --------------------------------------
test("'Adjust plan': a changed plan with a past session or a long session is rejected like any other", async () => {
  const current = goodPlan();
  for (const changed of [badPlan().sessions, [session("s1", "a", "2026-12-22", "10:00", "11:30"), session("s3", "b", "2026-12-23", "10:00", "10:45"), session("s4", "b", "2026-12-23", "11:00", "11:45")]]) {
    replies({ ...current, sessions: changed });
    const result = await generateAiPlan(input, current, "Move Chemistry earlier");
    assert.equal(result.ok, false, JSON.stringify(changed.map(s => [s.date, s.start, s.end])));
  }
});

test("'Adjust plan': a valid change is accepted with a fresh, verified explanation and the model sees the earliest time", async () => {
  const current = goodPlan(), moved = goodPlan();
  moved.sessions = moved.sessions.map(s => s.id === "s3" ? { ...s, date: "2026-12-24" } : s);
  replies({ ...moved, reasoning: ["Moved as asked, everything under 45."] });
  const result = await generateAiPlan(input, current, "Move the first Arabic session to Thursday");
  assert.equal(result.ok, true);
  assert.ok(result.plan.sessions.every(s => startMs(s) >= MON_2250 && minutesOf(s) <= 45));
  assert.notDeepEqual(result.plan.reasoning, ["Moved as asked, everything under 45."]);
  assert.ok(globalThis.__asked[0].options.now > 0, "the provider is told what 'now' is");
});

test("'Adjust plan' on a plan generated earlier whose first sessions are now in the past asks for them to be moved", async () => {
  const stale = { ...goodPlan(), sessions: [session("s1", "a", "2026-12-21", "20:00", "20:45"), ...goodPlan().sessions.slice(1)] };
  replies(goodPlan());
  const result = await generateAiPlan(input, stale, "Redo the schedule from now");
  assert.equal(result.ok, true);
  assert.ok(result.plan.sessions.every(s => startMs(s) >= MON_2250));
});

// ---- 5. saving ----------------------------------------------------------------------------------------------------
test("save refuses a plan whose sessions have since passed, and sends the database no extra fields", async () => {
  const plan = { ...goodPlan(), shortfall: undefined };
  const fresh = await saveAiPlan(input, plan, "5f1901b4-5fe7-4f44-9dc6-ed46cb07c681");
  assert.equal(fresh.ok, true);
  assert.equal(globalThis.__saved.length, 1);
  assert.equal("shortfall" in globalThis.__saved[0].plan, false);
  mock.timers.reset(); mock.timers.enable({ apis: ["Date"], now: at("2026-12-23T09:00:00Z") });
  const late = await saveAiPlan(input, plan, "6f1901b4-5fe7-4f44-9dc6-ed46cb07c681");
  assert.deepEqual(late, { ok: false, error: "past" });
  assert.equal(globalThis.__saved.length, 1, "nothing reached the database");
  assert.ok(aiPlannerCopy.ar.past && aiPlannerCopy.en.past);
});

// ---- 6. the placeholder -------------------------------------------------------------------------------------------
test("the workload placeholder is neutral: it names no particular subject", () => {
  for (const text of [aiPlannerCopy.ar.subjectPlaceholder, aiPlannerCopy.en.subjectPlaceholder])
    assert.doesNotMatch(text, /نحو|بلاغة|grammar|rhetoric|chemistry|كيمياء|math|رياضيات/i);
});

// ---- 7. a refused adjustment says why ------------------------------------------------------------------------------
test("'Adjust plan' refused by a rule shows that rule in the student's language, not the generic provider error", async () => {
  const current = goodPlan();
  const cases = [
    ["rule_past", badPlan().sessions],
    ["rule_length", [session("s1", "a", "2026-12-22", "10:00", "11:30"), session("s3", "b", "2026-12-23", "10:00", "10:45"), session("s4", "b", "2026-12-23", "11:00", "11:45")]],
  ];
  for (const [error, sessions] of cases) {
    replies({ ...current, sessions });
    const result = await generateAiPlan(input, current, "Move it");
    assert.deepEqual(result, { ok: false, error });
    assert.ok(aiPlannerCopy.ar[error] && aiPlannerCopy.en[error]);
    assert.notEqual(aiPlannerCopy.ar[error], aiPlannerCopy.ar.provider);
  }
  assert.match(aiPlannerCopy.ar.rule_past, /مضى/);
});

test("a rule refusal is logged as a rule outcome, never as a provider failure", async () => {
  const logged = [];
  const info = console.info, error = console.error; console.info = (...a) => logged.push(a); console.error = () => {};
  try { replies({ ...goodPlan(), sessions: badPlan().sessions }); await generateAiPlan(input, goodPlan(), "Move it"); }
  finally { console.info = info; console.error = error; }
  const timing = logged.find(entry => entry[0] === "ai_planner_timing")[1];
  assert.notEqual(timing.outcome, "provider");
  assert.equal(timing.outcome, "rule_past");
});
