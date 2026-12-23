// Propose -> confirm -> row, through the real assistant actions, lookups, executor and Planner save code.
// Only the edges are replaced: the model's reply, the signed-in student and an in-memory database.
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { registerHooks } from "node:module";

process.env.GEMINI_API_KEY = "test-only-key"; process.env.FOCUSLY_AI_PLANNER_MODEL = "test-model";
process.env.FOCUSLY2_REWARDS_ENABLED = "false";
const owner = "97000000-0000-4000-8000-000000000001";
let db;

function table(name) {
  const filters = []; let change = null;
  const rows = () => (db[name] ??= []).filter(row => filters.every(test => test(row)));
  const run = () => {
    if (change?.kind === "insert") {
      const row = { id: randomUUID(), ...change.value };
      // The one database rule these flows can break: a session's subject must be one of the student's.
      if (name === "study_blocks" && !db.subjects.some(subject => subject.id === row.subject_id))
        return { data: null, error: { code: "23503" } };
      (db[name] ??= []).push(row); return { data: [row], error: null };
    }
    const matched = rows();
    if (change?.kind === "update") matched.forEach(row => Object.assign(row, change.value));
    if (change?.kind === "delete") db[name] = db[name].filter(row => !matched.includes(row));
    return { data: matched, error: null };
  };
  const query = {
    select() { return this; }, order() { return this; }, limit() { return this; }, range() { return this; },
    eq(key, value) { filters.push(row => (row[key] ?? null) === value); return this; },
    in(key, values) { filters.push(row => values.includes(row[key])); return this; },
    neq(key, value) { filters.push(row => row[key] !== value); return this; },
    lt(key, value) { filters.push(row => row[key] < value); return this; }, lte(key, value) { filters.push(row => row[key] <= value); return this; },
    gt(key, value) { filters.push(row => row[key] > value); return this; }, gte(key, value) { filters.push(row => row[key] >= value); return this; },
    or() { return this; }, is(key, value) { filters.push(row => (row[key] ?? null) === value); return this; },
    insert(value) { change = { kind: "insert", value }; return this; },
    update(value) { change = { kind: "update", value }; return this; },
    delete() { change = { kind: "delete" }; return this; },
    async single() { const result = run(); return { data: result.data?.[0] ?? null,
      error: result.error ?? (result.data.length ? null : { code: "PGRST116" }) }; },
    async maybeSingle() { const result = run(); return { data: result.data?.[0] ?? null, error: result.error }; },
    then(resolve, reject) { return Promise.resolve(run()).then(resolve, reject); },
  };
  return query;
}
const client = {
  from: table,
  auth: { async getUser() { return { data: { user: { id: owner } }, error: null }; } },
  async rpc(name, args) {
    if (name === "consume_ai_quota") return { data: { allowed: true }, error: null };
    if (name === "remove_subject") { db.subjects = db.subjects.filter(row => row.id !== args.p_id); return { data: false, error: null }; }
    return { data: null, error: null };
  },
};
globalThis.__client = client;
globalThis.__student = { kind: "authenticated", user: { id: owner }, client,
  settings: { time_zone: "Africa/Cairo", locale: "ar", theme: "light", accent: "violet" },
  profile: { daily_goal_minutes: 120, display_name: "Student", onboarding_completed: true } };

