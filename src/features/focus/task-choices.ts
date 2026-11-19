import { dashboardTodayTasks } from "@/features/dashboard/overview";
import type { Task } from "@/features/planning/logic";

/**
 * Tasks the Focus session picker offers: exactly the dashboard's "Today's tasks" definition (dashboardTodayTasks: the stored
 * calendar day equals the user's today in their time zone) minus completed ones. Overdue, future and completed tasks are not
 * offered. Every task has a stored day (tasks.task_date is NOT NULL), so there is no "no due date" case: a task without a day
 * could not match today on the dashboard either.
 *
 * `keepIds` are tasks that must stay selectable even when they are not due today (the one currently selected, or the one a
 * running/paused session is linked to), so the control never goes blank. They are appended after today's tasks.
 */
export function focusTaskChoices(tasks: readonly Task[], today: string, zone: string, keepIds: readonly (string | null | undefined)[] = []): Task[] {
  const todays = dashboardTodayTasks(tasks, today, zone).filter(task => task.status !== "completed");
  const shown = new Set(todays.map(task => task.id));
  const kept = keepIds.flatMap(id => (id && !shown.has(id) ? tasks.filter(task => task.id === id) : []));
  return [...todays, ...kept.filter((task, index) => kept.findIndex(other => other.id === task.id) === index)];
}
