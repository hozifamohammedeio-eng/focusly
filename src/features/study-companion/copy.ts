import { isolate } from "@/lib/format/bidi";
import type { ToolKey } from "./tools/registry";
import type { Locale } from "./model";
import { arabicCount } from "@/features/i18n/plural";

const arTasks = (count: number) => arabicCount(count, { one: "مهمة", two: "مهمتان", few: "مهام", many: "مهمة" });

/** What each proposed change does, so a confirmation never hides whether it adds, edits or deletes. */
export const changeLabels: Partial<Record<ToolKey, readonly [string, string]>> = {
  create_task: ["Add task", "إضافة مهمة"], update_task: ["Edit task", "تعديل مهمة"], complete_task: ["Task status", "حالة مهمة"],
  delete_task: ["Delete task", "حذف مهمة"], create_subject: ["Add subject", "إضافة مادة"], update_subject: ["Edit subject", "تعديل مادة"],
  delete_subject: ["Remove subject", "حذف مادة"], create_block: ["Add study session", "إضافة جلسة دراسة"],
  move_block: ["Move session", "نقل جلسة"], delete_block: ["Delete session", "حذف جلسة"],
  create_reminder: ["Add reminder", "إضافة تذكير"], edit_reminder: ["Edit reminder", "تعديل تذكير"], cancel_reminder: ["Cancel reminder", "إلغاء تذكير"],
};

