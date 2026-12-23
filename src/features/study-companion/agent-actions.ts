"use server";

import { revalidatePath } from "next/cache";
import { UUID, dayInZone, localParts, toInstant } from "@/features/planning/logic";
import { companionStudent } from "./data";
import { companionProviderBusy, providerFailureKind } from "./provider";
import { aiAvailability, AI_UNAVAILABLE_MESSAGE, isAiUnavailable } from "@/features/ai/switch";
import { AI_LIMIT_MESSAGE, consumeAiQuota } from "@/features/ai/quota";
import { COMPANION_MAX_HISTORY_CHARS, COMPANION_MAX_MESSAGE_CHARS } from "./limits";
import { interpretAgentMessage } from "./agent-provider";
import type { Locale } from "./model";
import { executeTool } from "./tools/execute";
import { preflight } from "./tools/preflight";
import type { AgentCard, AgentChoice } from "./tools/execute";
import { type AgentRef } from "./tools/resolve";
import { destructiveTools, directToolCommand, explicitCommand, parseAgentDecision, resolveDay, writeTools, type AgentCall } from "./tools/registry";
import { dayEvents, loadAgentSnapshot, type AgentSnapshot, type Student } from "./tools/snapshot";
import { fastDecision } from "./tools/fast-path";
import { parseAgentContext, remember, validUndo, type AgentContext, type AgentMemory, type AgentUndo } from "./tools/memory";
import { isolate } from "@/lib/format/bidi";
import { companionTone, safeConversationReply } from "./tone";
import { experiencePreferences } from "@/features/study-continuity/preference-actions";
import { freezePlanDates, needsPlanReview } from "./tools/plan-review";

type Recent = { role: "student" | "companion"; text: string };
export type AgentOutcome = { ok: true; text: string; ref?: AgentRef; pending?: { calls: AgentCall[]; requestId: string };
  choice?: { call: AgentCall; requestId: string; options: AgentChoice[] }; memory?: AgentMemory;
  card?: AgentCard; changed?: boolean; taskCompleted?: boolean; reminderCreated?: boolean; companionName?: string; companionSettingChanged?: boolean } |
  { ok: false; text: string; memory?: AgentMemory };
const say = (locale: Locale, en: string, ar: string) => locale === "ar" ? ar : en;
const fail = (locale: Locale, en: string, ar: string): AgentOutcome => ({ ok: false, text: say(locale, en, ar) });
function validInput(message: string, locale: Locale, recent: Recent[], memory: AgentRef | null, requestId: string): boolean {
  return (locale === "ar" || locale === "en") && typeof message === "string" && !!message.trim() && message.length <= COMPANION_MAX_MESSAGE_CHARS &&
    UUID.test(requestId) && Array.isArray(recent) && recent.length <= 4 && recent.every(item => item &&
      (item.role === "student" || item.role === "companion") && typeof item.text === "string" && item.text.length <= COMPANION_MAX_HISTORY_CHARS) &&
    (!memory || UUID.test(memory.id) && ["task", "subject", "block", "reminder"].includes(memory.kind) &&
      typeof memory.title === "string" && memory.title.length <= 200);
}
function safeCalls(value: unknown): AgentCall[] | null {
  const decision = parseAgentDecision({ message: "", explicit: false, calls: value });
  return decision?.calls ?? null;
}
async function studentAndSnapshot(): Promise<{ student: Student; snapshot: AgentSnapshot } | null> {
  const student = await companionStudent(); if (!student) return null;
  const preference = await student.client.from("study_companion_preferences")
    .select("companion_name,enabled,auto_greeting_enabled").eq("user_id", student.user.id).maybeSingle();
  if (preference.error || !preference.data?.enabled) return null;
  const snapshot = await loadAgentSnapshot(student);
  snapshot.companionName = preference.data.companion_name;
  snapshot.companionEnabled = preference.data.enabled;
  snapshot.autoGreetingEnabled = preference.data.auto_greeting_enabled;
  snapshot.responseLength = (await experiencePreferences())?.response_length ?? "short";
  return { student, snapshot };
}

