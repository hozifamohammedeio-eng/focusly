import { dateAdd, dayInZone, overlaps, toInstant, type Block, type Subject, type Task } from "../planning/logic.ts";
import type { FocusSession } from "../focus/logic.ts";
import type { BuildingId } from "../city3d/model.ts";

/** The trial's sample data. Every date is counted from the visitor's own today, so it never looks old. */
export const OWNER = "demo";
export type Lang = "ar" | "en";
export type DemoSession = FocusSession & { building: BuildingId | null };
type Text = Record<Lang, string>;

const SUBJECTS = [
  ["demo-math", "Mathematics", "#3f88e8"], ["demo-physics", "Physics", "#8b6ff0"],
  ["demo-chemistry", "Chemistry", "#ee9627"], ["demo-english", "English", "#2fae74"],
] as const;
type SubjectId = (typeof SUBJECTS)[number][0];

export const sampleSubjects: Subject[] = SUBJECTS.map(([id, name, color], sort_order) => ({
  id, name, color, sort_order, user_id: OWNER, archived_at: null, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
}));

/** id, day from today, subject, priority, minutes, done, title. */
const TASKS: [string, number, SubjectId, Task["priority"], number, boolean, Text][] = [
  ["demo-task-1", -1, "demo-math", "medium", 25, true, { ar: "مراجعة قواعد الاشتقاق", en: "Review the differentiation rules" }],
  ["demo-task-2", 0, "demo-english", "medium", 25, true, { ar: "قراءة نص الوحدة الثانية", en: "Read the Unit 2 text" }],
  ["demo-task-3", 0, "demo-chemistry", "high", 25, false, { ar: "مراجعة تفاعلات الأكسدة والاختزال", en: "Review redox reactions" }],
  ["demo-task-4", 0, "demo-math", "medium", 45, false, { ar: "حل تمارين التفاضل", en: "Solve the calculus exercises" }],
  ["demo-task-5", 0, "demo-physics", "low", 25, false, { ar: "تلخيص قوانين الحركة", en: "Summarize the laws of motion" }],
  ["demo-task-6", 1, "demo-chemistry", "medium", 25, false, { ar: "حل أسئلة الفصل الثالث", en: "Answer the Chapter 3 questions" }],
  ["demo-task-7", 2, "demo-physics", "high", 50, false, { ar: "الاستعداد لاختبار الفيزياء", en: "Prepare for the physics quiz" }],
  ["demo-task-8", 3, "demo-english", "low", 25, false, { ar: "كتابة فقرة عن البيئة", en: "Write a paragraph about the environment" }],
];

/** id, day from today, start, minutes, subject, title. */
type Slot = [string, number, string, number, SubjectId, Text];
const BLOCKS: Slot[] = [
  ["demo-block-1", -2, "17:00", 45, "demo-math", { ar: "تمارين التفاضل", en: "Calculus practice" }],
  ["demo-block-2", -1, "18:00", 50, "demo-physics", { ar: "قوانين نيوتن", en: "Newton's laws" }],
  ["demo-block-3", 0, "17:00", 25, "demo-chemistry", { ar: "الأكسدة والاختزال", en: "Redox reactions" }],
  ["demo-block-4", 0, "19:00", 45, "demo-math", { ar: "حل التمارين", en: "Exercises" }],
  ["demo-block-5", 1, "17:00", 45, "demo-english", { ar: "مفردات الوحدة الثانية", en: "Unit 2 vocabulary" }],
];
/** The prepared weekly plan. Different hours from the blocks above, so accepting it never clashes with them. */
const PLAN: Slot[] = [
  ["demo-plan-1", 1, "19:00", 45, "demo-chemistry", { ar: "أسئلة الفصل الثالث", en: "Chapter 3 questions" }],
  ["demo-plan-2", 2, "16:00", 50, "demo-physics", { ar: "مراجعة قبل الاختبار", en: "Quiz review" }],
  ["demo-plan-3", 3, "17:00", 45, "demo-math", { ar: "تطبيقات على التفاضل", en: "Calculus applications" }],
  ["demo-plan-4", 4, "18:00", 25, "demo-english", { ar: "كتابة ومراجعة", en: "Writing and review" }],
];

const TITLES: Record<string, Text> = Object.fromEntries([
  ...TASKS.map(row => [row[0], row[6]] as const), ...[...BLOCKS, ...PLAN].map(row => [row[0], row[5]] as const),
]);
/** A sample title follows the language of the page until the visitor writes another one. */
export function localTitle<T extends { id: string; title: string }>(row: T, lang: Lang): T {
  const known = TITLES[row.id];
  return known && (row.title === known.ar || row.title === known.en) ? { ...row, title: known[lang] } : row;
}

