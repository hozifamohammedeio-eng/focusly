import { dateAdd, toInstant, validDate, weekStart, type Block } from "@/features/planning/logic";

export type Locale = "en" | "ar";
export type WorkType = "lecture" | "revision" | "homework" | "practice" | "reading" | "project" | "other";
export type Priority = "low" | "medium" | "high";
export type Preference = "morning" | "afternoon" | "evening" | "flexible";
export type Style = "balanced" | "light" | "productive" | "catchup";
export type FixedEvent = { id: string; subjectId: string; title: string; date: string; start: string; end: string; notes: string };
export type PlannerInput = {
  weekStart: string; zone: string; locale: Locale;
  workload: Record<string, string>; backlog: string; exams: string;
  fixed: FixedEvent[]; dailyMinutes: number; preferred: Preference;
  sessionMinutes: 25 | 45 | 60 | 90; daysOff: string[]; busyDays: string[];
  prioritySubjects: string[]; style: Style;
};
export type WorkItem = {
  id: string; subjectId: string; title: string; type: WorkType;
  estimatedMinutes: number; priority: Priority; isBacklog: boolean; deadline: string | null;
};
export type PlanSession = {
  id: string; workItemId: string; subjectId: string; title: string; date: string;
  start: string; end: string; type: WorkType;
};
/** Work the week had no room for. Computed by the server from the validated plan, never taken from the model. */
export type Shortfall = { minutes: number; items: { title: string; minutes: number }[] };
export type GeneratedPlan = { items: WorkItem[]; sessions: PlanSession[]; summary: string; reasoning: string[]; shortfall?: Shortfall };
/** A generated session may not start sooner than this after the moment of generation, so a plan stays valid while it is reviewed. */
export const PLAN_LEAD_MINUTES = 10;
export type PlanCheck = { now?: number; lead?: number; allowShortfall?: boolean };
export type Validation = { ok: true; plan: GeneratedPlan } | { ok: false; reason: string };
const uuid = /^[a-zA-Z0-9_-]{1,50}$/;
const time = /^([01]\d|2[0-3]):[0-5]\d$/;
const types: WorkType[] = ["lecture", "revision", "homework", "practice", "reading", "project", "other"];
const priorities: Priority[] = ["low", "medium", "high"];
const preferences: Preference[] = ["morning", "afternoon", "evening", "flexible"];
const styles: Style[] = ["balanced", "light", "productive", "catchup"];
const text = (value: unknown, max: number): value is string => typeof value === "string" && value.trim().length > 0 && value.length <= max && !/[\x00-\x08\x0e-\x1f]/.test(value);
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const minutes = (start: string, end: string) => {
  if (!time.test(start) || !time.test(end)) return -1;
  return (Number(end.slice(0, 2)) * 60 + Number(end.slice(3))) - (Number(start.slice(0, 2)) * 60 + Number(start.slice(3)));
};
export function validateInput(input: unknown, subjectIds: Set<string>): input is PlannerInput {
  if (!record(input) || !validDate(String(input.weekStart)) || weekStart(String(input.weekStart)) !== input.weekStart ||
    !["ar", "en"].includes(String(input.locale)) || !text(input.zone, 100) ||
    !Number.isInteger(input.dailyMinutes) || Number(input.dailyMinutes) < 30 || Number(input.dailyMinutes) > 480 ||
    !preferences.includes(input.preferred as Preference) || ![25, 45, 60, 90].includes(Number(input.sessionMinutes)) ||
    !styles.includes(input.style as Style) || !record(input.workload) ||
    (input.backlog !== "" && !text(input.backlog, 2000)) || (input.exams !== "" && !text(input.exams, 1000)) ||
    !Array.isArray(input.fixed) || input.fixed.length > 20 ||
    !Array.isArray(input.daysOff) || !Array.isArray(input.busyDays) || !Array.isArray(input.prioritySubjects)) return false;
  const days = new Set(Array.from({ length: 7 }, (_, i) => dateAdd(input.weekStart as string, i)));
  if (Object.entries(input.workload).length > 30 || Object.entries(input.workload).some(([id, value]) => !subjectIds.has(id) || typeof value !== "string" || value.length > 2000)) return false;
  if ([input.daysOff, input.busyDays].some(list => list.length > 7 || list.some(day => typeof day !== "string" || !days.has(day))) ||
    input.prioritySubjects.length > subjectIds.size || input.prioritySubjects.some(id => !subjectIds.has(id))) return false;
  return input.fixed.every(event => record(event) && uuid.test(String(event.id)) && subjectIds.has(String(event.subjectId)) &&
    text(event.title, 200) && days.has(String(event.date)) && minutes(String(event.start), String(event.end)) >= 5 &&
    minutes(String(event.start), String(event.end)) <= 720 && typeof event.notes === "string" && event.notes.length <= 1000 &&
    !!toInstant(event.date as string, event.start as string, input.zone as string) && !!toInstant(event.date as string, event.end as string, input.zone as string));
}
export function hasWorkload(input: PlannerInput) {
  return Object.values(input.workload).some(value => value.trim()) || !!input.backlog.trim() || input.fixed.length > 0;
}
export function parsePlan(value: unknown): GeneratedPlan | null {
  if (!record(value) || !Array.isArray(value.items) || !Array.isArray(value.sessions) || !text(value.summary, 500) ||
    !Array.isArray(value.reasoning) || value.reasoning.length > 5 || value.reasoning.some(x => !text(x, 300)) ||
    value.items.length > 50 || value.sessions.length > 70) return null;
  for (const item of value.items) if (!record(item) || !uuid.test(String(item.id)) || typeof item.subjectId !== "string" ||
    !text(item.title, 200) || !types.includes(item.type as WorkType) ||
    !Number.isInteger(item.estimatedMinutes) || Number(item.estimatedMinutes) < 5 || Number(item.estimatedMinutes) > 480 ||
    !priorities.includes(item.priority as Priority) || typeof item.isBacklog !== "boolean" ||
    !(item.deadline === null || typeof item.deadline === "string" && validDate(item.deadline))) return null;
  for (const session of value.sessions) if (!record(session) || !uuid.test(String(session.id)) || !uuid.test(String(session.workItemId)) ||
    typeof session.subjectId !== "string" || !text(session.title, 200) || !validDate(String(session.date)) ||
    !time.test(String(session.start)) || !time.test(String(session.end)) || !types.includes(session.type as WorkType)) return null;
  const gap = value.shortfall;
  if (gap !== undefined && (!record(gap) || !Number.isInteger(gap.minutes) || Number(gap.minutes) < 0 || !Array.isArray(gap.items) ||
    gap.items.length > 50 || gap.items.some(row => !record(row) || !text(row.title, 200) || !Number.isInteger(row.minutes)))) return null;
  return value as GeneratedPlan;
}
/**
 * Hard rules, applied to whatever the model returned. `now` defaults to the real clock, so a caller that forgets it is still safe:
 * no session starts before now (plus `lead`), and none is longer than the length the student chose.
 */
