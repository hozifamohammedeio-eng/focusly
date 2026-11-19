import { dateAdd } from "@/features/planning/logic";
import type { Student } from "./snapshot";
import type { Database } from "@/types/database";

/**
 * Bounded task reads for the companion. Before, every agent turn (and the host's context load) read ALL of the student's
 * task rows, page after page with no filter. Now it reads a window, with LIMITs:
 *   near  open tasks due up to today + NEAR_DAYS (overdue, today, the next days), most recent first   LIMIT NEAR_LIMIT
 *   far   open tasks due later, soonest first                                                           LIMIT FAR_LIMIT
 *   done  tasks completed within the last DONE_DAYS days (so "undo that" and "put it back" still resolve) LIMIT DONE_LIMIT
 * The model prompt keeps its own cap (16 tasks) on top of this.
 */
export const TASKS_NEAR_DAYS = 14;
export const TASKS_NEAR_LIMIT = 200;
export const TASKS_FAR_LIMIT = 100;
export const TASKS_DONE_DAYS = 14;
export const TASKS_DONE_LIMIT = 100;

type Task = Database["public"]["Tables"]["tasks"]["Row"];
type Client = Student["client"];

// The previous reads were ordered by id; keep that order so a student inside every window sees identical results.
const byId = (a: Task, b: Task) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Open tasks due on or before `through`, nearest first (used by the host's context, which only needs through tomorrow). */
export async function openTasksThrough(client: Client, owner: string, through: string, limit = TASKS_NEAR_LIMIT): Promise<Task[]> {
  const result = await client.from("tasks").select("*").eq("user_id", owner).neq("status", "completed")
    .lte("task_date", through).order("task_date", { ascending: false }).limit(limit);
  if (result.error) throw new Error("Study workspace unavailable");
  return (result.data as Task[]).sort(byId);
}

/** The agent snapshot's task window (see the table above). */
export async function snapshotTasks(client: Client, owner: string, today: string): Promise<Task[]> {
  const horizon = dateAdd(today, TASKS_NEAR_DAYS);
  const [near, far, done] = await Promise.all([
    openTasksThrough(client, owner, horizon, TASKS_NEAR_LIMIT),
    client.from("tasks").select("*").eq("user_id", owner).neq("status", "completed")
      .gt("task_date", horizon).order("task_date", { ascending: true }).limit(TASKS_FAR_LIMIT),
    client.from("tasks").select("*").eq("user_id", owner).eq("status", "completed")
      .gte("task_date", dateAdd(today, -TASKS_DONE_DAYS)).order("task_date", { ascending: false }).limit(TASKS_DONE_LIMIT),
  ]);
  if (far.error || done.error) throw new Error("Study workspace unavailable");
  return [...near, ...(far.data as Task[]), ...(done.data as Task[])].sort(byId);
}