export function sampleTasks(now: number, zone: string): Task[] {
  const today = dayInZone(now, zone), stamp = new Date(now).toISOString();
  return TASKS.map(([id, day, subject_id, priority, estimated_minutes, done, title]) => ({
    id, user_id: OWNER, subject_id, title: title.ar, notes: null, priority, estimated_minutes, status: done ? "completed" : "todo",
    completed_at: done ? stamp : null, due_at: null, due_on: dateAdd(today, day), task_date: dateAdd(today, day), created_at: stamp, updated_at: stamp,
  }));
}

function blocksFrom(slots: Slot[], now: number, zone: string): Block[] {
  const today = dayInZone(now, zone), stamp = new Date(now).toISOString();
  return slots.flatMap(([id, day, time, minutes, subject_id, title]) => {
    const starts_at = toInstant(dateAdd(today, day), time, zone);
    return starts_at ? [{
      id, user_id: OWNER, subject_id, task_id: null, title: title.ar, notes: null, repeat_weekly: false, time_zone: zone, starts_at,
      ends_at: new Date(Date.parse(starts_at) + minutes * 60_000).toISOString(), created_at: stamp, updated_at: stamp,
    }] : [];
  });
}
export const sampleBlocks = (now: number, zone: string) => blocksFrom(BLOCKS, now, zone);
/** The plan's sessions that still fit beside what the visitor has added. */
export const samplePlan = (now: number, zone: string, blocks: Block[]) => blocksFrom(PLAN, now, zone).filter(row => !overlaps(row, blocks));

/**
 * One week of finished sessions, oldest first: 20 sessions of 25 minutes or more, so 20 floors.
 * Three buildings are complete, "needle" misses one floor and the main tower has started.
 */
const WEEK: [BuildingId, number, SubjectId][][] = [
  [["lib", 25, "demo-math"], ["lib", 25, "demo-chemistry"], ["lib", 45, "demo-physics"]],
  [["arch", 25, "demo-english"], ["arch", 50, "demo-math"], ["arch", 25, "demo-chemistry"]],
  [["wave", 25, "demo-physics"], ["wave", 25, "demo-math"], ["wave", 25, "demo-english"]],
  [["needle", 45, "demo-chemistry"], ["needle", 25, "demo-math"], ["needle", 25, "demo-physics"]],
  [["needle", 25, "demo-math"], ["needle", 25, "demo-english"], ["needle", 50, "demo-physics"], ["hero", 25, "demo-chemistry"]],
  [["needle", 25, "demo-chemistry"], ["hero", 45, "demo-math"], ["hero", 25, "demo-english"]],
  [["hero", 25, "demo-math"]],
];
export function sampleSessions(now: number, zone: string): DemoSession[] {
  const today = dayInZone(now, zone);
  return WEEK.flatMap((day, index) => day.map(([building, minutes, subject_id], order): DemoSession => {
    const date = dateAdd(today, index - 6), last = index === 6;
    // Today's session ended a little while ago; just after midnight it belongs to last night instead.
    const evening = Date.parse(toInstant(date, "16:00", zone) ?? `${date}T16:00:00Z`) + order * 75 * 60_000;
    const recent = now - 40 * 60_000, ended = last ? recent : evening, ended_at = new Date(ended).toISOString();
    return sessionRow({ id: `demo-session-${index}-${order}`, subject_id, planned: minutes * 60, started: ended - minutes * 60_000, building, done: { ended_at, seconds: minutes * 60 } });
  })).sort((a, b) => a.ended_at!.localeCompare(b.ended_at!));
}

export function sessionRow({ id, subject_id = null, task_id = null, planned, started, building, done }: {
  id: string; subject_id?: string | null; task_id?: string | null; planned: number | null; started: number; building: BuildingId | null;
  done?: { ended_at: string; seconds: number };
}): DemoSession {
  const stamp = new Date(started).toISOString();
  return {
    id, user_id: OWNER, subject_id, task_id, planned_seconds: planned, building, created_at: stamp, updated_at: done?.ended_at ?? stamp, started_at: stamp,
    timer_state: done ? "completed" : "running", completed: !!done, accumulated_seconds: done?.seconds ?? 0, running_since: done ? null : stamp,
    duration_seconds: done?.seconds ?? 0, ended_at: done?.ended_at ?? null,
  } as DemoSession;
}