function plannedSlot(snapshot: AgentSnapshot, day: string): AgentCall | null {
  const task = snapshot.tasks.find(item => item.day <= day && item.status !== "completed" && item.subjectId &&
    snapshot.subjects.some(subject => subject.id === item.subjectId && !subject.archived));
  if (!task) return null;
  const subject = snapshot.subjects.find(item => item.id === task.subjectId)!;
  const events = dayEvents(snapshot, day);
  const occupied = [...events.blocks.map(item => [Date.parse(item.starts), Date.parse(item.ends)]),
    ...events.lessons.map(item => [Date.parse(item.starts), Date.parse(item.ends)])];
  for (let hour = 9; hour <= 20; hour++) for (const minute of [0, 30]) {
    const time = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
    const start = toInstant(day, time, snapshot.zone); if (!start || Date.parse(start) < Date.parse(snapshot.now) + 10 * 60000) continue;
    const end = Date.parse(start) + 25 * 60000;
    if (occupied.some(([a, b]) => Date.parse(start) < b! && a! < end)) continue;
    return { tool: "create_block", args: { title: task.title, subject: subject.name, day, time, duration: 25 } };
  }
  return null;
}

/** A confirmation card is shown only for changes that can run: targets resolved, required details present. */
function propose(calls: AgentCall[], text: string, locale: Locale, memory: AgentRef | null, requestId: string,
  snapshot: AgentSnapshot, session: AgentMemory, said: string[] = []): Extract<AgentOutcome, { ok: true }> {
  const checked = preflight(freezePlanDates(calls, snapshot.today), snapshot, locale, memory, session, said);
  if (!checked.ok) {
    const call = checked.call ?? calls[0]!;
    return { ok: true, text: checked.message,
      ...(checked.choices && calls.length === 1 ? { choice: { call, requestId, options: checked.choices } } : {}),
      memory: { ...session, lastCall: call, lastIntent: call.tool } };
  }
  return { ok: true, text: checked.message ?? text, pending: { calls: checked.calls, requestId },
    memory: { ...session, lastCall: checked.calls[0]!, lastIntent: checked.calls[0]!.tool } };
}

async function perform(calls: AgentCall[], locale: Locale, memory: AgentRef | null, requestId: string,
  initial: { student: Student; snapshot: AgentSnapshot }, session: AgentMemory = {}, preferredReference?: AgentRef): Promise<AgentOutcome> {
  const { student } = initial;
  let { snapshot } = initial;
  const messages: string[] = [];
  let ref: AgentRef | undefined;
  let card: AgentCard | undefined;
  let taskCompleted = false;
  for (const [index, call] of calls.entries()) {
    const kind = call.tool.includes("task") ? "task" : call.tool.includes("subject") ? "subject"
      : call.tool.includes("block") ? "block" : call.tool.includes("reminder") ? "reminder" : null;
    const reference = preferredReference ?? (kind ? session.refs?.[kind as AgentRef["kind"]] ?? memory : memory);
    const result = await executeTool(call, snapshot, student, locale, reference ?? null, requestId, index);
    if (!result.ok) {
      if (result.choices?.length && calls.length === 1) return { ok: true, text: companionTone.clarify(locale),
        choice: { call, requestId, options: result.choices },
        memory: { ...session, lastCall: call, lastIntent: call.tool } };
      return { ok: false, text: messages.length ? `${messages.join(" ")} ${result.message}` : result.message, memory: session };
    }
    messages.push(result.message); ref = result.ref ?? ref; memory = result.ref ?? memory;
    card = result.card ?? card;
    taskCompleted ||= result.taskCompleted === true;
    session = remember(session, call, result.ref, call.args.day ? resolveDay(call.args.day, snapshot.today) ?? undefined : undefined, result.undo);
    if (index < calls.length - 1) {
      try { snapshot = await loadAgentSnapshot(student); }
      catch { return { ok: false, text: `${messages.join(" ")} ${say(locale,
        "I couldn't check the next step, so I stopped there.", "تعذّر التحقق من الخطوة التالية، فتوقفت هنا.")}` }; }
    }
  }
  if (calls.some(call => writeTools.has(call.tool))) revalidatePath("/app", "layout");
  return { ok: true, text: messages.join(" "), ...(ref ? { ref } : {}), ...(card ? { card } : {}), memory: session,
    changed: calls.some(call => writeTools.has(call.tool)),
    ...(taskCompleted ? { taskCompleted: true } : {}),
    ...(calls.some(call => call.tool === "create_reminder") ? { reminderCreated: true } : {}),
    ...(calls.some(call => call.tool === "set_companion_enabled" || call.tool === "set_auto_greeting")
      ? { companionSettingChanged: true } : {}),
    ...(calls.find(call => call.tool === "set_companion_name")?.args.value
      ? { companionName: calls.find(call => call.tool === "set_companion_name")!.args.value } : {}) };
}