export function validatePlan(plan: GeneratedPlan, input: PlannerInput, subjectIds: Set<string>, existing: Block[],
  options: PlanCheck = {}): Validation {
  if (!validateInput(input, subjectIds)) return { ok: false, reason: "input" };
  const earliest = (options.now ?? Date.now()) + (options.lead ?? 0) * 60000;
  const ids = new Set<string>();
  const items = new Map<string, WorkItem>();
  for (const item of plan.items) {
    if (ids.has(item.id) || !subjectIds.has(item.subjectId)) return { ok: false, reason: "item" };
    ids.add(item.id); items.set(item.id, item);
  }
  ids.clear();
  const intervals: { start: number; end: number }[] = [];
  const totals = new Map<string, number>();
  const expectedDays = new Set(Array.from({ length: 7 }, (_, i) => dateAdd(input.weekStart, i)));
  for (const block of existing) {
    // Existing weekly recurrences are expanded by the shared Planner logic before calling this validator.
    intervals.push({ start: Date.parse(block.starts_at), end: Date.parse(block.ends_at) });
  }
  const fixedIds = new Set<string>();
  for (const event of input.fixed) {
    const start = toInstant(event.date, event.start, input.zone), end = toInstant(event.date, event.end, input.zone);
    if (!start || !end || fixedIds.has(event.id) || Date.parse(end) <= Date.parse(start)) return { ok: false, reason: "fixed" };
    fixedIds.add(event.id);
    if (intervals.some(other => Date.parse(start) < other.end && other.start < Date.parse(end))) return { ok: false, reason: "overlap" };
    intervals.push({ start: Date.parse(start), end: Date.parse(end) });
  }
  for (const session of plan.sessions) {
    const item = items.get(session.workItemId);
    if (ids.has(session.id) || !item || item.subjectId !== session.subjectId || !subjectIds.has(session.subjectId) ||
      !expectedDays.has(session.date) || input.daysOff.includes(session.date)) return { ok: false, reason: "session" };
    ids.add(session.id);
    const start = toInstant(session.date, session.start, input.zone), end = toInstant(session.date, session.end, input.zone);
    if (!start || !end) return { ok: false, reason: "time" };
    const a = Date.parse(start), b = Date.parse(end), duration = (b - a) / 60000;
    if (duration < 5 || !Number.isInteger(duration)) return { ok: false, reason: "duration" };
    if (a < earliest) return { ok: false, reason: "past" };
    if (duration > input.sessionMinutes) return { ok: false, reason: "length" };
    if (intervals.some(other => a < other.end && other.start < b)) return { ok: false, reason: "overlap" };
    intervals.push({ start: a, end: b });
    totals.set(session.date, (totals.get(session.date) ?? 0) + duration);
    if ((totals.get(session.date) ?? 0) > input.dailyMinutes) return { ok: false, reason: "capacity" };
  }
  if (plan.items.some(item => {
    const scheduled = plan.sessions.filter(session => session.workItemId === item.id)
      .reduce((sum, session) => sum + minutes(session.start, session.end), 0);
    return scheduled < item.estimatedMinutes && !options.allowShortfall || scheduled > item.estimatedMinutes + input.sessionMinutes;
  })) return { ok: false, reason: "unscheduled" };
  return { ok: true, plan };
}

