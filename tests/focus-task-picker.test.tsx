import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { dayInZone, type Task } from "../src/features/planning/logic";
import { dashboardTodayTasks } from "../src/features/dashboard/overview";
import { focusTaskChoices } from "../src/features/focus/task-choices";
import { FocusTaskPicker } from "../src/features/focus/task-picker";
import { phase4 as phase4Copy } from "../src/features/i18n/phase4";

const ZONE = "Africa/Cairo";
const stamp = "2026-10-01T00:00:00Z";
const task = (id: string, day: string, status: Task["status"] = "todo", extra: Partial<Task> = {}): Task => ({
  id, user_id: "u", created_at: stamp, updated_at: stamp, title: `T-${id}`, notes: null, status, priority: "medium", subject_id: null,
  task_date: day, due_at: null, estimated_minutes: null, completed_at: null, ...extra } as Task);
const ids = (list: readonly Task[]) => list.map(item => item.id);
const TODAY = "2026-10-12";
const all = [task("overdue", "2026-10-11"), task("today-a", TODAY), task("today-b", TODAY, "in_progress"), task("today-done", TODAY, "completed"),
  task("future", "2026-10-13"), task("old-done", "2026-10-01", "completed")];

test("only today's open tasks are offered; overdue, future and completed never are", () => {
  assert.deepEqual(ids(focusTaskChoices(all, TODAY, ZONE)), ["today-a", "today-b"]);
  assert.deepEqual(focusTaskChoices([], TODAY, ZONE), []);
});

test("it is the dashboard Today definition minus completed tasks, so the two always agree", () => {
  const dash = dashboardTodayTasks(all, TODAY, ZONE).filter(item => item.status !== "completed");
  assert.deepEqual(ids(focusTaskChoices(all, TODAY, ZONE)), ids(dash));
});

test("tasks have a stored calendar day (never null); an empty-day row matches nothing, exactly as on the dashboard", () => {
  const blank = task("blank", "");
  assert.deepEqual(ids(focusTaskChoices([blank, ...all], TODAY, ZONE)), ["today-a", "today-b"]);
  assert.deepEqual(ids(dashboardTodayTasks([blank], TODAY, ZONE)), []);
});

test("midnight in Cairo: 23:30 and 00:30 Cairo, where the UTC date differs from the Cairo date", () => {
  const rows = [task("d11", "2026-10-11"), task("d12", "2026-10-12"), task("d13", "2026-10-13")];
  // Cairo is UTC+3 in October 2026 (EEST, UTC+3 from the late-April DST start to late October).
  const before = "2026-10-12T20:30:00Z"; // 23:30 Cairo on the 12th, UTC date is also the 12th
  const after = "2026-10-12T21:30:00Z"; // 00:30 Cairo on the 13th, UTC date is still the 12th
  const dayBefore = dayInZone(before, ZONE), dayAfter = dayInZone(after, ZONE);
  assert.equal(dayBefore, "2026-10-12"); assert.equal(dayAfter, "2026-10-13");
  assert.equal(after.slice(0, 10), "2026-10-12", "the UTC date still says the 12th");
  assert.deepEqual(ids(focusTaskChoices(rows, dayBefore, ZONE)), ["d12"]);
  assert.deepEqual(ids(focusTaskChoices(rows, dayAfter, ZONE)), ["d13"], "after Cairo midnight the picker moves to the 13th even though UTC has not");
  assert.deepEqual(ids(focusTaskChoices(rows, dayAfter, ZONE)), ids(dashboardTodayTasks(rows, dayAfter, ZONE)));
  // and the opposite direction: a UTC date AHEAD of the zone's date
  const lateLA = "2026-10-13T03:00:00Z"; // 20:00 on the 12th in Los Angeles
  assert.equal(dayInZone(lateLA, "America/Los_Angeles"), "2026-10-12");
  assert.deepEqual(ids(focusTaskChoices(rows, dayInZone(lateLA, "America/Los_Angeles"), "America/Los_Angeles")), ["d12"]);
});

