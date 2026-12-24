export type Assessment = "understood" | "practice" | "revisit" | null;
export type Reflection = { sessionId: string; note: string; assessment: Assessment; taskId: string | null; subjectId: string | null; title: string | null; endedAt: string | null; taskCompleted?: boolean };
export const reflectionCopy = {
  ar: { title: "أين توقفت", optional: "اختياري وليس شرطًا للمكافأة. انتهاء الجلسة لا يعني إكمال المهمة.", note: "ملاحظة للجلسة التالية", assessment: "تقييمك لفهمك", none: "بدون تقييم", understood: "فهمته", practice: "أحتاج إلى تدريب", revisit: "أحتاج إلى مراجعته", save: "حفظ", saving: "جارٍ الحفظ…", saved: "محفوظ", failed: "تعذّر الحفظ. مدخلاتك موجودة، حاول مرة أخرى.", offline: "بانتظار الاتصال. ارجع واضغط حفظ.", unavailable: "الملاحظات غير متاحة حاليًا.", remove: "حذف الملاحظة والتقييم", review: "مواد تحتاج إلى مراجعة", reviewHint: "هذه تقييماتك، وليست قياسًا للإتقان من الوقت أو نقاط XP.", start: "ابدأ جلسة", empty: "لا توجد تقييمات تحتاج إلى مراجعة.", latest: "توقفت هنا في المرة الأخيرة", untitled: "جلسة دراسة" },
  en: { title: "Where did I stop?", optional: "Optional and never required for rewards. Finishing a session does not complete its task.", note: "Note for next time", assessment: "Your assessment of your understanding", none: "No assessment", understood: "Understood", practice: "Needs practice", revisit: "Revisit", save: "Save", saving: "Saving…", saved: "Saved", failed: "Couldn't save. Your inputs remain here; please retry.", offline: "Waiting for connection. Reconnect and press Save.", unavailable: "Study notes are unavailable right now.", remove: "Delete note and assessment", review: "Things to review", reviewHint: "These are your assessments, not mastery inferred from time or XP.", start: "Start a session", empty: "No assessments need review.", latest: "Last time you stopped here", untitled: "Study session" },
} as const;

/** The last note written for this task, or for this subject when no task is chosen. */
export function resumeRow(rows: Reflection[] | null, taskId: string | null, subjectId: string | null): Reflection | undefined {
  return rows?.filter(item => item.note && (taskId ? item.taskId === taskId : subjectId ? item.subjectId === subjectId && item.taskId === null : false))
    .sort((a, b) => (b.endedAt ?? "").localeCompare(a.endedAt ?? ""))[0];
}

/** Latest assessment for the canonical task/subject supersedes older assessments. */
export function reviewItems(rows: Reflection[]): Reflection[] {
  const seen = new Set<string>();
  return [...rows].sort((a, b) => (b.endedAt ?? "").localeCompare(a.endedAt ?? "")).filter(row => {
    const key = row.taskId ? `task:${row.taskId}` : `session:${row.sessionId}`;
    if (seen.has(key)) return false;
    if (row.assessment === null) return false;
    seen.add(key);
    return row.assessment === "practice" || row.assessment === "revisit";
  });
}
