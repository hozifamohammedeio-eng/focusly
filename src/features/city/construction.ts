import type { BuildingKey } from "./domain";

export const CONSTRUCTION_KEYS: BuildingKey[] = ["focus_tower", "knowledge_center", "library_district", "science_lab", "language_academy", "planner_hall"];
export const PART_COUNT = 12;
export const PART_STORAGE_KEY = "focusly-city-part";
export const constructionCopy = {
  en: {
    title: "Your city, one session at a time", hint: "Drag to orbit · scroll or pinch to zoom. Use the building list to select with a keyboard.",
    parts: "Construction parts", next: "Next part", empty: "Empty lot", complete: "Complete", target: "Build here next", chosen: "Next session target", saving: "Saving…",
    failed: "Your choice was not saved. Try again.", loading: "Preparing your city…", unavailable: "3D view unavailable. You can still select buildings and see your saved progress below.", retry: "Retry", zoomIn: "Zoom in", zoomOut: "Zoom out", rotate: "Rotate", reset: "Reset view", day: "Day", night: "Night",
    allComplete: "Your city is complete. You can keep studying as usual.", choose: "Choose a building in City before your next construction session.",
    rule: "One part per eligible completed Focus session. Stopping a countdown early does not build a part. XP, coins and existing City levels keep their current rules.",
    legacy: "Existing City levels were preserved as four parts per level. New parts are earned only through Focus.",
    activity: "Recent construction", noActivity: "Your next eligible session can lay the first part.", built: "Built", focus: "Construction target", active: "This session’s target", visit: "Choose in City", awarded: "A new part was saved", frozen: "The building is fixed when a session starts. Changes apply to your next session.",
    labels: ["Foundations", "First-floor columns", "Front wall", "Rear wall", "Side facades", "Second-floor slab", "Second-floor columns", "Second-floor walls", "Windows", "Roof", "Rooftop detail", "Lighting and garden"],
  },
  ar: {
    title: "تتوسّع مدينتك جلسة بعد جلسة", hint: "اسحب لتدوير المدينة · قرّب بالعجلة أو بإصبعين. استخدم قائمة المباني للاختيار بلوحة المفاتيح.",
    parts: "أجزاء البناء", next: "الجزء التالي", empty: "أرض خالية", complete: "مكتمل", target: "ابنِ هنا في الجلسة التالية", chosen: "هدف الجلسة التالية", saving: "جارٍ الحفظ…",
    failed: "لم يُحفظ اختيارك. حاول مرة أخرى.", loading: "جارٍ تجهيز مدينتك…", unavailable: "العرض ثلاثي الأبعاد غير متاح. يمكنك اختيار المباني ورؤية تقدّمك المحفوظ أدناه.", retry: "حاول مرة أخرى", zoomIn: "تقريب", zoomOut: "إبعاد", rotate: "تدوير", reset: "استعادة زاوية العرض", day: "نهار", night: "ليل",
    allComplete: "اكتملت مدينتك. يمكنك مواصلة دراستك كالمعتاد.", choose: "اختر مبنى من المدينة قبل جلسة البناء التالية.",
    rule: "جزء واحد لكل جلسة تركيز مؤهلة مكتملة. إيقاف العدّ التنازلي مبكرًا لا يضيف جزءًا. وتبقى قواعد XP والعملات ومستويات المدينة الحالية كما هي.",
    legacy: "احتفظنا بمستويات مدينتك السابقة: أربعة أجزاء لكل مستوى. تُضاف الأجزاء الجديدة من التركيز فقط.",
    activity: "آخر الأجزاء المبنية", noActivity: "يمكن لجلستك المؤهلة التالية أن تبني أول جزء.", built: "تم البناء", focus: "هدف البناء", active: "هدف الجلسة الحالية", visit: "اختر من المدينة", awarded: "حُفظ جزء جديد", frozen: "يُثبَّت المبنى عند بداية الجلسة. ويسري تغيير اختيارك على الجلسة التالية.",
    labels: ["الأساسات", "أعمدة الطابق الأول", "الحائط الأمامي", "الحائط الخلفي", "الواجهات الجانبية", "بلاطة الطابق الثاني", "أعمدة الطابق الثاني", "جدران الطابق الثاني", "النوافذ", "السقف", "تفاصيل السطح", "الإضاءة والحديقة"],
  },
} as const;

export type ConstructionAward = { sessionId: string; key: BuildingKey; part: number; at: string };
export type ConstructionState = {
  parts: Record<BuildingKey, number>;
  target: BuildingKey | null;
  pending: string | null;
  active: { sessionId: string; key: BuildingKey | null } | null;
  activity: ConstructionAward[];
  recent?: { sessionId: string; key: BuildingKey | null } | null;
};
export function isBuildingKey(value: unknown): value is BuildingKey {
  return typeof value === "string" && CONSTRUCTION_KEYS.includes(value as BuildingKey);
}
export function constructionAward(value: unknown): ConstructionAward | null {
  if (!value || typeof value !== "object") return null;
  const a = value as Partial<ConstructionAward>;
  return typeof a.sessionId === "string" && isBuildingKey(a.key) && Number.isInteger(a.part) && a.part! > 0 && a.part! <= PART_COUNT && typeof a.at === "string" && Number.isFinite(Date.parse(a.at))
    ? a as ConstructionAward : null;
}
export function constructionState(value: unknown): ConstructionState | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Partial<ConstructionState>;
  if (!v.parts || CONSTRUCTION_KEYS.some(key => !Number.isInteger(v.parts?.[key]) || v.parts![key] < 0 || v.parts![key] > PART_COUNT)) return null;
  if (v.target !== null && !isBuildingKey(v.target)) return null;
  if (v.pending !== null && typeof v.pending !== "string") return null;
  if (v.active !== null && (!v.active || typeof v.active !== "object" || typeof v.active.sessionId !== "string" || (v.active.key !== null && !isBuildingKey(v.active.key)))) return null;
  if (v.recent !== undefined && v.recent !== null && (typeof v.recent.sessionId !== "string" || (v.recent.key !== null && !isBuildingKey(v.recent.key)))) return null;
  if (!Array.isArray(v.activity) || v.activity.some(a => !constructionAward(a))) return null;
  return v as ConstructionState;
}
// Browser storage is only a celebration hint. An exact server-owned receipt,
// current part count and recent timestamp must corroborate it.
export function confirmedPart(raw: string | null, state: ConstructionState, now: number): ConstructionAward | null {
  try {
    const hint = constructionAward(JSON.parse(raw ?? "null"));
    if (!hint || now - Date.parse(hint.at) < 0 || now - Date.parse(hint.at) > 300_000) return null;
    return state.activity.find(a => a.sessionId === hint.sessionId && a.key === hint.key && a.part === hint.part && a.at === hint.at && state.parts[a.key] === a.part) ?? null;
  } catch { return null; }
}