const js = code => ({ url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true });
const student = js("export const companionStudent=async()=>globalThis.__student;");
const modules = {
  "server-only": js(""),
  "next/cache": js("export const revalidatePath=()=>{};"),
  "@/lib/supabase/server": js("export const createClient=async()=>globalThis.__client;"),
  "@/features/study-continuity/preference-actions": js(`export const experiencePreferences=async()=>({response_length:"short"});`),
  "./data": student, "../data": student,
  "./agent-provider": js("export const interpretAgentMessage=async()=>globalThis.__decision;"),
  "../actions": js(`export const createStudyReminder=async value=>{await globalThis.__client.from("study_reminders").insert(
      {id:value.requestId,user_id:"${owner}",title:value.title,remind_at:value.remindAt,status:"scheduled"});return {ok:true,value:{id:value.requestId}}};
    export const saveCompanionName=async name=>({ok:true,value:{name}});
    export const saveCompanionPreferences=async()=>({ok:true,value:{}});`),
};
registerHooks({ resolve: (specifier, context, next) => modules[specifier] ?? next(specifier, context) });
const { agentMessage, confirmAgentCalls, chooseAgentCandidate } = await import("../src/features/study-companion/agent-actions.ts");
const { dateAdd, dayInZone } = await import("../src/features/planning/logic.ts");

const today = dayInZone(new Date().toISOString(), "Africa/Cairo");
const tomorrow = dateAdd(today, 1), later = dateAdd(today, 3);
const subject = name => ({ id: randomUUID(), user_id: owner, name, color: "#ee9627", archived_at: null });
const session = { page: "other", memory: {} };
beforeEach(() => {
  db = { profiles: [{ id: owner, daily_goal_minutes: 120, onboarding_completed: true }], user_settings: [{ user_id: owner, time_zone: "Africa/Cairo", locale: "ar" }], subjects: [subject("History"), subject("Arabic")], tasks: [], study_blocks: [], study_reminders: [],
    study_schedule_items: [], study_companion_preferences: [{ user_id: owner, companion_name: "Buddy", enabled: true, auto_greeting_enabled: true }] };
});

/** One turn as the panel does it: send, then (when a card comes back) confirm exactly what the card holds. */
async function propose(calls, text = "ساعدني") {
  globalThis.__decision = { message: "", explicit: false, calls };
  return agentMessage(text, "ar", [], null, randomUUID(), session);
}
async function confirm(proposal) {
  assert.ok(proposal.ok && proposal.pending, proposal.text);
  return confirmAgentCalls(proposal.pending.calls, "ar", null, proposal.pending.requestId,
    { page: "other", memory: proposal.memory ?? {} });
}
const session5pm = subjectName => [{ tool: "create_block", args: { title: "مذاكرة الكيمياء", subject: subjectName, day: "بكرة", time: "17:00" } }];

test("a session for a subject the student does not have: the card adds both, and confirm writes both rows", async () => {
  const proposal = await propose(session5pm("الكيمياء"));
  assert.deepEqual(proposal.pending.calls.map(call => call.tool), ["create_subject", "create_block"]);
  assert.match(proposal.text, /لا توجد لديك مادة باسم «\u2068الكيمياء\u2069»/);
  assert.equal(db.study_blocks.length, 0, "nothing is written before the confirmation");
  const done = await confirm(proposal);
  assert.equal(done.ok, true, done.text);
  const added = db.subjects.find(row => row.name === "الكيمياء");
  assert.equal(db.study_blocks.length, 1);
  assert.equal(db.study_blocks[0].subject_id, added.id);
  assert.equal(db.study_blocks[0].title, "مذاكرة الكيمياء");
  assert.equal(dayInZone(db.study_blocks[0].starts_at, "Africa/Cairo"), tomorrow);
});

test("an existing subject is found through its Arabic label, and no second subject is created", async () => {
  const proposal = await propose(session5pm("التاريخ"));
  assert.deepEqual(proposal.pending.calls.map(call => [call.tool, call.args.subject]), [["create_block", "History"]]);
  assert.equal((await confirm(proposal)).ok, true);
  assert.equal(db.study_blocks[0].subject_id, db.subjects[0].id);
  assert.equal(db.subjects.length, 2);
});

test("no subject named: the student picks one, then confirms", async () => {
  const asked = await propose([{ tool: "create_block", args: { day: "tomorrow", time: "17:00" } }]);
  assert.equal(asked.pending, undefined);
  const picked = await chooseAgentCandidate(asked.choice.call, asked.choice.options[1].ref, "ar", asked.choice.requestId, session);
  assert.equal((await confirm(picked)).ok, true);
  assert.equal(db.study_blocks[0].subject_id, db.subjects[1].id);
});

