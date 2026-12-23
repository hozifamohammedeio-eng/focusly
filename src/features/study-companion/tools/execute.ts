import "server-only";
import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { mutate } from "@/features/planning/actions";
import { getAchievements } from "@/features/progression/data";
import { getChallenges } from "@/features/challenges/data";
import { getCityOverview } from "@/features/city/data";
import { readCityV2 } from "@/features/city3d/server";
import { cityV2Summary } from "@/features/city3d/summary";
import { city3dCopy } from "@/features/i18n/city3d";
import { arabicCount } from "@/features/i18n/plural";
import { dateAdd, dayInZone, localParts, overlaps, toInstant, validSubject, validTask, validText, validZone, weekday,
  type Block } from "@/features/planning/logic";
import { saveCompanionName, saveCompanionPreferences, createStudyReminder } from "../actions";
import { reminderFromLocal, validCompanionName, type Locale } from "../model";
import { resolveDay, resolveTime, type AgentCall } from "./registry";
import { blockMatch, refFor, reminderMatch, subjectMatch, taskMatch, type AgentRef, type Match } from "./resolve";
import { dayEvents, type AgentSnapshot, type Student } from "./snapshot";
import type { AgentUndo } from "./memory";
import { isolate } from "@/lib/format/bidi";
import { companionTone } from "../tone";
import { studyMessages } from "@/features/study-continuity/motivation";
import { taskDayPeriod } from "@/features/planning/task-context";

export type AgentCard = { kind: "task" | "block" | "reminder"; title: string; detail: string };
export type AgentChoice = { ref: AgentRef; label: string };
export type ToolResult = { ok: boolean; message: string; ref?: AgentRef; ambiguous?: boolean;
  choices?: AgentChoice[]; card?: AgentCard; undo?: AgentUndo;
  /** True only when this call newly completed a task (never for "already complete" or putting a task back). */
  taskCompleted?: boolean };