export const companionCopy: Record<Locale, {
  setup: string; nameLabel: string; namePlaceholder: string; saveName: string; named: (name: string) => string;
  open: string; close: string; send: string; placeholder: string; studyNow: string; planDay: string; remind: string;
  greetingTasks: (count: number) => string; greetingOverdue: (count: number) => string;
  greetingUpcoming: (title: string) => string; greetingGoal: string; greetingDone: string; greetingEmpty: string;
  suggested: (title: string, why: string) => string; overdueReason: string; todayReason: string; priorityReason: string;
  startFocus: string; openTask: string; openPlanner: string; noTasks: string; planReady: string; planNone: string;
  available: string; minutes: string; applyPlan: string; planSaved: string; planConflict: string;
  reminderPrompt: string; reminderConfirm: (title: string, when: string) => string; saveReminder: string; reminderSaved: string;
  reminderDue: (title: string) => string; notificationsAsk: string; notificationsEnable: string; notificationsLater: string;
  tryAgain: string; busy: string; invalidName: string; disabled: string; showWhenOpen: string; enabled: string;
  save: string; saved: string; confirm: string; cancel: string; loading: string;
  /** Accessible name of the companion avatar when it stands alone (decorative uses are aria-hidden). */
  avatarLabel: Record<"happy" | "focus" | "celebrate" | "sleepy" | "thinking", string>;
  /** The line under the face in the open panel. */
  mood: Record<"happy" | "focus" | "celebrate" | "sleepy" | "thinking", string>;
  proposed: string;
}> = {
  en: {
    setup: "Hey 👋 I'm here to help you organize your studying. First... what would you like to call me?",
    nameLabel: "Your companion's name", namePlaceholder: "A name you like", saveName: "Save name",
    named: name => `Great, I'm ${isolate(name)} now ✨ Ready to begin?`,
    open: "Open study companion", close: "Minimize companion", send: "Send", placeholder: "Ask about your studying…",
    studyNow: "What should I study now?", planDay: "Plan my day", remind: "Remind me",
    greetingTasks: count => `You have ${count} task${count === 1 ? "" : "s"} today. Want help choosing where to start?`,
    greetingOverdue: count => `You have ${count} overdue task${count === 1 ? "" : "s"}. Let's start with one small step.`,
    greetingUpcoming: title => `${isolate(title)} is coming up soon. Want to get ready?`,
    greetingGoal: "A small focus session could help you get started today.",
    greetingDone: "You reached your study goal today 👏 Want to prepare for tomorrow?",
    greetingEmpty: "Ready to plan a calm study session?",
    suggested: (title, why) => `A good next step is ${isolate(title)}, ${why} Start with 25 minutes?`,
    overdueReason: "because it's overdue.", todayReason: "because it's on today's list.", priorityReason: "because it's high priority.",
    startFocus: "Start focus", openTask: "Open task", openPlanner: "Open Planner",
    noTasks: "There aren't any tasks to recommend right now. Add one in Tasks or plan your week.",
    planReady: "Here's a short plan for today. Review it before applying; your existing Planner items stay in place.",
    planNone: "I couldn't find a free slot for today's unfinished tasks. Try a smaller time window or open Planner.",
    available: "Minutes available today", minutes: "min", applyPlan: "Apply plan", planSaved: "Your study sessions are in Planner.", planConflict: "That time now conflicts with your Planner. Refresh and try again.",
    reminderPrompt: "What should I remind you about, and when? For example: Remind me to review chemistry tomorrow at 6 PM.",
    reminderConfirm: (title, when) => `I'll remind you to ${isolate(title)} on ${when}. Save this reminder?`,
    saveReminder: "Save reminder", reminderSaved: "Reminder saved.", reminderDue: title => `Study reminder: ${isolate(title)}`,
    notificationsAsk: "Would you like a browser notification while Focusly is open? In-app reminders work either way.",
    notificationsEnable: "Enable notifications", notificationsLater: "Not now", tryAgain: "I couldn't help with that right now. Please try again.",
    busy: "The AI service is busy. Try again shortly.", invalidName: "Choose a name up to 40 characters.",
    disabled: "Study companion is off. You can turn it back on in Settings.", showWhenOpen: "Show study companion when I open Focusly",
    enabled: "Enable study companion", save: "Save", saved: "Saved", confirm: "Confirm", cancel: "Cancel", loading: "Thinking…",
    avatarLabel: { happy: "Study companion, happy", focus: "Study companion, focused", celebrate: "Study companion, celebrating", sleepy: "Study companion, sleepy", thinking: "Study companion, thinking" },
    mood: { happy: "Here for your study day", focus: "Focusing with you", celebrate: "Well done!", sleepy: "Taking a rest", thinking: "Thinking…" },
    proposed: "Proposed change",
  },
  ar: {
    setup: "أهلًا بك. أنا هنا لأساعدك في تنظيم دراستك. اختر لي اسمًا أولًا.",
    nameLabel: "اسم رفيق الدراسة", namePlaceholder: "الاسم الذي تفضّله", saveName: "حفظ الاسم",
    named: name => `حسنًا، اسمي من الآن ${isolate(name)}. لنبدأ.`,
    open: "فتح رفيق الدراسة", close: "تصغير رفيق الدراسة", send: "إرسال", placeholder: "اسألني عن دراستك…",
    studyNow: "اقترح ما أبدأ به", planDay: "خطّط ليومي", remind: "أضف تذكيرًا",
    greetingTasks: count => `لديك ${arTasks(count)} اليوم. يمكنني اقتراح ما تبدأ به.`,
    greetingOverdue: count => `لديك ${arabicCount(count, { one: "مهمة متأخرة", two: "مهمتان متأخرتان", few: "مهام متأخرة", many: "مهمة متأخرة" })}. ابدأ بخطوة صغيرة.`,
    greetingUpcoming: title => `لديك موعد قريب: ${isolate(title)}. يمكنك الاستعداد له الآن.`,
    greetingGoal: "يمكنك أن تبدأ اليوم بجلسة دراسة قصيرة.",
    greetingDone: "أكملت هدفك اليوم. يمكننا تجهيز جدول الغد.",
    greetingEmpty: "يمكننا ترتيب جلسة دراسة هادئة.",
    suggested: (title, why) => `الأنسب الآن هو ${isolate(title)} ${why} ابدأ بجلسة من 25 دقيقة.`,
    overdueReason: "لأنها متأخرة.", todayReason: "لأنها ضمن مهام اليوم.", priorityReason: "لأن أولويتها عالية.",
    startFocus: "ابدأ التركيز", openTask: "فتح المهمة", openPlanner: "فتح المخطط",
    noTasks: "لا توجد مهام يمكنني اقتراحها الآن. أضف مهمة أو رتّب أسبوعك.",
    planReady: "هذه خطة بسيطة لليوم. راجعها قبل التطبيق، وستبقى مواعيدك الموجودة في المخطط كما هي.",
    planNone: "لم أجد وقتًا متاحًا لمهام اليوم. جرّب وقتًا أقل أو افتح المخطط.",
    available: "الدقائق المتاحة اليوم", minutes: "دقيقة", applyPlan: "تطبيق الخطة", planSaved: "أُضيفت جلسات الدراسة إلى المخطط.", planConflict: "أصبح هذا الوقت متعارضًا مع المخطط. حدّث الصفحة وحاول مرة أخرى.",
    reminderPrompt: "اكتب ما تريد أن أذكّرك به وموعده. مثال: ذكّرني بمراجعة الكيمياء غدًا الساعة 6 مساءً.",
    reminderConfirm: (title, when) => `سأذكّرك بـ${isolate(title)} يوم ${when}. أكّد لحفظ التذكير.`,
    saveReminder: "حفظ التذكير", reminderSaved: "تم حفظ التذكير.", reminderDue: title => `تذكير بالدراسة: ${isolate(title)}`,
    notificationsAsk: "يمكنك تلقّي إشعار من المتصفح أثناء فتح Focusly. تعمل التذكيرات داخل التطبيق في كل الأحوال.",
    notificationsEnable: "تفعيل الإشعارات", notificationsLater: "ليس الآن", tryAgain: "لا يمكنني المساعدة الآن. حاول مرة أخرى.",
    busy: "خدمة الذكاء الاصطناعي مشغولة الآن. حاول مرة أخرى بعد قليل.", invalidName: "اختر اسمًا لا يزيد على 40 حرفًا.",
    disabled: "رفيق الدراسة متوقف. يمكنك تفعيله من الإعدادات.", showWhenOpen: "إظهار رفيق الدراسة عند فتح Focusly",
    enabled: "تفعيل رفيق الدراسة", save: "حفظ", saved: "تم الحفظ", confirm: "تأكيد", cancel: "إلغاء", loading: "يفكّر…",
    avatarLabel: { happy: "رفيق الدراسة، سعيد", focus: "رفيق الدراسة، يركّز", celebrate: "رفيق الدراسة، يحتفل", sleepy: "رفيق الدراسة، يستريح", thinking: "رفيق الدراسة، يفكّر" },
    mood: { happy: "معك في يومك الدراسي", focus: "يركّز معك", celebrate: "أحسنت!", sleepy: "يأخذ قسطًا من الراحة", thinking: "يفكّر…" },
    proposed: "التغيير المقترح",
  },
};