test("no card is offered when a required detail or the item is missing", async () => {
  for (const calls of [[{ tool: "create_block", args: { subject: "History", day: "tomorrow" } }],
    [{ tool: "delete_task", args: { query: "مش موجودة" } }], [{ tool: "cancel_reminder", args: { query: "مش موجود" } }]]) {
    const result = await propose(calls);
    assert.equal(result.pending, undefined, JSON.stringify(calls));
    assert.equal(result.choice, undefined);
  }
});

const task = (title, day) => ({ id: randomUUID(), user_id: owner, title, task_date: day, subject_id: null, priority: "medium",
  notes: null, status: "todo", due_at: null, due_on: day });

test("editing a task with only its new date still finds it", async () => {
  db.tasks = [task("واجب التاريخ", tomorrow)];
  const proposal = await propose([{ tool: "update_task", args: { query: "واجب التاريخ", day: later } }]);
  assert.equal((await confirm(proposal)).ok, true);
  assert.equal(db.tasks[0].task_date, later);
});

test("moving a session with only its new date still finds it", async () => {
  await confirm(await propose(session5pm("History")));
  const moved = await confirm(await propose([{ tool: "move_block", args: { query: "مذاكرة الكيمياء", day: later } }]));
  assert.equal(moved.ok, true, moved.text);
  assert.equal(dayInZone(db.study_blocks[0].starts_at, "Africa/Cairo"), later);
});

test("delete: nothing is removed until confirm, even after picking between two matches", async () => {
  db.tasks = [task("واجب", tomorrow), task("واجب", later)];
  const asked = await propose([{ tool: "delete_task", args: { query: "واجب" } }]);
  assert.equal(asked.choice.options.length, 2);
  const picked = await chooseAgentCandidate(asked.choice.call, asked.choice.options.find(option => option.label.includes(later)).ref, "ar", asked.choice.requestId, session);
  assert.equal(db.tasks.length, 2, "picking is not confirming");
  assert.equal((await confirm(picked)).ok, true);
  assert.deepEqual(db.tasks.map(row => row.task_date), [tomorrow]);
});

test("delete a session and a subject", async () => {
  await confirm(await propose(session5pm("History")));
  assert.equal((await confirm(await propose([{ tool: "delete_block", args: { query: "مذاكرة الكيمياء" } }]))).ok, true);
  assert.equal(db.study_blocks.length, 0);
  assert.equal((await confirm(await propose([{ tool: "delete_subject", args: { query: "اللغة العربية" } }]))).ok, true);
  assert.deepEqual(db.subjects.map(row => row.name), ["History"]);
});

test("reminders: create, edit and cancel reach the stored row", async () => {
  const two = await propose([{ tool: "create_reminder", args: { title: "مراجعة", day: "tomorrow", time: "18:00" } },
    { tool: "create_task", args: { title: "ملخص", day: "tomorrow" } }]);
  assert.equal((await confirm(two)).ok, true);
  const first = db.study_reminders[0].remind_at;
  const edited = await propose([{ tool: "edit_reminder", args: { query: "مراجعة", time: "19:00" } }], "ساعدني");
  assert.equal((await confirm(edited)).ok, true);
  assert.notEqual(db.study_reminders[0].remind_at, first);
  assert.equal((await confirm(await propose([{ tool: "cancel_reminder", args: { query: "مراجعة" } }]))).ok, true);
  assert.equal(db.study_reminders[0].status, "cancelled");
});

/** A student turn with the words they typed; the model's own choice of tool and subject name is what the server must correct. */
const say = (calls, text, recent = []) => {
  globalThis.__decision = { message: "", explicit: false, calls };
  return agentMessage(text, "ar", recent, null, randomUUID(), session);
};