/** Interpret one bounded turn; explicit simple commands may run without a modal. */
export async function agentMessage(message: string, locale: Locale, recent: Recent[], memory: AgentRef | null,
  requestId: string, rawContext?: AgentContext): Promise<AgentOutcome> {
  // Server-side size cap (the UI limit is only a convenience): a clear message instead of the generic "not clear" one.
  if ((locale === "ar" || locale === "en") && typeof message === "string" && message.length > COMPANION_MAX_MESSAGE_CHARS)
    return { ok: false, text: companionTone.tooLong(locale, COMPANION_MAX_MESSAGE_CHARS) };
  if (!validInput(message, locale, recent, memory, requestId))
    return fail(locale, "That request isn't clear yet.", "الطلب غير واضح.");
  try {
    const initial = await studentAndSnapshot();
    if (!initial) return fail(locale, "Please sign in and enable your companion first.", "سجّل الدخول وفعّل رفيق الدراسة أولًا.");
    const snapshot = initial.snapshot;
    const context = rawContext ? parseAgentContext(rawContext) : { page: "other" as const, memory: {} };
    if (!context) return fail(locale, "That context expired. Please try again.", "انتهت صلاحية هذا السياق. حاول مرة أخرى.");
    const session = context.memory;
    if (/^(?:undo|undo that|تراجع|تراجع عن ذلك|رجعها|رجعه|رجعها زي (?:الاول|الأول)|لا رجع المعاد)$/iu.test(message.trim()))
      return undoAgentAction(session.undo, locale);
    const said = [message, ...recent.filter(item => item.role === "student").map(item => item.text)];
    const fast = fastDecision(message.trim(), snapshot, context);
    if (fast) {
      if (fast.confirm || fast.calls.some(needsPlanReview)) return propose(fast.calls,
        companionTone.confirm(locale, fast.calls.length), locale, memory, requestId, snapshot, session, said);
      return perform(fast.calls, locale, memory, requestId, initial, session);
    }
    // A common read can be answered without an AI call or a write.
    if (/^(what do i have tomorrow\??|ايه عندي بكرة[؟?]?|عندي ايه بكرة[؟?]?)$/iu.test(message.trim())) {
      return perform([{ tool: "read_day", args: { day: "tomorrow" } }], locale, memory, requestId, initial, session);
    }
    // Everything above is deterministic (grammar shortcuts, the undo command, the tomorrow read). Only free text reaches the model,
    // and only when the AI master switch is on and configured; otherwise no provider request is made.
    if (aiAvailability() !== "ready") return { ok: false, text: AI_UNAVAILABLE_MESSAGE[locale], memory: session };
    // Per-user daily and per-minute limit, counted in the database, immediately before the provider request.
    const quota = await consumeAiQuota((await companionStudent())?.client, "companion");
    if (!quota.allowed) return { ok: false, text: AI_LIMIT_MESSAGE[quota.reason][locale], memory: session };
    const decision = await interpretAgentMessage(message.trim(), locale, snapshot, recent, context);
    if (!decision) return { ok: false, text: companionTone.understand(locale) };
    if (!decision.calls.length) return { ok: true,
      text: safeConversationReply(locale, decision.message, explicitCommand(message)),
      memory: session };
    const calls = decision.calls;
    if (calls.length === 1 && calls[0]!.tool === "plan_day") {
      const target = resolveDay(calls[0]!.args.day, snapshot.today);
      if (!target) return fail(locale, "Which day should we plan?", "حدّد اليوم الذي تريد التخطيط له.");
      const proposed = plannedSlot(snapshot, target);
      if (!proposed) return fail(locale, "I couldn't find a suitable free slot for a subject task. Let's check Planner together.",
        "لم أجد وقتًا مناسبًا لمهمة مرتبطة بمادة. لنراجع المخطط معًا.");
      return propose([proposed], say(locale, `How about ${isolate(proposed.args.title ?? "")} at ${proposed.args.time} on ${target}? Apply it?`,
        `أقترح إضافة ${isolate(proposed.args.title ?? "")} الساعة ${proposed.args.time} يوم ${target}. أكّد الاقتراح لتطبيقه.`),
        locale, memory, requestId, snapshot, session);
    }
    const confirm = calls.some(call => writeTools.has(call.tool)) &&
      (calls.length > 1 || calls.some(needsPlanReview) || calls.some(call => destructiveTools.has(call.tool)) || !decision.explicit || !directToolCommand(calls[0]!, message));
    if (confirm) return propose(calls, companionTone.confirm(locale, calls.length), locale, memory, requestId, snapshot, session, said);
    return perform(calls, locale, memory, requestId, initial, session);
  } catch (cause) {
    if (isAiUnavailable(cause)) return { ok: false, text: AI_UNAVAILABLE_MESSAGE[locale] };
    console.error("companion_message_failed", providerFailureKind(cause));
    return { ok: false, text: companionProviderBusy(cause) ? companionTone.busy(locale) : companionTone.understand(locale) };
  }
}

