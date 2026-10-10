import { taskDay, type Task } from "./logic";

export type TaskPeriod = "today" | "overdue" | "upcoming" | "completed";
export function taskDayPeriod(day: string, status: string, today: string): TaskPeriod {
  return status === "completed" ? "completed" : day < today ? "overdue" : day === today ? "today" : "upcoming";
}
export function taskPeriod(task: Pick<Task, "status" | "task_date" | "due_at">, today: string, zone: string): TaskPeriod {
  return taskDayPeriod(taskDay(task as Task, zone), task.status, today);
}

type RankedTask = { id: string; day: string; status?: string; priority: "high" | "medium" | "low"; estimatedMinutes: number | null; dueAt?: string | null };
export function compareStudyTasks(a: RankedTask, b: RankedTask, today: string, availableMinutes?: number) {
  const priority = { high: 0, medium: 1, low: 2 }, period = { overdue: 0, today: 1, upcoming: 2, completed: 3 };
  const fit = (task: RankedTask) => availableMinutes !== undefined && task.estimatedMinutes !== null && task.estimatedMinutes > availableMinutes ? 1 : 0;
  const deadline = a.dueAt && b.dueAt ? Date.parse(a.dueAt) - Date.parse(b.dueAt) : 0;
  return period[taskDayPeriod(a.day, a.status ?? "todo", today)] - period[taskDayPeriod(b.day, b.status ?? "todo", today)] ||
    fit(a) - fit(b) || priority[a.priority] - priority[b.priority] ||
    Number(a.status !== "in_progress") - Number(b.status !== "in_progress") || (Number.isFinite(deadline) ? deadline : 0) || a.day.localeCompare(b.day) || a.id.localeCompare(b.id);
}

/** Deterministic guidance, not an assessment of understanding or fabricated availability. */
export function suggestedTasks(tasks: Task[], today: string, zone: string, availableMinutes?: number): Task[] {
  const row = (task: Task) => ({ id: task.id, day: taskDay(task, zone), status: task.status, priority: task.priority, estimatedMinutes: task.estimated_minutes, dueAt: task.due_at });
  return tasks.filter(task => task.status !== "completed").sort((a, b) => compareStudyTasks(row(a), row(b), today, availableMinutes));
}