test("a request with a time becomes a Planner session even when the model picked the task tool", async () => {
  const proposal = await say([{ tool: "create_task", args: { title: "مذاكرة الكيمياء", subject: "الكيمياء", day: "tomorrow", time: "17:00" } }],
    "بكرة الساعة 5 العصر", [{ role: "student", text: "ساعدني أنظم مذاكرة الكيمياء" }]);
  assert.deepEqual(proposal.pending.calls.map(call => call.tool), ["create_subject", "create_block"]);
  assert.equal(proposal.pending.calls[1].args.time, "17:00");
  assert.equal((await confirm(proposal)).ok, true);
  assert.equal(db.tasks.length, 0, "no task is created");
  assert.equal(db.study_blocks.length, 1);
  const start = db.study_blocks[0].starts_at;
  assert.equal(dayInZone(start, "Africa/Cairo"), tomorrow);
  assert.equal(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(start)), "17:00");
});

test("asking for a task keeps it a task, with its time", async () => {
  for (const text of ["ضيف مهمة حل واجب الكيمياء بكرة الساعة 5 العصر", "add a homework task tomorrow 5pm"]) {
    const proposal = await say([{ tool: "create_task", args: { title: "حل واجب", day: "tomorrow", time: "17:00" } }], text);
    assert.deepEqual(proposal.pending.calls.map(call => call.tool), ["create_task"], text);
  }
});

test("a new subject keeps the student's own word, not the model's translation", async () => {
  const proposal = await say([{ tool: "create_block", args: { title: "Chemistry study", subject: "Chemistry", day: "tomorrow", time: "17:00" } }],
    "بكرة الساعة 5 العصر", [{ role: "student", text: "ساعدني أنظم مذاكرة الكيمياء" }]);
  assert.equal(proposal.pending.calls[0].args.title, "الكيمياء");
  assert.equal((await confirm(proposal)).ok, true);
  assert.deepEqual(db.subjects.map(row => row.name).sort(), ["Arabic", "History", "الكيمياء"].sort());
  assert.equal(db.study_blocks[0].subject_id, db.subjects.find(row => row.name === "الكيمياء").id);
});

test("without the word in the conversation, an Arabic student still gets the Arabic name; unknown names stay as written", async () => {
  const known = await say([{ tool: "create_block", args: { subject: "Biology", day: "tomorrow", time: "17:00" } }], "ذاكرلي بكرة 5");
  assert.equal(known.pending.calls[0].args.title, "الأحياء");
  const own = await say([{ tool: "create_block", args: { subject: "علم الفلك", day: "tomorrow", time: "17:00" } }], "ذاكرلي بكرة 5");
  assert.equal(own.pending.calls[0].args.title, "علم الفلك");
});

test("existing subjects still match across languages and the Arabic article", async () => {
  for (const [wanted, said] of [["التاريخ", "ذاكر التاريخ"], ["history", "history"], ["Arabic", "ذاكر اللغة العربية"]]) {
    const proposal = await say(session5pm(wanted), said);
    assert.deepEqual(proposal.pending.calls.map(call => call.tool), ["create_block"], wanted);
    assert.equal(db.subjects.length, 2);
  }
});

test("a task with a time stores it as the task's due time and the reply says so, without calling it a Planner session", async () => {
  const proposal = await say([{ tool: "create_task", args: { title: "حل واجب", day: "tomorrow", time: "17:00" } }], "ضيف مهمة حل واجب بكرة الساعة 5 العصر");
  const done = await confirm(proposal);
  assert.equal(done.ok, true, done.text);
  assert.match(done.text, /17:00/);
  assert.match(done.text, /وليس جلسة في المخطط/);
  assert.equal(db.tasks.length, 1);
  assert.equal(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(db.tasks[0].due_at)), "17:00");
  assert.equal(db.study_blocks.length, 0, "a task never becomes a session");
});