/** Explicit confirmation still re-authenticates, re-resolves, and revalidates ownership. */
export async function confirmAgentCalls(rawCalls: unknown, locale: Locale, memory: AgentRef | null,
  requestId: string, rawContext?: AgentContext): Promise<AgentOutcome> {
  const calls = safeCalls(rawCalls);
  if (!calls?.length || calls.length > 2 || !UUID.test(requestId) || !["ar", "en"].includes(locale) ||
    memory && (!UUID.test(memory.id) || !["task", "subject", "block", "reminder"].includes(memory.kind)))
    return fail(locale, "That proposal expired. Please ask again.", "انتهت صلاحية هذا الاقتراح. اطلبه مرة أخرى.");
  try {
    const initial = await studentAndSnapshot();
    if (!initial) return fail(locale, "Please sign in again.", "سجّل الدخول مرة أخرى.");
    const context = rawContext ? parseAgentContext(rawContext) : { page: "other" as const, memory: {} };
    if (!context) return fail(locale, "That proposal expired. Please ask again.", "انتهت صلاحية هذا الاقتراح. اطلبه مرة أخرى.");
    return perform(calls, locale, memory, requestId, initial, context.memory);
  } catch {
    return fail(locale, "I couldn't apply that. Please check the page before retrying.", "تعذّر تطبيق التغيير. راجع الصفحة قبل المحاولة مرة أخرى.");
  }
}