test("a selected or session-linked task that is not due today stays visible and selected", () => {
  assert.deepEqual(ids(focusTaskChoices(all, TODAY, ZONE, ["overdue"])), ["today-a", "today-b", "overdue"]);
  assert.deepEqual(ids(focusTaskChoices(all, TODAY, ZONE, ["future", "future", null, undefined, "missing-id"])), ["today-a", "today-b", "future"]);
  assert.deepEqual(ids(focusTaskChoices(all, TODAY, ZONE, ["today-a"])), ["today-a", "today-b"], "no duplicate when it is already today's");
  const html = renderToStaticMarkup(<FocusTaskPicker tasks={all} today={TODAY} zone={ZONE} locale="en" value="overdue" onChange={() => {}}
    labels={{ linked: "Linked task", noTask: "No task", hint: "hint", empty: "empty" }} />);
  assert.match(html, /<option value="overdue" selected="">T-overdue<\/option>/);
  assert.match(html, /<option value="">No task<\/option>/);
  assert.doesNotMatch(html, /T-future|T-today-done|T-old-done/);
});

test("labels carry only the task title: no Today/Overdue/Upcoming suffix", () => {
  const html = renderToStaticMarkup(<FocusTaskPicker tasks={all} today={TODAY} zone={ZONE} locale="ar" value="" onChange={() => {}}
    labels={{ linked: "x", noTask: "بدون مهمة", hint: "h", empty: "e" }} />);
  assert.match(html, /<option value="today-a">T-today-a<\/option>/);
  assert.doesNotMatch(html, /·|متأخرة|اليوم|Overdue|Upcoming/);
});

test("empty state shows only 'No task' and the helper line, in English and Arabic", () => {
  for (const locale of ["en", "ar"] as const) {
    const copy = phase4Copy[locale];
    const html = renderToStaticMarkup(<FocusTaskPicker tasks={[all[0]!, all[3]!, all[4]!]} today={TODAY} zone={ZONE} locale={locale} value="" onChange={() => {}}
      labels={{ linked: copy.linkedTask, noTask: copy.noTask, hint: copy.taskHintToday, empty: copy.noTasksToday }} />);
    assert.equal((html.match(/<option/g) ?? []).length, 1, locale);
    assert.ok(html.includes(copy.noTasksToday), locale); assert.ok(!html.includes(copy.taskHintToday), locale);
  }
  assert.equal(phase4Copy.en.noTasksToday, "No tasks for today. Add one from Tasks or start without a task.");
  assert.match(phase4Copy.ar.noTasksToday, /لا توجد مهام اليوم/);
});

test("with tasks, the hint line (not the empty line) is shown; subject filter narrows today's list but not a kept task", () => {
  const rows = [task("a", TODAY, "todo", { subject_id: "s1" }), task("b", TODAY, "todo", { subject_id: "s2" }), task("o", "2026-10-10", "todo", { subject_id: "s2" })];
  const labels = { linked: "L", noTask: "N", hint: "HINT", empty: "EMPTY" };
  const html = renderToStaticMarkup(<FocusTaskPicker tasks={rows} today={TODAY} zone={ZONE} locale="en" value="o" subject="s1" onChange={() => {}} labels={labels} />);
  assert.match(html, /T-a/); assert.doesNotMatch(html, /T-b/); assert.match(html, /T-o/); assert.match(html, /HINT/); assert.doesNotMatch(html, /EMPTY/);
});

test("the timer uses the shared picker (no inline Today/Overdue suffix) and the data layer is unchanged", () => {
  const timer = readFileSync(new URL("../src/features/focus/timer.tsx", import.meta.url), "utf8");
  assert.match(timer, /<FocusTaskPicker/); assert.doesNotMatch(timer, /taskPeriod\(item/);
  assert.match(timer, /today=\{progress\.today\} zone=\{progress\.zone\}/);
  const page = readFileSync(new URL("../src/app/app/focus/page.tsx", import.meta.url), "utf8");
  assert.match(page, /tasks=\{data\.tasks\}/, "the page still passes the same task list; filtering happens in the picker");
});
