export type Assessment = "understood" | "practice" | "revisit" | null;
export type Reflection = { sessionId: string; note: string; assessment: Assessment; taskId: string | null; subjectId: string | null; title: string | null; endedAt: string | null; taskCompleted?: boolean };
export const reflectionCopy = {
  ar: { title: "أنا وقفت فين؟", optional: "اختياري، ومش شرط للمكافأة. انتهاء الجلسة مش معناه إكمال المهمة.", note: "ملاحظة للجلسة الجاية", assessment: "تقييمك لفهمك", none: "بدون تقييم", understood: "فهمته", practice: "محتاج تدريب", revisit: "محتاج أرجعله", save: "حفظ", saving: "جارٍ الحفظ…", saved: "محفوظ", failed: "تعذّر الحفظ. مدخلاتك موجودة، جرّب تاني.", offline: "بانتظار الاتصال. ارجع واضغط حفظ.", unavailable: "الملاحظات غير متاحة حاليًا.", remove: "حذف الملاحظة والتقييم", review: "حاجات محتاجة مراجعة", reviewHint: "دي تقييماتك، مش قياس للإتقان من الوقت أو XP.", start: "ابدأ جلسة", empty: "مفيش تقييمات محتاجة مراجعة.", latest: "آخر مرة وقفت هنا", untitled: "جلسة مذاكرة" },
  en: { title: "Where did I stop?", optional: "Optional and never required for rewards. Finishing a session does not complete its task.", note: "Note for next time", assessment: "Your assessment of your understanding", none: "No assessment", understood: "Understood", practice: "Needs practice", revisit: "Revisit", save: "Save", saving: "Saving…", saved: "Saved", failed: "Couldn't save. Your inputs remain here; please retry.", offline: "Waiting for connection. Reconnect and press Save.", unavailable: "Study notes are unavailable right now.", remove: "Delete note and assessment", review: "Things to review", reviewHint: "These are your assessments, not mastery inferred from time or XP.", start: "Start a session", empty: "No assessments need review.", latest: "Last time you stopped here", untitled: "Study session" },
} as const;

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