/** A choice is a reference hint, never a user ID or authorization decision. */
export async function chooseAgentCandidate(rawCall: unknown, rawRef: unknown, locale: Locale, requestId: string,
  rawContext?: AgentContext): Promise<AgentOutcome> {
  const calls = safeCalls([rawCall]);
  const ref = rawRef as AgentRef;
  if (!calls?.length || !UUID.test(requestId) || !ref || !UUID.test(ref.id) ||
    !["task", "subject", "block", "reminder"].includes(ref.kind) || typeof ref.title !== "string" || ref.title.length > 200)
    return fail(locale, "That choice expired. Please ask again.", "انتهت صلاحية هذا الاختيار. اطلبه مرة أخرى.");
  const call = calls[0]!;
  const expectedKind = call.tool.includes("task") ? "task" : call.tool.includes("subject") ? "subject"
    : call.tool.includes("block") ? "block" : call.tool.includes("reminder") ? "reminder" : null;
  const subjectChoice = ref.kind === "subject" && !!call.args.subject &&
    ["create_task", "update_task", "create_block"].includes(call.tool);
  if (ref.kind !== expectedKind && !subjectChoice || !["query", "fromDay", "day", "subject"].some(key => key in call.args))
    return fail(locale, "That choice doesn't match the request.", "الاختيار لا يطابق الطلب.");
  try {
    const initial = await studentAndSnapshot();
    if (!initial) return fail(locale, "Please sign in again.", "سجّل الدخول مرة أخرى.");
    const context = rawContext ? parseAgentContext(rawContext) : { page: "other" as const, memory: {} };
    if (!context) return fail(locale, "That choice expired. Please ask again.", "انتهت صلاحية هذا الاختيار. اطلبه مرة أخرى.");
    const rows = ref.kind === "task" ? initial.snapshot.tasks : ref.kind === "subject" ? initial.snapshot.subjects
      : ref.kind === "block" ? initial.snapshot.blocks : initial.snapshot.reminders;
    const owned = rows.find(row => row.id === ref.id);
    if (!owned) return fail(locale, "I couldn't find that item anymore.", "لم أعد أجد هذا العنصر.");
    const day = ref.kind === "block" ? dayInZone((owned as { starts_at: string }).starts_at, initial.snapshot.zone)
      : ref.kind === "task" ? (owned as { day: string }).day : undefined;
    // Where the chosen item is now goes in the key that tool accepts for it.
    const dayKey = call.tool === "update_task" || call.tool === "move_block" ? "fromDay" : "day";
    const selected: AgentCall = { tool: call.tool, args: { ...call.args,
      ...(subjectChoice ? { subject: ref.title } : { query: "it" }),
      ...(day && !subjectChoice ? { [dayKey]: day } : {}) } };
    // Picking from a list is not a confirmation: schedule changes and deletes still get their card.
    if (needsPlanReview(selected) || destructiveTools.has(selected.tool)) {
      const session = remember(context.memory, selected, ref, day);
      return { ...propose([selected], companionTone.confirm(locale, 1), locale, ref, requestId, initial.snapshot, session), ref };
    }
    return perform([selected], locale, ref, requestId, initial, context.memory, ref);
  } catch {
    return fail(locale, "I couldn't check that choice. Try again.", "تعذّر التحقق من الاختيار. حاول مرة أخرى.");
  }
}

/** Only the immediately preceding goal or Planner edit can be reversed. */
export async function undoAgentAction(rawUndo: unknown, locale: Locale): Promise<AgentOutcome> {
  if (!validUndo(rawUndo)) return { ok: false, text: companionTone.undoUnavailable(locale) };
  const undo: AgentUndo = rawUndo;
  try {
    const initial = await studentAndSnapshot();
    if (!initial) return fail(locale, "Please sign in again.", "سجّل الدخول مرة أخرى.");
    if (undo.kind === "goal") {
      if (initial.snapshot.goal !== undo.after) return { ok: false, text: companionTone.undoUnavailable(locale) };
      const result = await initial.student.client.from("profiles").update({ daily_goal_minutes: undo.before })
        .eq("id", initial.student.user.id).eq("daily_goal_minutes", undo.after).select("id").single();
      if (result.error) return { ok: false, text: companionTone.undoUnavailable(locale) };
    } else {
      const block = initial.snapshot.blocks.find(item => item.id === undo.id);
      if (!block || block.title !== undo.after.title || block.starts_at !== undo.after.start ||
        block.ends_at !== undo.after.end) return { ok: false, text: companionTone.undoUnavailable(locale) };
      const previousDay = dayInZone(undo.before.start, initial.snapshot.zone);
      const currentDay = dayInZone(undo.after.start, initial.snapshot.zone);
      const result = await executeTool({ tool: "move_block", args: { query: "it", fromDay: currentDay,
        day: previousDay, time: localParts(undo.before.start, initial.snapshot.zone).time,
        duration: Math.round((Date.parse(undo.before.end) - Date.parse(undo.before.start)) / 60000),
        title: undo.before.title } }, initial.snapshot, initial.student, locale,
      { kind: "block", id: block.id, title: block.title }, crypto.randomUUID(), 0);
      if (!result.ok) return { ok: false, text: result.message };
    }
    revalidatePath("/app", "layout");
    return { ok: true, text: companionTone.undoDone(locale), changed: true, memory: {} };
  } catch { return { ok: false, text: companionTone.undoUnavailable(locale) }; }
}
