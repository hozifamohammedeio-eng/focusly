import { minuteCount } from "@/features/i18n/plural";
import { isolate } from "@/lib/format/bidi";
import type { Locale } from "./model";

/** One place for conversational system copy; never pass provider or database errors through. */
export const companionTone = {
  clarify: (locale: Locale) => locale === "ar" ? "اختر العنصر المقصود" : "Which one did you mean?",
  unsupported: (locale: Locale) => locale === "ar"
    ? "لا يمكنني تعديل هذا من هنا بعد، لكن يمكنني مساعدتك في الوصول إليه."
    : "I can't change that from here yet, but I can help you find it.",
  understand: (locale: Locale) => locale === "ar"
    ? "لم أفهم طلبك تمامًا. اكتبه بطريقة أبسط." : "I didn't quite catch that. Can you say it another way?",
  busy: (locale: Locale) => locale === "ar"
    ? "الخدمة مشغولة الآن. حاول مرة أخرى بعد قليل." : "The AI service is busy right now. Try again shortly.",
  tooLong: (locale: Locale, max: number) => locale === "ar"
    ? `الرسالة طويلة. اكتبها في ${max} حرف أو أقل وحاول مرة أخرى.`
    : `That message is too long. Please keep it under ${max} characters and try again.`,
  working: (locale: Locale) => locale === "ar" ? "لحظة واحدة…" : "One moment…",
  undoDone: (locale: Locale) => locale === "ar" ? "تم التراجع، وعاد كل شيء كما كان." : "Done — it's back the way it was.",
  undoUnavailable: (locale: Locale) => locale === "ar"
    ? "لا يمكنني التراجع عن هذا التغيير بأمان من هنا. راجعه من الصفحة أولًا."
    : "I can't safely undo that here. Please check it on the page first.",
  confirm: (locale: Locale, count: number) => locale === "ar"
    ? count > 1 ? "هناك تغييران مقترحان. أكّدهما للتطبيق." : "يمكنني إجراء هذا التغيير. أكّده للمتابعة."
    : count > 1 ? `I found ${count} changes. Apply them?` : "I can make that change. Go ahead?",
  taskCreated: (locale: Locale, title: string, day: string, time?: string | null) => locale === "ar"
    ? `أضفت «${isolate(title)}» ليوم ${day}${time ? ` الساعة ${time} (موعد تسليم للمهمة، وليس جلسة في المخطط)` : ""}`
    : `Done — ${isolate(title)} is on your list for ${day}${time ? ` at ${time} (a due time on the task, not a Planner session)` : ""}`,
  blockPlaced: (locale: Locale, title: string, day: string, time: string) => locale === "ar"
    ? `أصبح موعد «${isolate(title)}» الساعة ${time} يوم ${day}.` : `Done — ${isolate(title)} is at ${time} on ${day}.`,
  reminderSet: (locale: Locale, title: string, day: string, time: string) => locale === "ar"
    ? `حسنًا، سأذكّرك بـ«${isolate(title)}» الساعة ${time} يوم ${day}.` : `Got it — I'll remind you about ${isolate(title)} at ${time} on ${day}.`,
  goalSet: (locale: Locale, minutes: number) => locale === "ar"
    ? `أصبح هدفك اليومي ${minuteCount(minutes, "ar")}` : `Your daily goal is now ${minutes} minutes`,
  notFound: (locale: Locale) => locale === "ar"
    ? "لم أجد عنصرًا مطابقًا. اكتب اسمه أو يومه."
    : "I couldn't find a match. What's its name or day?",
  overlap: (locale: Locale) => locale === "ar"
    ? "هذا الموعد محجوز في المخطط. جرّب وقتًا آخر." : "That time is taken in Planner. Want to try another?",
} as const;

export function safeConversationReply(locale: Locale, reply: string, requestedWrite: boolean): string {
  const text = reply.trim();
  if (requestedWrite) return companionTone.unsupported(locale);
  if (!text || text.length > 300 || /\b(?:SQL|RPC|JSON|database|server error|user_id|https?:\/\/)\b/iu.test(text) ||
    /\b(?:added|deleted|saved|updated|moved|completed)\b|(?:حذفت|مسحت|ضفت|نقلت|حفظت|تم التعديل|تم(?:ت)? (?:الإضافة|الحفظ|الحذف|النقل)|عد[ّ]?لت|حد[ّ]?ثت|أُضيفت?|حُفظت?|حُذفت?|نُقلت?)/iu.test(text))
    return companionTone.understand(locale);
  return text;
}
