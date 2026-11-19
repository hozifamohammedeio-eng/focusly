import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const fakeSdk = `
  export const ThinkingLevel = { LOW: "LOW" };
  export class ApiError extends Error {}
  export class GoogleGenAI { models = { generateContent: async request => { globalThis.__request = request; return { text: JSON.stringify({ message: "ok", explicit: false, calls: [] }) }; } }; }
`;
registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
  if (specifier === "@google/genai") return { url: `data:text/javascript,${encodeURIComponent(fakeSdk)}`, shortCircuit: true };
  return nextResolve(specifier, context);
} });
const { snapshotTasks, openTasksThrough, TASKS_NEAR_LIMIT, TASKS_FAR_LIMIT, TASKS_DONE_LIMIT, TASKS_NEAR_DAYS, TASKS_DONE_DAYS } =
  await import("../src/features/study-companion/tools/task-window.ts");
const { interpretAgentMessage } = await import("../src/features/study-companion/agent-provider.ts");
const { dateAdd } = await import("../src/features/planning/logic.ts");

const OWNER = "97000000-0000-4000-8000-000000000001";
const TODAY = "2026-10-04";
let counter = 0;
const row = (day, status = "todo", title = `Task ${++counter}`) => ({ id: `98000000-0000-4000-8000-${String(counter).padStart(12, "0")}`, user_id: OWNER, title,
  task_date: day, status, priority: "medium", subject_id: null, notes: null, due_at: null, due_on: day, estimated_minutes: null });

/** A tiny in-memory stand-in for the Supabase query builder: it applies the filters, order and limit it is given. */
function fakeClient(rows) {
  const queries = [];
  return { queries, from(table) {
    assert.equal(table, "tasks");
    const q = { ops: [], filters: [], order: null, limit: null,
      select(columns) { q.ops.push(`select ${columns}`); return q; },
      eq(column, value) { q.ops.push(`eq ${column}`); q.filters.push(r => r[column] === value); return q; },
      neq(column, value) { q.ops.push(`neq ${column}`); q.filters.push(r => r[column] !== value); return q; },
      lte(column, value) { q.ops.push(`lte ${column}`); q.filters.push(r => r[column] <= value); return q; },
      gt(column, value) { q.ops.push(`gt ${column}`); q.filters.push(r => r[column] > value); return q; },
      gte(column, value) { q.ops.push(`gte ${column}`); q.filters.push(r => r[column] >= value); return q; },
      order(column, options) { q.order = { column, ascending: options?.ascending !== false }; return q; },
      limit(count) { q.limit = count; return q; },
      then(resolve) {
        let out = rows.filter(r => q.filters.every(filter => filter(r)));
        if (q.order) out = [...out].sort((a, b) => (a[q.order.column] < b[q.order.column] ? -1 : a[q.order.column] > b[q.order.column] ? 1 : 0) * (q.order.ascending ? 1 : -1));
        if (q.limit !== null) out = out.slice(0, q.limit);
        queries.push({ ops: q.ops, order: q.order, limit: q.limit, returned: out.length });
        resolve({ data: out, error: null });
      } };
    return q;
  } };
}
const ids = (list) => list.map(r => r.id);
const byId = (list) => [...list].sort((a, b) => (a.id < b.id ? -1 : 1));

test("typical student: the bounded window returns exactly the tasks the old read-everything query returned, in the same order", async () => {
  counter = 0;
  const all = [row("2026-09-20"), row("2026-09-30"), row("2026-10-04"), row("2026-10-04", "in_progress"), row("2026-10-05"), row("2026-10-07"), row("2026-10-14"),
    row("2026-10-24"), row("2026-12-01"), row("2026-10-03", "completed"), row("2026-09-28", "completed"), row("2026-09-20", "completed")];
  const bounded = await snapshotTasks(fakeClient(all), OWNER, TODAY);
  assert.deepEqual(ids(bounded), ids(byId(all)), "same rows, same (id) order as the former `order by id` read");
  const open = await openTasksThrough(fakeClient(all), OWNER, dateAdd(TODAY, 1));
  assert.deepEqual(ids(open), ids(byId(all.filter(t => t.status !== "completed" && t.task_date <= "2026-10-05"))), "host context: open tasks through tomorrow");
});

