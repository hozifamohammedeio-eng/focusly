import { isolate } from "@/lib/format/bidi";
import "server-only";
import { dayInZone, localParts, validSubject } from "@/features/planning/logic";
import { reminderFromLocal, type Locale } from "../model";
import { companionTone } from "../tone";
import { missing, missingSubject, type AgentChoice } from "./execute";
import type { AgentMemory } from "./memory";
import { resolveDay, resolveTime, type AgentCall } from "./registry";
import { blockMatch, refFor, reminderMatch, subjectMatch, taskMatch, writtenSubjectName, type AgentRef, type Match } from "./resolve";
import type { AgentSnapshot } from "./snapshot";

export type Preflight =
  | { ok: true; calls: AgentCall[]; message?: string }
  | { ok: false; message: string; call?: AgentCall; choices?: AgentChoice[] };

type Checked = { calls: AgentCall[]; message?: string } | { fail: string; choices?: AgentChoice[]; call?: AgentCall };
const say = (locale: Locale, en: string, ar: string) => locale === "ar" ? ar : en;

/**
 * Runs before a confirmation card, with no writes: the same lookups the executor will make, and the details it requires.
 * Targets are rewritten to their exact names, so the confirmed action finds the row that was proposed.
 */
export function preflight(calls: AgentCall[], snapshot: AgentSnapshot, locale: Locale, memory: AgentRef | null,
  session: AgentMemory, said: string[] = []): Preflight {
  const ready: AgentCall[] = [];
  let message: string | undefined;
  for (const original of calls) {
    const call = asSession(original, said);
    const kind = (["task", "subject", "block", "reminder"] as const).find(name => call.tool.includes(name));
    const reference = (kind ? session.refs?.[kind] : undefined) ?? memory;
    const result = check(call, snapshot, locale, reference, calls.length, said);
    if ("fail" in result) return { ok: false, message: result.fail,
      ...(result.choices ? { choices: result.choices, call: result.call ?? call } : {}) };
    ready.push(...result.calls);
    message = result.message ?? message;
  }
  return { ok: true, calls: ready, ...(message ? { message } : {}) };
}

const TASK_WORDS = /مهم[هة]|واجب|تاسك|\b(?:tasks?|homework|assignments?|to-?do)\b/iu;
/**
 * A request with a time of day is a Planner session unless the student asked for a task. The model can pick the task tool
 * (it also takes a time), so the choice is checked against what was actually said.
 */
function asSession(call: AgentCall, said: string[]): AgentCall {
  const a = call.args;
  if (call.tool !== "create_task" || !a.time || a.priority || a.notes || !said.length || said.some(text => TASK_WORDS.test(text))) return call;
  return { tool: "create_block", args: { title: a.title ?? "", ...(a.subject ? { subject: a.subject } : {}),
    ...(a.day ? { day: a.day } : {}), time: a.time, duration: 25 } };
}

