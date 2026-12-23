import { arabicCount } from "@/features/i18n/plural";
import type { GeneratedPlan, PlannerInput, Preference } from "./model";

const WINDOWS: Record<Exclude<Preference, "flexible">, [number, number]> = { morning: [5, 12], afternoon: [12, 17], evening: [17, 24] };
const NAMES = {
  ar: { morning: "الصباح", afternoon: "بعد الظهر", evening: "المساء" },
  en: { morning: "the morning", afternoon: "the afternoon", evening: "the evening" },
} as const;
/** "5 دقائق" / "45 دقيقة": the shared Arabic number agreement. */
const arMinutes = (n: number) => arabicCount(n, { one: "دقيقة واحدة", two: "دقيقتين", few: "دقائق", many: "دقيقة" });
const arSessions = (n: number, two = "جلستين") => arabicCount(n, { one: "جلسة واحدة", two, few: "جلسات", many: "جلسة" });
const clip = (value: string, max: number) => value.length > max ? `${value.slice(0, max - 1)}…` : value;

/**
 * The summary and the "why" list are composed here, from facts the validator has already enforced (length, time, daily cap,
 * conflicts, days off) and from counts taken straight from the plan. Nothing in them comes from the model, so none of it can
 * claim something the plan does not satisfy.
 */
export function explainPlan(plan: GeneratedPlan, input: PlannerInput): { summary: string; reasoning: string[] } {
  const ar = input.locale === "ar";
  const count = plan.sessions.length;
  const total = plan.sessions.reduce((sum, session) => sum + (Number(session.end.slice(0, 2)) * 60 + Number(session.end.slice(3))) -
    (Number(session.start.slice(0, 2)) * 60 + Number(session.start.slice(3))), 0);
  const lines: string[] = [];
  const gap = plan.shortfall;
  if (gap?.minutes) {
    const titles = clip(gap.items.slice(0, 3).map(row => row.title).join(ar ? "، " : ", "), 120);
    lines.push(ar ? `الوقت المتاح في باقي الأسبوع غير كافٍ: ينقص ${arMinutes(gap.minutes)} من العمل (${titles}).`
      : `The rest of this week doesn't have room for everything: ${gap.minutes} minutes of work are left out (${titles}).`);
  }
  lines.push(ar ? `كل جلسة ${arMinutes(input.sessionMinutes)} أو أقل.` : `Every session is ${input.sessionMinutes} minutes or shorter.`);
  lines.push(ar ? "لا توجد جلسة قبل الوقت الحالي." : "No session starts before the current time.");
  lines.push(ar
    ? `لا يتجاوز أي يوم ${arMinutes(input.dailyMinutes)}، ولا يوجد تعارض مع مواعيدك الثابتة أو جلسات المخطط الموجودة${input.daysOff.length ? "، وتبقى أيام الراحة خالية" : ""}.`
    : `No day has more than ${input.dailyMinutes} minutes, and nothing overlaps your fixed commitments or existing Planner sessions${input.daysOff.length ? "; your days off are kept free" : ""}.`);
  if (input.preferred !== "flexible" && count) {
    const [from, to] = WINDOWS[input.preferred];
    const inside = plan.sessions.filter(session => Number(session.start.slice(0, 2)) >= from && Number(session.start.slice(0, 2)) < to).length;
    const name = NAMES[ar ? "ar" : "en"][input.preferred];
    lines.push(ar ? `${inside} من ${arSessions(count)} في فترة ${name}، كما فضّلت.` : `${inside} of ${count} sessions are in ${name}, your preferred time.`);
  }
  return { summary: ar ? `${arSessions(count, "جلستان")} (إجمالي ${arMinutes(total)}) هذا الأسبوع.` : `${count} study sessions, ${total} minutes in total.`,
    reasoning: lines.map(line => clip(line, 300)) };
}
