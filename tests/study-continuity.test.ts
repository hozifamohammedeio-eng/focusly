import { test } from "node:test";
import assert from "node:assert/strict";
import { taskPeriod, suggestedTasks } from "../src/features/planning/task-context";
import { dayInZone, weekStart, type Task } from "../src/features/planning/logic";
import { reviewItems, type Reflection } from "../src/features/study-continuity/model";
import { validExperience, experienceDefaults } from "../src/features/study-continuity/preferences";
import { confirmedSessionMessage, studyMessageText } from "../src/features/study-continuity/motivation";
import { needsPlanReview, freezePlanDates } from "../src/features/study-companion/tools/plan-review";
import { rankedTasks, type CompanionContext } from "../src/features/study-companion/model";

const task = (id: string, day: string, status: Task["status"] = "todo", priority: Task["priority"] = "medium") =>
  ({ id, task_date: day, due_at: null, status, priority, estimated_minutes: null } as Task);
test("saved timezone determines today across UTC midnight, with Saturday week start", () => {
  const today = dayInZone("2026-10-09T22:30:00Z", "Africa/Cairo");
  assert.equal(today, "2026-10-10"); assert.equal(weekStart(today), "2026-10-10");
  assert.equal(taskPeriod(task("a", "2026-10-09"), today, "Africa/Cairo"), "overdue");
  assert.equal(taskPeriod(task("b", today), today, "Africa/Cairo"), "today");
  assert.equal(taskPeriod(task("c", "2026-10-11"), today, "Africa/Cairo"), "upcoming");
  assert.equal(taskPeriod(task("d", "2026-10-09", "completed"), today, "Africa/Cairo"), "completed");
});
test("old overdue stays visible and completion is never a recommendation", () => {
  const rows = [task("a", "2026-10-10"), task("b", "2026-08-01"), task("c", "2026-07-01", "completed")];
  assert.deepEqual(suggestedTasks(rows, "2026-10-10", "UTC").map(row => row.id), ["b", "a"]);
  assert.equal(rows.length, 3);
});
test("known available time affects fit; missing estimates are never invented", () => {
  const a = { ...task("a", "2026-10-10", "todo", "high"), estimated_minutes: 90 };
  const b = { ...task("b", "2026-10-10"), estimated_minutes: 20 };
  assert.equal(suggestedTasks([a, b], "2026-10-10", "UTC", 25)[0]?.id, "b");
});
test("latest self-assessment replaces older review need without treating an empty note as mastery", () => {
  const row: Reflection = { sessionId: "old", taskId: "a", subjectId: null, note: "page 32", assessment: "practice", endedAt: "2026-10-09", title: "A" };
  assert.deepEqual(reviewItems([row, { ...row, sessionId: "new", endedAt: "2026-10-10", assessment: "understood" }]), []);
  assert.deepEqual(reviewItems([row, { ...row, sessionId: "new", endedAt: "2026-10-10", assessment: null }]), [row]);
});
test("appearance and companion preferences are bounded and reject unsafe values", () => {
  assert.equal(validExperience(experienceDefaults), true);
  assert.ok(!("glass_opacity" in experienceDefaults), "the glass opacity preference is gone");
  // A row saved before the removal still carries the key: it is accepted and ignored, never an error.
  for (const glass_opacity of [87, 94, 101, NaN, undefined]) assert.equal(validExperience({ ...experienceDefaults, glass_opacity }), true);
  assert.equal(validExperience({ ...experienceDefaults, proactive: "yes" }), false);
});
test("contextual encouragement requires real evidence and avoids immediate text repetition", () => {
  assert.equal(confirmedSessionMessage({ sessionsToday: 1, secondsToday: 300, sessionSeconds: 300, goalMinutes: 120 }), "first_session");
  assert.equal(confirmedSessionMessage({ sessionsToday: 2, secondsToday: 1200, sessionSeconds: 300, goalMinutes: 20 }), "goal_reached");
  assert.equal(confirmedSessionMessage({ sessionsToday: 3, secondsToday: 1500, sessionSeconds: 300, goalMinutes: 20 }), "session_completed");
  assert.equal(confirmedSessionMessage({ sessionsToday: NaN, secondsToday: 0, sessionSeconds: 300, goalMinutes: 20 }), "session_completed");
  const first = studyMessageText("session_completed", "ar");
  assert.notEqual(studyMessageText("session_completed", "ar", first), first);
});
test("plan review freezes tomorrow before midnight and leaves source untouched", () => {
  const calls = [{ tool: "move_block" as const, args: { query: "Physics", fromDay: "today", day: "tomorrow", time: "19:00" } }];
  const frozen = freezePlanDates(calls, "2026-10-10");
  assert.equal(frozen[0]?.args.day, "2026-10-11"); assert.equal(frozen[0]?.args.fromDay, "2026-10-10");
  assert.deepEqual(freezePlanDates(frozen, "2026-10-11"), frozen);
  assert.equal(calls[0]?.args.day, "tomorrow"); assert.equal(needsPlanReview(calls[0]!), true);
  assert.equal(needsPlanReview({ tool: "create_block", args: {} }), true);
  assert.equal(needsPlanReview({ tool: "update_task", args: { day: "tomorrow" } }), true);
  assert.equal(needsPlanReview({ tool: "complete_task", args: {} }), false);
});
test("dashboard and companion recommendations share classification and ranking", () => {
  const rows = [task("a", "2026-10-10"), task("b", "2026-08-01")];
  const context = { today: "2026-10-10", tasks: rows.map(row => ({ id: row.id, day: row.task_date, title: row.id, subjectId: null, subjectName: null, priority: row.priority, estimatedMinutes: row.estimated_minutes })) } as CompanionContext;
  assert.deepEqual(rankedTasks(context).map(row => row.id), suggestedTasks(rows, context.today, "UTC").map(row => row.id));
});
test("saved calendar dates stay fixed across timezone changes and DST midnight", () => {
  const day = dayInZone("2026-10-29T21:30:00Z", "Africa/Cairo");
  assert.equal(day, "2026-10-29");
  const later = dayInZone("2026-10-29T22:30:00Z", "Africa/Cairo");
  assert.equal(later, "2026-10-30");
  assert.equal(taskPeriod(task("a", "2026-10-29"), later, "Africa/Cairo"), "overdue");
  assert.equal(taskPeriod(task("a", "2026-10-29"), "2026-10-29", "America/New_York"), "today");
});
