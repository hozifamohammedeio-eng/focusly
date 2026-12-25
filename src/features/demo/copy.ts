import type { Lang } from "./samples.ts";

/** Words only the public trial says. Arabic copy is Modern Standard Arabic. */
type Copy = {
  notice: string; restart: string; signup: string; region: string; other: string; guest: string; loading: string;
  speed: string; sped: string;
  prepared: string; planTitle: string; planHint: string; accept: string; dismiss: string; planAdded: string; planNone: string;
  chatHint: string; reminderTitle: string;
  asks: { remind: string; next: string; exam: string };
  remindReply: string; nextReply: (task: string) => string; nextNone: string; examReply: string; tomorrow: string;
};
export const demoCopy: Record<Lang, Copy> = {
  ar: {
    notice: "نسخة تجريبية ببيانات توضيحية. لا يُحفظ ما تفعله هنا.", restart: "إعادة التجربة", signup: "إنشاء حساب", region: "النسخة التجريبية", other: "English", guest: "ضيفنا", loading: "جارٍ تجهيز التجربة…",
    speed: "تسريع الجلسة للعرض", sped: "الوقت مُسرّع للعرض فقط",
    prepared: "مثال جاهز. في الحساب الفعلي يُعدّه الذكاء الاصطناعي.", planTitle: "خطة مقترحة للأيام القادمة", planHint: "لا تُضاف هذه الجلسات إلى مخططك إلا إذا قبلتها.",
    accept: "إضافة إلى مخططي", dismiss: "تجاهل الخطة", planAdded: "أُضيفت الخطة إلى مخططك.", planNone: "أُضيفت هذه الخطة إلى مخططك. لتجربتها من جديد، اضغط «إعادة التجربة».",
    chatHint: "اختر أحد الطلبات الجاهزة", reminderTitle: "مراجعة الكيمياء",
    asks: { remind: "ذكّرني بمراجعة الكيمياء غدًا الساعة 6 مساءً", next: "ماذا أدرس الآن؟", exam: "كيف أستعد لاختبار قريب؟" },
    remindReply: "أضفت المهمة إلى مهام الغد.", nextReply: task => `ابدأ بمهمة «\u2068${task}\u2069»، فهي الأقرب والأهم بين مهامك المتبقية.`, nextNone: "أنهيت كل مهامك. يمكنك أن تستريح، أو أن تضيف مهمة جديدة.",
    examReply: "قسّم المادة على جلسات قصيرة، وابدأ بأصعب موضوع. اختبر نفسك بعد كل جلسة دون النظر إلى الكتاب، واترك اليوم الأخير للمراجعة السريعة فقط.", tomorrow: "غدًا، 6:00 م",
  },
  en: {
    notice: "Trial version with sample data. Nothing you do here is saved.", restart: "Restart trial", signup: "Create account", region: "Trial version", other: "العربية", guest: "Guest", loading: "Preparing the trial…",
    speed: "Speed up for the demo", sped: "Time is sped up for the demo only",
    prepared: "Prepared example. In a real account, AI creates this.", planTitle: "A suggested plan for the next days", planHint: "These sessions join your planner only if you accept them.",
    accept: "Add to my planner", dismiss: "Dismiss the plan", planAdded: "The plan is in your planner.", planNone: "This plan is already in your planner. To try it again, press “Restart trial”.",
    chatHint: "Choose one of the sample requests", reminderTitle: "Review chemistry",
    asks: { remind: "Remind me to review chemistry tomorrow at 6 PM", next: "What should I study now?", exam: "How do I prepare for a coming exam?" },
    remindReply: "I added it to tomorrow's tasks.", nextReply: task => `Start with “\u2068${task}\u2069”. It is the closest and most important of the tasks you have left.`, nextNone: "All your tasks are done. Take a rest, or add a new one.",
    examReply: "Split the material into short sessions and start with the hardest topic. Test yourself after each session without looking at the book, and keep the last day for a quick review only.", tomorrow: "Tomorrow, 6:00 PM",
  },
};