const USEFUL_MINUTES = 15;
/** True when some day still has a usable gap (and daily allowance) the plan did not use. */
function hasRoom(plan: GeneratedPlan, input: PlannerInput, existing: Block[], earliest: number): boolean {
  const busy = [...existing.map(block => ({ start: Date.parse(block.starts_at), end: Date.parse(block.ends_at) })),
    ...input.fixed.flatMap(event => {
      const start = toInstant(event.date, event.start, input.zone), end = toInstant(event.date, event.end, input.zone);
      return start && end ? [{ start: Date.parse(start), end: Date.parse(end) }] : [];
    }),
    ...plan.sessions.flatMap(session => {
      const start = toInstant(session.date, session.start, input.zone), end = toInstant(session.date, session.end, input.zone);
      return start && end ? [{ start: Date.parse(start), end: Date.parse(end) }] : [];
    })].sort((a, b) => a.start - b.start);
  return Array.from({ length: 7 }, (_, i) => dateAdd(input.weekStart, i)).some(day => {
    if (input.daysOff.includes(day)) return false;
    const used = plan.sessions.filter(session => session.date === day).reduce((sum, session) => sum + minutes(session.start, session.end), 0);
    const open = toInstant(day, "07:00", input.zone), close = toInstant(day, "23:00", input.zone);
    if (input.dailyMinutes - used < USEFUL_MINUTES || !open || !close) return false;
    let cursor = Math.max(Date.parse(open), earliest);
    const stop = Date.parse(close);
    for (const slot of busy) {
      if (slot.end <= cursor) continue;
      if (slot.start >= stop) break;
      if (slot.start - cursor >= USEFUL_MINUTES * 60000) return true;
      cursor = Math.max(cursor, slot.end);
    }
    return stop - cursor >= USEFUL_MINUTES * 60000;
  });
}

/**
 * Validate, then settle what the plan could not hold. Work may be left unscheduled only when the week truly has no room
 * for it; the plan is then trimmed to what is scheduled and the missing minutes are recorded, so the saved tasks, the sessions
 * and the explanation all agree. With allowShortfall false (an adjustment) every item must be fully scheduled.
 */
export function finalizePlan(plan: GeneratedPlan, input: PlannerInput, subjectIds: Set<string>, existing: Block[],
  options: PlanCheck = {}): Validation {
  const allowShortfall = options.allowShortfall ?? true;
  const checked = validatePlan(plan, input, subjectIds, existing, { ...options, allowShortfall });
  if (!checked.ok || !allowShortfall) return checked;
  const done = new Map(plan.items.map(item => [item.id, plan.sessions.filter(session => session.workItemId === item.id)
    .reduce((sum, session) => sum + minutes(session.start, session.end), 0)]));
  const short = plan.items.filter(item => done.get(item.id)! < item.estimatedMinutes);
  if (!short.length) return { ok: true, plan };
  const earliest = (options.now ?? Date.now()) + (options.lead ?? 0) * 60000;
  if (hasRoom(plan, input, existing, earliest)) return { ok: false, reason: "unscheduled" };
  const missing = short.map(item => ({ title: item.title, minutes: item.estimatedMinutes - done.get(item.id)! }));
  return { ok: true, plan: { ...plan,
    items: plan.items.filter(item => done.get(item.id)! > 0).map(item => short.includes(item) ? { ...item, estimatedMinutes: done.get(item.id)! } : item),
    shortfall: { minutes: missing.reduce((sum, row) => sum + row.minutes, 0), items: missing } } };
}