test("typical student: the model prompt built from the bounded snapshot is byte-identical to the one built from every task", async () => {
  counter = 0;
  const all = [row("2026-09-20", "todo", "Old overdue"), row("2026-10-04", "todo", "Chemistry homework"), row("2026-10-04", "todo", "Physics problems"), row("2026-10-05"), row("2026-10-09"),
    row("2026-10-24", "todo", "Far exam prep"), row("2026-10-03", "completed", "Done yesterday")];
  const toAgent = (t) => ({ id: t.id, title: t.title, day: t.task_date, subjectId: t.subject_id, priority: t.priority, notes: t.notes, status: t.status, dueAt: t.due_at });
  const snapshotFor = (tasks) => ({ owner: OWNER, today: TODAY, now: "2026-10-04T10:00:00Z", zone: "Africa/Cairo", goal: 120, tasks: tasks.map(toAgent), subjects: [], blocks: [], schedule: [], reminders: [] });
  process.env.GEMINI_API_KEY = "test-only-key"; process.env.FOCUSLY_AI_PLANNER_MODEL = "test-model";
  const prompt = async (tasks) => { await interpretAgentMessage("What about my chemistry homework", "en", snapshotFor(tasks), []); return globalThis.__request.contents; };
  const full = await prompt(byId(all));                      // what the old ownedRows("tasks") read produced (ordered by id)
  const bounded = await prompt(await snapshotTasks(fakeClient(all), OWNER, TODAY));
  assert.equal(bounded, full);
});

test("heavy student: the window is bounded by named limits, drops old completed history, and keeps what matters", async () => {
  counter = 0;
  const rows = [];
  for (let i = 0; i < 1200; i++) rows.push(row(dateAdd("2025-01-01", i % 200), "completed"));                  // years of old completed work
  for (let i = 0; i < 600; i++) rows.push(row(dateAdd("2026-04-01", i % 150), "todo"));                      // a large overdue backlog
  const today = row(TODAY), soon = row("2026-10-06"), farOne = row("2026-12-24"), recent = row("2026-10-02", "completed"), old = row("2026-08-01", "completed");
  rows.push(today, soon, farOne, recent, old);
  for (let i = 0; i < 400; i++) rows.push(row(dateAdd("2026-10-20", i), "todo"));                            // far future
  const client = fakeClient(rows);
  const result = await snapshotTasks(client, OWNER, TODAY);
  assert.ok(rows.length > 2000);
  assert.ok(result.length <= TASKS_NEAR_LIMIT + TASKS_FAR_LIMIT + TASKS_DONE_LIMIT, `read ${result.length} of ${rows.length}`);
  const returned = new Set(ids(result));
  assert.ok(returned.has(today.id) && returned.has(soon.id) && returned.has(recent.id), "today, the next days and recent completions are kept");
  assert.ok(!returned.has(old.id), "completed long ago is not read");
  assert.ok(returned.has(farOne.id) === false || result.filter(t => t.task_date > dateAdd(TODAY, TASKS_NEAR_DAYS)).length <= TASKS_FAR_LIMIT);
  // Query shape: three filtered, ordered, limited queries; none reads all rows.
  assert.equal(client.queries.length, 3);
  assert.deepEqual(client.queries.map(q => q.limit).sort((a, b) => a - b), [TASKS_DONE_LIMIT, TASKS_FAR_LIMIT, TASKS_NEAR_LIMIT].sort((a, b) => a - b));
  for (const q of client.queries) { assert.ok(q.limit !== null && q.order && q.ops.some(op => op.startsWith("eq user_id")), JSON.stringify(q)); assert.ok(q.returned <= q.limit); }
  assert.deepEqual(client.queries.map(q => q.ops.filter(op => /^(neq|eq status|lte|gt|gte)/.test(op)).join(" | ")).sort(), [
    "eq status | gte task_date",
    "neq status | gt task_date",
    "neq status | lte task_date",
  ].sort());
  assert.equal(TASKS_DONE_DAYS, 14); assert.equal(TASKS_NEAR_DAYS, 14);
});

test("the companion no longer reads every task row: the snapshot and the context loader use the window, and the prompt cap is unchanged", async () => {
  const { readFileSync } = await import("node:fs");
  const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
  const snapshot = read("../src/features/study-companion/tools/snapshot.ts");
  const data = read("../src/features/study-companion/data.ts");
  assert.match(snapshot, /snapshotTasks\(student\.client, owner, today\)/); assert.doesNotMatch(snapshot, /ownedRows\("tasks"\)/);
  assert.match(data, /openTasksThrough\(student\.client, owner, tomorrow\)/); assert.doesNotMatch(data, /ownedRows\("tasks"\)/);
  const provider = read("../src/features/study-companion/agent-provider.ts");
  assert.match(provider, /\.slice\(0, 16\)/, "the prompt still keeps at most 16 tasks");
});