const arMinutes = (n: number) => arabicCount(n, { one: "دقيقة واحدة", two: "دقيقتين", few: "دقائق", many: "دقيقة" });
const phrase = (locale: Locale, en: string, ar: string) => locale === "ar" ? ar : en;
const error = (locale: Locale, en: string, ar: string): ToolResult => ({ ok: false, message: phrase(locale, en, ar) });
const found = <T>(match: Match<T>, locale: Locale): match is { kind: "found"; value: T } => { void locale; return match.kind === "found"; };
export function missing<T extends { id: string; title?: string; name?: string; day?: string; starts_at?: string; remindAt?: string }>(
  match: Match<T>, locale: Locale, kind: AgentRef["kind"], zone?: string): ToolResult {
  if (match.kind === "ambiguous") return { ok: false, ambiguous: true,
    message: phrase(locale, `I found several matches: ${match.choices.map(row => `${isolate(row.title ?? row.name ?? "")}${row.day ? ` (${row.day})` : ""}`).join("; ")}. Which one?`,
      `وجدت أكثر من عنصر: ${match.choices.map(row => `${isolate(row.title ?? row.name ?? "")}${row.day ? ` (${row.day})` : ""}`).join("؛ ")}. حدّد العنصر المقصود.`),
    choices: match.choices.slice(0, 4).map(row => ({ ref: refFor(kind, row),
      label: [isolate(row.title ?? row.name ?? ""), row.day ?? (zone && (row.starts_at ?? row.remindAt)
        ? `${localParts((row.starts_at ?? row.remindAt)!, zone).day} · ${localParts((row.starts_at ?? row.remindAt)!, zone).time}` : undefined)]
        .filter(Boolean).join(" · ") })) };
  return { ok: false, message: companionTone.notFound(locale) };
}
export function missingSubject(locale: Locale, name: string): string {
  return phrase(locale, `You don't have a subject called "${isolate(name)}". Add it in Subjects, or tell me which subject to use.`,
    `لا توجد لديك مادة باسم «${isolate(name)}». أضفها من صفحة المواد، أو حدّد المادة التي تريدها.`);
}
function form(values: Record<string, string | number | null | undefined>): FormData {
  const result = new FormData();
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== null) result.set(key, String(value));
  return result;
}
function requestUuid(requestId: string, index: number): string {
  const hex = createHash("sha256").update(`${requestId}:${index}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
function dayValue(raw: string | undefined, snapshot: AgentSnapshot, locale: Locale): string | ToolResult {
  const day = resolveDay(raw, snapshot.today);
  return day ?? error(locale, "I need a clear day for that.", "أحتاج إلى معرفة اليوم بالتحديد.");
}
function timeValue(raw: string | undefined, locale: Locale): string | ToolResult {
  const time = resolveTime(raw);
  return time ?? error(locale, "What time should I use?", "حدّد الساعة المناسبة.");
}
const isError = (value: string | ToolResult): value is ToolResult => typeof value !== "string";
function confirmMutation(result: Awaited<ReturnType<typeof mutate>>, locale: Locale): ToolResult | null {
  if (result.success) return null;
  if (result.error === "overlap") return { ok: false, message: companionTone.overlap(locale) };
  if (result.error === "expired") return error(locale, "Please sign in again before changing anything.", "سجّل الدخول مرة أخرى قبل إجراء أي تغيير.");
  return error(locale, "I couldn't change that, so I left it as it was.", "تعذّر إجراء التغيير، فبقي كل شيء كما هو.");
}

async function lessonConflict(student: Student, owner: string, start: string, end: string): Promise<boolean | null> {
  const result = await student.client.from("study_schedule_items").select("weekday,local_time,time_zone")
    .eq("user_id", owner).eq("enabled", true);
  if (result.error) return null;
  return result.data.some(item => {
    if (!item.local_time || !validZone(item.time_zone)) return false;
    const local = dayInZone(start, item.time_zone);
    return [-1, 0, 1].some(offset => {
      const day = dateAdd(local, offset);
      if (weekday(day) !== item.weekday) return false;
      const lesson = toInstant(day, item.local_time!.slice(0, 5), item.time_zone);
      return !!lesson && Date.parse(start) < Date.parse(lesson) + 3600000 && Date.parse(lesson) < Date.parse(end);
    });
  });
}

async function allOwnedBlocks(student: Student, owner: string): Promise<Block[] | null> {
  const blocks: Block[] = [];
  for (let page = 0; page < 20; page++) {
    const result = await student.client.from("study_blocks").select("*").eq("user_id", owner).order("id")
      .range(page * 500, page * 500 + 499);
    if (result.error) return null;
    blocks.push(...result.data);
    if (result.data.length < 500) return blocks;
  }
  return null; // Never proceed with an incomplete conflict set.
}

export async function executeTool(call: AgentCall, snapshot: AgentSnapshot, student: Student, locale: Locale,
  memory: AgentRef | null, requestId: string, index: number): Promise<ToolResult> {
  const a = call.args, owner = student.user.id;
  const okay = (en: string, ar: string, ref?: AgentRef): ToolResult => ({ ok: true, message: phrase(locale, en, ar), ...(ref ? { ref } : {}) });
  try {
    switch (call.tool) {
      case "read_day": case "read_week": case "list_schedule": {
        const day = dayValue(a.day, snapshot, locale); if (isError(day)) return day;
        const days = call.tool === "read_week" ? Array.from({ length: 7 }, (_, i) => dateAdd(day, i)) : [day];
        const results = days.map(value => ({ day: value, ...dayEvents(snapshot, value) }));
        const tasks = results.flatMap(row => row.tasks.map(task => `${isolate(task.title)} (${row.day})`)).slice(0, 8);
        const blocks = results.flatMap(row => row.blocks.map(block => `${isolate(block.block.title)} (${row.day} ${localParts(block.starts, snapshot.zone).time})`)).slice(0, 8);
        const lessons = results.flatMap(row => row.lessons.map(lesson => `${isolate(lesson.title)} (${row.day} ${localParts(lesson.starts, snapshot.zone).time})`)).slice(0, 8);
        const parts = call.tool === "list_schedule" ? lessons : [...lessons, ...blocks, ...tasks];
        return okay(parts.length ? `${parts.join("; ")}.` : `Nothing scheduled for ${day}.`,
          parts.length ? `${parts.join("؛ ")}.` : `لا يوجد شيء مسجّل ليوم ${day}.`);
      }
      case "list_tasks": {
        const day = a.day ? dayValue(a.day, snapshot, locale) : null; if (day && isError(day)) return day;
        const rows = snapshot.tasks.filter(task => (!day || task.day === day) &&
          (!a.query || task.title.toLocaleLowerCase().includes(a.query.toLocaleLowerCase()))).slice(0, 8);
          const label = { today: "اليوم", overdue: "متأخرة", upcoming: "قادمة", completed: "مكتملة" };
          return okay(rows.length ? rows.map(task => `${isolate(task.title)} (${task.day}, ${taskDayPeriod(task.day, task.status, snapshot.today)})`).join("; ") : "No matching tasks.",
            rows.length ? rows.map(task => `${isolate(task.title)} (${task.day}، ${label[taskDayPeriod(task.day, task.status, snapshot.today)]})`).join("؛ ") : "لا توجد مهام مطابقة.");
      }
      case "list_subjects": {
        const names = snapshot.subjects.filter(subject => !subject.archived).map(subject => subject.name).slice(0, 20);
        return okay(names.length ? names.join(", ") : "You haven't added subjects yet.", names.length ? names.join("، ") : "لا توجد مواد مضافة بعد.");
      }
      case "list_reminders": {
        const rows = snapshot.reminders.slice(0, 8).map(item => `${isolate(item.title)} (${localParts(item.remindAt, snapshot.zone).day} ${localParts(item.remindAt, snapshot.zone).time})`);
        return okay(rows.length ? rows.join("; ") : "No upcoming reminders.", rows.length ? rows.join("؛ ") : "لا توجد تذكيرات قادمة.");
      }
      case "read_settings": return okay(`Your daily goal is ${snapshot.goal} minutes. Language: ${snapshot.locale}; theme: ${snapshot.theme}; accent: ${snapshot.accent}. Auto greeting is ${snapshot.autoGreetingEnabled ? "on" : "off"}.`,
        `هدفك اليومي ${snapshot.goal} دقيقة. اللغة ${snapshot.locale === "ar" ? "العربية" : "الإنجليزية"}، والمظهر ${({ light: "فاتح", dark: "داكن", system: "حسب الجهاز" } as Record<string, string>)[snapshot.theme] ?? "غير معروف"}. الترحيب التلقائي ${snapshot.autoGreetingEnabled ? "يعمل" : "متوقف"}.`);
      case "read_focus": {
        const [sessions, focus, active] = await Promise.all([
          student.client.from("focus_sessions").select("duration_seconds,completed,started_at")
            .eq("user_id", owner).order("started_at", { ascending: false }).limit(3),
          student.client.rpc("focus_progress"),
          student.client.from("focus_sessions").select("timer_state,task_id").eq("user_id", owner)
            .in("timer_state", ["running", "paused"]).order("created_at", { ascending: false }).limit(1),
        ]);
        if (sessions.error || focus.error || active.error) return error(locale, "Focus history isn't available right now.", "سجل التركيز غير متاح الآن.");
        const progress = focus.data && typeof focus.data === "object" ? focus.data as { today?: string; days?: { day: string; seconds: number }[] } : null;
        const minutes = progress?.today === snapshot.today && progress.days
          ? Math.floor((progress.days.find(day => day.day === snapshot.today)?.seconds ?? 0) / 60) : null;
        const timer = active.data[0]?.timer_state ?? null;
        const durations = sessions.data.filter(item => item.completed).map(item => Math.floor(item.duration_seconds / 60));
        const recentEn = durations.map(value => `${value} min`).join(", ");
        const recentAr = durations.map(value => arMinutes(value)).join("، ");
        const stateAr = timer === "paused" ? "متوقف مؤقتًا" : "يعمل";
        return okay(timer ? `Your Focus timer is ${timer}. Recent sessions: ${recentEn || "none"}.`
          : minutes === null ? `Today's focus total isn't available. Recent sessions: ${recentEn || "none"}.`
            : `You've studied ${minutes} minutes today. Recent sessions: ${recentEn || "none"}.`,
        timer ? `مؤقت التركيز ${stateAr}. آخر جلسات: ${recentAr || "لا توجد"}.`
          : minutes === null ? `إجمالي تركيز اليوم غير متاح. آخر جلسات: ${recentAr || "لا توجد"}.`
            : `درست اليوم ${arMinutes(minutes)}. آخر جلسات: ${recentAr || "لا توجد"}.`);
      }
      case "read_progress": {
        const newCity = await readCityV2(student.client);
        const [profile, achievements, city] = await Promise.all([
          student.client.from("progression_profiles").select("total_xp,coins,construction_points").eq("user_id", owner).maybeSingle(),
          student.client.from("user_achievements").select("id", { count: "exact", head: true }).eq("user_id", owner),
          newCity.kind === "legacy" ? student.client.from("user_city_buildings").select("level").eq("user_id", owner) : { data: [], error: null },
        ]);
        if (profile.error || !profile.data || achievements.error || city.error) return error(locale,
          "Your progress is unavailable right now.", "بيانات تقدّمك غير متاحة الآن.");
        if (newCity.kind !== "legacy") {
          const base = (l: Locale) => l === "ar" ? `نقاط XP: ${profile.data!.total_xp}، والعملات: ${profile.data!.coins}، والإنجازات: ${achievements.count ?? "؟"}.`
            : `You have ${profile.data!.total_xp} XP, ${profile.data!.coins} coins and ${achievements.count ?? "?"} achievements.`;
          const floors = (l: Locale) => newCity.kind === "v2" ? city3dCopy[l].assistant.floors(cityV2Summary(newCity.state)) : city3dCopy[l].assistant.unavailable;
          return okay(`${base("en")} ${floors("en")}`, `${base("ar")} ${floors("ar")}`);
        }
        const levels = city.data.reduce((sum, item) => sum + item.level, 0);
        return okay(`You have ${profile.data.total_xp} XP, ${profile.data.coins} coins, ${achievements.count ?? "?"} achievements and ${levels} City levels.`,
          `نقاط XP: ${profile.data.total_xp}، والعملات: ${profile.data.coins}، والإنجازات: ${achievements.count ?? "؟"}، ومستويات المدينة: ${levels}.`);
      }
      case "read_achievements": {
        const result = await getAchievements();
        return result.kind === "authenticated" ? okay(`You've unlocked ${result.unlocked.length} of ${result.catalog.length} achievements.`,
          `الإنجازات المكتملة: ${result.unlocked.length} من ${result.catalog.length}.`)
          : error(locale, "Achievements aren't available right now.", "الإنجازات غير متاحة الآن.");
      }
      case "read_challenges": {
        const result = await getChallenges();
        return result.kind === "authenticated" ? okay(`You have ${result.challenges.length} current challenges. Open Challenges for their live progress.`,
          `التحديات الحالية: ${result.challenges.length}. افتح صفحة التحديات لمتابعة التقدّم.`)
          : error(locale, "Challenges aren't available right now.", "التحديات غير متاحة الآن.");
      }
      case "read_city": {
        // Read only: the assistant has no tool that buys an upgrade, chooses a building or adds a floor.
        const newCity = await readCityV2(student.client);
        if (newCity.kind === "error") return error(locale, city3dCopy.en.assistant.unavailable, city3dCopy.ar.assistant.unavailable);
        if (newCity.kind === "v2") {
          const sum = cityV2Summary(newCity.state);
          return okay(city3dCopy.en.assistant.city(sum), city3dCopy.ar.assistant.city(sum));
        }
        const result = await getCityOverview();
        return result ? okay(`Your City has ${result.buildings.reduce((sum, item) => sum + item.level, 0)} building levels. You have ${result.balances.coins} coins and ${result.balances.constructionPoints} construction points.`,
          `مستويات مباني مدينتك: ${result.buildings.reduce((sum, item) => sum + item.level, 0)}، والعملات: ${result.balances.coins}، ونقاط البناء: ${result.balances.constructionPoints}.`)
          : error(locale, "City progress isn't available right now.", "تقدّم المدينة غير متاح الآن.");
      }
      case "create_task": {
        if (!a.day) return error(locale, "Which day should I put that task on?", "حدّد اليوم الذي تريد وضع المهمة فيه.");
        const title = a.title?.trim() ?? "", day = dayValue(a.day, snapshot, locale);
        if (isError(day)) return day;
        const priority = a.priority ?? "medium";
        const subject = a.subject ? subjectMatch(snapshot, a.subject, memory) : null;
        if (subject && !found(subject, locale)) return subject.kind === "missing"
          ? { ok: false, message: missingSubject(locale, a.subject!) } : missing(subject, locale, "subject");
        const time = a.time ? timeValue(a.time, locale) : null; if (time && isError(time)) return time;
        const dueAt = time ? toInstant(day, time, snapshot.zone) : null;
        if (time && !dueAt || !validTask({ title, notes: a.notes ?? "", priority, due_on: time ? null : day, due_at: dueAt }))
          return error(locale, "I need a valid task title and date.", "أحتاج إلى عنوان ويوم مناسبين للمهمة.");
        const id = requestUuid(requestId, index);
        const row = { id, user_id: owner, title, notes: a.notes ?? null, priority: priority as "low" | "medium" | "high",
          subject_id: subject?.kind === "found" ? subject.value.id : null, task_date: day, due_on: time ? null : day, due_at: dueAt };
        const inserted = await student.client.from("tasks").insert(row).select("id").single();
        if (inserted.error) {
          if (inserted.error.code !== "23505") return error(locale, "I couldn't add that task.", "تعذّرت إضافة هذه المهمة.");
          const existing = await student.client.from("tasks").select("title,task_date,subject_id,priority,notes,due_on,due_at")
            .eq("user_id", owner).eq("id", id).maybeSingle();
          if (existing.error || existing.data?.title !== title || existing.data.task_date !== day ||
            existing.data.subject_id !== row.subject_id || existing.data.priority !== row.priority ||
            existing.data.notes !== row.notes || existing.data.due_on !== row.due_on || existing.data.due_at !== row.due_at)
            return error(locale, "That request changed; I didn't add a duplicate.", "تغيّر الطلب، فلم أُضف نسخة أخرى.");
        }
        revalidatePath("/app", "layout");
        return { ok: true, message: companionTone.taskCreated(locale, title, day, time), ref: { kind: "task", id, title } as AgentRef,
          card: { kind: "task", title, detail: time ? `${day} ${time}` : day } };
      }
      case "update_task": case "complete_task": case "delete_task": {
        const match = taskMatch(snapshot, a.query, call.tool === "update_task" ? a.fromDay : a.fromDay ?? a.day, memory);
        if (!found(match, locale)) return missing(match, locale, "task");
        const task = match.value;
        if (call.tool === "delete_task") {
          const result = await mutate(form({ entity: "tasks", action: "delete", id: task.id }));
          return confirmMutation(result, locale) ?? okay(`Removed ${isolate(task.title)}.`, `حذفت «${isolate(task.title)}».`);
        }
        if (call.tool === "complete_task") {
          if (a.status && !["todo", "completed"].includes(a.status))
            return error(locale, "Should I mark it complete or put it back on your list?", "حدّد حالة المهمة: مكتملة أو غير مكتملة.");
          const completed = a.status !== "todo";
          if (completed && task.status === "completed" || !completed && task.status !== "completed")
            return okay(`That task is already ${completed ? "complete" : "open"}.`, `المهمة ${completed ? "مكتملة" : "غير مكتملة"} بالفعل.`, refFor("task", task));
          const result = await mutate(form({ entity: "tasks", action: "complete", id: task.id, completed: String(completed) }));
          const failure = confirmMutation(result, locale);
          if (failure) return failure;
          return { ...okay(completed ? `${isolate(task.title)}: ${studyMessages.en.task_completed}` : `${isolate(task.title)} is back on your list.`,
              completed ? `«${isolate(task.title)}»: ${studyMessages.ar.task_completed}` : `أعدت «${isolate(task.title)}» إلى المهام.`, refFor("task", task)),
            ...(completed ? { taskCompleted: true } : {}) };
        }
        const day = dayValue(a.day ?? task.day, snapshot, locale); if (isError(day)) return day;
        const time = a.time ? timeValue(a.time, locale) : task.dueAt ? localParts(task.dueAt, snapshot.zone).time : null;
        if (time && isError(time)) return time;
        const subject = a.subject ? subjectMatch(snapshot, a.subject, memory) : null;
        if (subject && !found(subject, locale)) return subject.kind === "missing"
          ? { ok: false, message: missingSubject(locale, a.subject!) } : missing(subject, locale, "subject");
        const result = await mutate(form({ entity: "tasks", action: "save", id: task.id, title: a.title ?? task.title,
          date: day, time: time ?? "", priority: a.priority ?? task.priority, notes: a.notes ?? task.notes ?? "",
          subject_id: subject?.kind === "found" ? subject.value.id : task.subjectId }));
        return confirmMutation(result, locale) ?? okay(`Done — I updated ${isolate(a.title ?? task.title)}.`, `حدّثت «${isolate(a.title ?? task.title)}»`, refFor("task", task));
      }
      case "create_subject": case "update_subject": case "delete_subject": {
        const match = call.tool === "create_subject" ? null : subjectMatch(snapshot, a.query, memory);
        if (match && !found(match, locale)) return missing(match, locale, "subject");
        const subject = match?.kind === "found" ? match.value : null;
        if (call.tool === "delete_subject") {
          const result = await mutate(form({ entity: "subjects", action: "delete", id: subject?.id }));
          return confirmMutation(result, locale) ?? okay(`${isolate(subject?.name ?? "")} is off your active subjects.`, `أزلت «${isolate(subject?.name ?? "")}» من المواد النشطة.`);
        }
        const title = a.title ?? subject?.name ?? "", color = a.color ?? subject?.color ?? "#ee9627";
        if (!validSubject(title, color)) return error(locale, "I need a valid subject name and color.", "أحتاج إلى اسم ولون مناسبين للمادة.");
        const result = await mutate(form({ entity: "subjects", action: "save", id: subject?.id, name: title, color }));
        return confirmMutation(result, locale) ?? okay(`Done — ${isolate(title)} is in your subjects.`, `أُضيفت «${isolate(title)}» إلى موادك.`, subject ? refFor("subject", subject) : undefined);
      }
      case "create_block": case "move_block": case "delete_block": {
        const match = call.tool === "create_block" ? null : blockMatch(snapshot, a.query, call.tool === "move_block" ? a.fromDay : a.fromDay ?? a.day, a.fromTime, memory);
        if (match && !found(match, locale)) return missing(match, locale, "block", snapshot.zone);
        const block = match?.kind === "found" ? match.value : null;
        if (call.tool === "delete_block") {
          const result = await mutate(form({ entity: "study_blocks", action: "delete", id: block?.id }));
          return confirmMutation(result, locale) ?? okay(`Removed ${isolate(block?.title ?? "")} from Planner.`, `أزلت «${isolate(block?.title ?? "")}» من المخطط.`);
        }
        if (!block && !a.day) return error(locale, "Which day should I add that session?", "حدّد اليوم الذي تريد إضافة الجلسة فيه.");
        const day = dayValue(a.day ?? (block ? dayInZone(block.starts_at, snapshot.zone) : undefined), snapshot, locale);
        if (isError(day)) return day;
        const time = timeValue(a.time ?? (block ? localParts(block.starts_at, snapshot.zone).time : undefined), locale);
        if (isError(time)) return time;
        const existingSubject = block?.subject_id ? snapshot.subjects.find(item => item.id === block.subject_id) : null;
        const subject = a.subject ? subjectMatch(snapshot, a.subject, memory) : existingSubject
          ? { kind: "found" as const, value: existingSubject } : null;
        if (!subject || !found(subject, locale)) return subject ? subject.kind === "missing"
          ? { ok: false, message: missingSubject(locale, a.subject!) } : missing(subject, locale, "subject") : error(locale,
          "Which subject is this study session for?", "حدّد مادة جلسة الدراسة.");
        const duration = a.duration ?? (block ? Math.round((Date.parse(block.ends_at) - Date.parse(block.starts_at)) / 60000) : 25);
        if (!Number.isInteger(duration) || duration < 5 || duration > 720 || !validText(a.title ?? block?.title ?? subject.value.name, 200))
          return error(locale, "I need a valid duration and title.", "أحتاج إلى مدة واسم مناسبين.");
        const title = a.title ?? block?.title ?? subject.value.name;
        const start = toInstant(day, time, snapshot.zone);
        if (!start) return error(locale, "That local time doesn't exist. Try another time.", "هذا الوقت غير موجود في منطقتك الزمنية. جرّب وقتًا آخر.");
        const end = new Date(Date.parse(start) + duration * 60000).toISOString();
        const lesson = await lessonConflict(student, owner, start, end);
        if (lesson === null) return error(locale, "I couldn't check your lessons, so nothing moved.", "تعذّر التحقق من دروسك، فلم أغيّر شيئًا.");
        if (lesson) return error(locale, "That overlaps a lesson. Want to try another time?", "يتعارض هذا الوقت مع درس. جرّب موعدًا آخر.");
        if (!block) {
          const id = requestUuid(requestId, index);
          const existing = await student.client.from("study_blocks").select("title,subject_id,starts_at,ends_at")
            .eq("user_id", owner).eq("id", id).maybeSingle();
          if (existing.error) return error(locale, "I couldn't check that session.", "تعذّر التحقق من هذه الجلسة.");
          if (existing.data) return existing.data.title === title && existing.data.subject_id === subject.value.id &&
            existing.data.starts_at === start && existing.data.ends_at === end
            ? okay(`That ${isolate(title)} session is already in Planner.`, `جلسة «${isolate(title)}» موجودة بالفعل في المخطط.`, { kind: "block", id, title })
            : error(locale, "That request changed; I didn't add a duplicate.", "تغيّر الطلب، فلم أُضف نسخة أخرى.");
          const all = await allOwnedBlocks(student, owner);
          if (!all) return error(locale, "I couldn't check Planner conflicts.", "تعذّر التحقق من تعارضات المخطط.");
          const candidate: Block = { id, user_id: owner, title, subject_id: subject.value.id, task_id: null,
            starts_at: start, ends_at: end, repeat_weekly: false, time_zone: snapshot.zone, notes: null,
            created_at: start, updated_at: start };
          if (overlaps(candidate, all)) return error(locale, "That overlaps another Planner block.", "يتعارض هذا الوقت مع جلسة أخرى في المخطط.");
          const inserted = await student.client.from("study_blocks").insert({ id, user_id: owner, title,
            subject_id: subject.value.id, starts_at: start, ends_at: end, repeat_weekly: false,
            time_zone: snapshot.zone }).select("id").single();
          if (inserted.error) return error(locale, "I couldn't add that study session.", "تعذّرت إضافة جلسة الدراسة.");
          revalidatePath("/app", "layout");
          return { ok: true, message: companionTone.blockPlaced(locale, title, day, time), ref: { kind: "block", id, title } as AgentRef,
            card: { kind: "block", title, detail: `${day} · ${time}` } };
        }
        const result = await mutate(form({ entity: "study_blocks", action: "save", id: block.id, title,
          subject_id: subject.value.id, date: day, time, duration, zone: snapshot.zone, repeat: block?.repeat_weekly ? "weekly" : "never" }));
        return confirmMutation(result, locale) ?? { ok: true, message: companionTone.blockPlaced(locale, title, day, time),
          ref: refFor("block", block!),
          card: { kind: "block", title, detail: `${localParts(block!.starts_at, snapshot.zone).time} → ${time} · ${day}` },
          undo: { kind: "block", id: block!.id,
            before: { title: block!.title, start: block!.starts_at, end: block!.ends_at },
            after: { title, start, end } } };
      }
      case "create_reminder": case "edit_reminder": case "cancel_reminder": {
        const match = call.tool === "create_reminder" ? null : reminderMatch(snapshot, a.query, memory);
        if (match && !found(match, locale)) return missing(match, locale, "reminder", snapshot.zone);
        const reminder = match?.kind === "found" ? match.value : null;
        if (call.tool === "cancel_reminder") {
          const result = await student.client.from("study_reminders").update({ status: "cancelled" })
            .eq("user_id", owner).eq("id", reminder!.id).eq("status", "scheduled").select("id").single();
          if (result.error) return error(locale, "I couldn't cancel that reminder.", "تعذّر إلغاء هذا التذكير.");
          return okay(`Okay, I cancelled ${isolate(reminder!.title)}.`, `ألغيت تذكير «${isolate(reminder!.title)}».`);
        }
        if (!reminder && !a.day) return error(locale, "Which day should I remind you?", "حدّد يوم التذكير.");
        const day = dayValue(a.day ?? (reminder ? dayInZone(reminder.remindAt, snapshot.zone) : undefined), snapshot, locale);
        if (isError(day)) return day;
        const time = timeValue(a.time ?? (reminder ? localParts(reminder.remindAt, snapshot.zone).time : undefined), locale);
        if (isError(time)) return time;
        const title = a.title ?? reminder?.title ?? "";
        const proposal = reminderFromLocal(title, day, time, snapshot.zone, Date.now(), requestUuid(requestId, index));
        if (!proposal) return error(locale, "That reminder needs a future date and time.", "يحتاج التذكير إلى يوم ووقت قادمين.");
        if (reminder) {
          const result = await student.client.from("study_reminders").update({ title: proposal.title, remind_at: proposal.remindAt })
            .eq("user_id", owner).eq("id", reminder.id).eq("status", "scheduled").select("id").single();
          if (result.error) return error(locale, "I couldn't update that reminder.", "تعذّر تعديل هذا التذكير.");
          return okay(`Done — I'll remind you about ${isolate(title)} at ${time} on ${day}.`, `حسنًا، سأذكّرك بـ«${isolate(title)}» الساعة ${time} يوم ${day}.`, refFor("reminder", reminder));
        }
        const result = await createStudyReminder(proposal);
        if (!result.ok) return error(locale, "I couldn't save that reminder.", "تعذّر حفظ هذا التذكير.");
        return { ok: true, message: companionTone.reminderSet(locale, title, day, time),
          ref: { kind: "reminder", id: result.value.id, title }, card: { kind: "reminder", title, detail: `${day} · ${time}` } };
      }
      case "set_goal": {
        const goal = Number(a.value);
        if (!Number.isInteger(goal) || goal < 5 || goal > 720) return error(locale, "Choose a goal between 5 and 720 minutes.", "اختر هدفًا بين 5 و720 دقيقة.");
        const result = await student.client.from("profiles").update({ daily_goal_minutes: goal }).eq("id", owner).select("id").single();
        if (result.error) return error(locale, "I couldn't change your goal.", "تعذّر تغيير هدفك.");
        revalidatePath("/app", "layout");
        return { ok: true, message: companionTone.goalSet(locale, goal),
          undo: { kind: "goal", before: snapshot.goal, after: goal } };
      }
      case "set_locale": case "set_theme": case "set_accent": case "set_display_name": {
        const key = call.tool === "set_locale" ? "locale" : call.tool === "set_theme" ? "theme" : call.tool === "set_accent" ? "accent" : "name";
        const value = a.value ?? "";
        if (key === "name" && !validText(value, 80)) return error(locale, "I need a valid profile name.", "أحتاج إلى اسم مناسب للملف الشخصي.");
        const result = await mutate(form({ entity: "settings", action: "save", [key]: value,
          ...(key === "name" ? { locale: snapshot.locale } : {}) }));
        return confirmMutation(result, locale) ?? okay(`Done — I changed your ${key}.`, `غيّرت ${key === "name" ? "اسمك" : "الإعداد"}`);
      }
      case "set_companion_name": {
        if (!validCompanionName(a.value)) return error(locale, "What name would you like to use?", "اكتب الاسم الذي تفضّله لي.");
        const result = await saveCompanionName(a.value!);
        return result.ok ? okay(`You can call me ${isolate(result.value.name)} now ✨`, `اسمي من الآن ${isolate(result.value.name)}.`)
          : error(locale, "I couldn't save that name.", "تعذّر حفظ هذا الاسم.");
      }
      case "set_companion_enabled": case "set_auto_greeting": {
        if (a.value !== "true" && a.value !== "false") return error(locale, "Should I turn it on or off?", "حدّد التشغيل أو الإيقاف.");
        const enabled = a.value === "true";
        const result = await saveCompanionPreferences(call.tool === "set_companion_enabled" ? enabled : snapshot.companionEnabled,
          call.tool === "set_auto_greeting" ? enabled : snapshot.autoGreetingEnabled);
        return result.ok ? okay(`Okay, that companion setting is ${enabled ? "on" : "off"}.`,
          `${enabled ? "تم تفعيل" : "تم إيقاف"} هذا الإعداد.`)
          : error(locale, "I couldn't save that setting.", "تعذّر حفظ هذا الإعداد.");
      }
      case "plan_day": return error(locale, "Let's review that day first, then choose a study slot together.", "لنراجع ذلك اليوم أولًا، ثم نختار وقتًا للدراسة معًا.");
    }
  } catch {
    return error(locale, "I couldn't finish that change, so please check the page before trying again.", "تعذّر إكمال التغيير. راجع الصفحة قبل المحاولة مرة أخرى.");
  }
}
