import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// executeTool(complete_task): taskCompleted is true only when a task was newly completed.
registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
  if (specifier === "next/cache") return { url: "data:text/javascript,export const revalidatePath=()=>{}", shortCircuit: true };
  if (specifier === "@/features/planning/actions") return { url: `data:text/javascript,${encodeURIComponent(`
    export async function mutate(form) { globalThis.__form = Object.fromEntries(form); return globalThis.__mutation ?? {success:"saved"}; }
  `)}`, shortCircuit: true };
  if (specifier === "../actions") return { url: `data:text/javascript,${encodeURIComponent(`
    export async function createStudyReminder(value) { return {ok:true,value:{id:value.requestId,alreadySaved:false}}; }
    export async function saveCompanionName(value) { return {ok:true,value:{name:value}}; }
    export async function saveCompanionPreferences(a, b) { return {ok:true,value:{a,b}}; }
  `)}`, shortCircuit: true };
  return nextResolve(specifier, context);
} });
const { executeTool } = await import("../src/features/study-companion/tools/execute.ts");
const owner = "97000000-0000-4000-8000-000000000001";
const request = "97000000-0000-4000-8000-000000000099";
const open = { id: owner, title: "Physics homework", day: "2026-10-05", subjectId: null, priority: "medium", notes: null, status: "todo", dueAt: null };
const finished = { ...open, status: "completed" };
const snapshot = (task) => ({ owner, today: "2026-10-04", now: "2026-10-04T10:00:00Z", zone: "Africa/Cairo", goal: 120, locale: "en", theme: "light", accent: "violet", tasks: [task], subjects: [], blocks: [], schedule: [], reminders: [] });
const student = { user: { id: owner }, client: {} };
const run = (task, args) => executeTool({ tool: "complete_task", args: { query: "Physics", ...args } }, snapshot(task), student, "en", null, request, 0);

test("completing an open task reports taskCompleted", async () => {
  globalThis.__mutation = undefined;
  const result = await run(open, {});
  assert.equal(result.ok, true); assert.equal(result.taskCompleted, true);
  assert.equal(globalThis.__form.completed, "true");
});
test("an already completed task, putting a task back on the list, and a failed save never report taskCompleted", async () => {
  const already = await run(finished, {});
  assert.equal(already.ok, true); assert.equal("taskCompleted" in already, false);
  const back = await run(finished, { status: "todo" });
  assert.equal(back.ok, true); assert.equal("taskCompleted" in back, false); assert.match(back.message, /back on your list/);
  globalThis.__mutation = { error: "invalid" };
  try { const failed = await run(open, {}); assert.equal(failed.ok, false); assert.equal("taskCompleted" in failed, false); }
  finally { globalThis.__mutation = undefined; }
});