function check(call: AgentCall, snapshot: AgentSnapshot, locale: Locale, memory: AgentRef | null, total: number, said: string[]): Checked {
  const a = call.args;
  const fail = (en: string, ar: string): Checked => ({ fail: say(locale, en, ar) });
  const lost = <T extends { id: string; title?: string; name?: string }>(match: Match<T>, kind: AgentRef["kind"]): Checked => {
    const result = missing(match, locale, kind, snapshot.zone);
    return { fail: result.message, ...(result.choices ? { choices: result.choices } : {}) };
  };
  const day = a.day ? resolveDay(a.day, snapshot.today) : null;
  const time = a.time ? resolveTime(a.time) : null;
  if (a.day && !day) return fail("I need a clear day for that.", "أحتاج إلى معرفة اليوم بالتحديد.");
  if (a.time && !time) return fail("What time should I use?", "حدّد الساعة المناسبة.");
  /** Use the exact name only when it leads back to the same row; otherwise keep what was asked. */
  const pin = <T extends { id: string }>(found: T, name: string, again: Match<T>) =>
    again.kind === "found" && again.value.id === found.id ? { query: name } : {};

  /** A named subject must exist. When it does not, the card can add it together with the one change that needs it. */
  const withSubject = (wanted: string): Checked => {
    const match = subjectMatch(snapshot, wanted, memory);
    if (match.kind === "found") return { calls: [{ tool: call.tool, args: { ...a, subject: match.value.name } }] };
    if (match.kind === "ambiguous") return lost(match, "subject");
    // The new subject carries the student's own word, not the model's translation of it.
    const name = writtenSubjectName(wanted, said, locale);
    // At most two changes per card, so a new subject can only accompany a single session or task.
    if (total !== 1 || !validSubject(name, "#ee9627")) return { fail: missingSubject(locale, name) };
    return { calls: [{ tool: "create_subject", args: { title: name } },
      { tool: call.tool, args: { ...a, subject: name, title: a.title ?? name } }],
      message: say(locale, `You don't have a subject called "${isolate(name)}". Add it and the ${call.tool === "create_block" ? "session" : "task"}?`,
        `لا توجد لديك مادة باسم «${isolate(name)}». ${companionTone.confirm(locale, 2)}`) };
  };

  switch (call.tool) {
    case "update_task": case "complete_task": case "delete_task": {
      const match = taskMatch(snapshot, a.query, call.tool === "update_task" ? a.fromDay : a.fromDay ?? a.day, memory);
      if (match.kind !== "found") return lost(match, "task");
      const task = match.value, key = call.tool === "update_task" ? "fromDay" : "day";
      if (a.subject && subjectMatch(snapshot, a.subject, memory).kind !== "found")
        return { fail: missingSubject(locale, a.subject) };
      return { calls: [{ tool: call.tool, args: { ...a, [key]: task.day,
        ...pin(task, task.title, taskMatch(snapshot, task.title, task.day, null)) } }] };
    }
    case "move_block": case "delete_block": {
      const from = call.tool === "move_block" ? a.fromDay : a.fromDay ?? a.day;
      const match = blockMatch(snapshot, a.query, from, a.fromTime, memory);
      if (match.kind !== "found") return lost(match, "block");
      const block = match.value;
      const on = (from ? resolveDay(from, snapshot.today) : null) ?? dayInZone(block.starts_at, snapshot.zone);
      const at = a.fromTime ?? localParts(block.starts_at, snapshot.zone).time;
      return { calls: [{ tool: call.tool, args: { ...a, fromTime: at,
        ...(call.tool === "move_block" ? { fromDay: on } : { day: on }),
        ...pin(block, block.title, blockMatch(snapshot, block.title, on, at, null)) } }] };
    }
    case "update_subject": case "delete_subject": {
      const match = subjectMatch(snapshot, a.query, memory);
      if (match.kind !== "found") return lost(match, "subject");
      return { calls: [{ tool: call.tool, args: { ...a, query: match.value.name } }] };
    }
    case "edit_reminder": case "cancel_reminder": {
      const match = reminderMatch(snapshot, a.query, memory);
      if (match.kind !== "found") return lost(match, "reminder");
      const item = match.value;
      return { calls: [{ tool: call.tool, args: { ...a, ...pin(item, item.title, reminderMatch(snapshot, item.title, null)) } }] };
    }
    case "create_reminder": {
      if (!day) return fail("Which day should I remind you?", "حدّد يوم التذكير.");
      if (!time) return fail("What time should I use?", "حدّد الساعة المناسبة.");
      return reminderFromLocal(a.title ?? "", day, time, snapshot.zone, Date.parse(snapshot.now), snapshot.owner)
        ? { calls: [call] } : fail("That reminder needs a title and a future time.", "يحتاج التذكير إلى عنوان ووقت قادم.");
    }
    case "create_task": {
      if (!day) return fail("Which day should I put that task on?", "حدّد اليوم الذي تريد وضع المهمة فيه.");
      if (!a.title?.trim()) return fail("What should the task be called?", "اكتب اسم المهمة.");
      return a.subject ? withSubject(a.subject) : { calls: [call] };
    }
    case "create_block": {
      if (!day) return fail("Which day should I add that session?", "حدّد اليوم الذي تريد إضافة الجلسة فيه.");
      if (!time) return fail("What time should I use?", "حدّد الساعة المناسبة.");
      if (a.subject) return withSubject(a.subject);
      // A session needs a subject in Planner. Offer the student's own when none was named.
      const rows = snapshot.subjects.filter(subject => !subject.archived);
      const named = a.title ? subjectMatch(snapshot, a.title, null) : null;
      if (named?.kind === "found") return { calls: [{ tool: call.tool, args: { ...a, subject: named.value.name } }] };
      return rows.length ? { fail: say(locale, "Which subject is this study session for?", "حدّد مادة جلسة الدراسة."),
        call: { tool: call.tool, args: { ...a, subject: "it" } },
        choices: rows.slice(0, 8).map(row => ({ ref: refFor("subject", row), label: isolate(row.name) })) }
        : fail("Add a subject first, then I can schedule it.", "أضف مادة أولًا، ثم يمكنني وضعها في المخطط.");
    }
    default: return { calls: [call] };
  }
}
