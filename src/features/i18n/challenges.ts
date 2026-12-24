import type { ChallengeKey } from "@/features/challenges/catalog";

import { arabicCount } from "./plural";

type ChallengeEntry = { name: string; description: string; requirement: string; action: string; unit: string; left: (n: number) => string };
const arMinutesLeft = (n: number) => `المتبقي: ${arabicCount(n, { one: "دقيقة واحدة", two: "دقيقتان", few: "دقائق", many: "دقيقة" })}`;
type Copy = {
  title: string; all: string; daily: string; weekly: string;
  dailyDescription: string; weeklyDescription: string; completed: string; inProgress: string;
  pending: string; unavailable: string; inactive: string; start: string; allDone: string;
  periodProgress: string; activeWindow: string; ends: string; starts: string; next: string;
  noNext: string; details: string; close: string; requirement: string;
  progress: string; reward: string; coins: string; automatic: string; automaticDetail: string;
  /** "1 of 2 tasks" and "1 of 2 completed". */
  of: (n: string, target: string, unit: string) => string; done: (n: string, total: string) => string;
  goTo: string; entries: Record<ChallengeKey, ChallengeEntry>;
};

export const challengesCopy: Record<"en" | "ar", Copy> = {
  en: {
    title: "Your challenges", all: "All", of: (n, target, unit) => `${n} of ${target} ${unit}`, done: (n, total) => `${n} of ${total} completed`,
    daily: "Daily", weekly: "Weekly", dailyDescription: "A fresh start every day",
    weeklyDescription: "A longer rhythm, Saturday through Friday",
    completed: "Completed", inProgress: "In progress", pending: "Target reached · completion pending",
    unavailable: "Challenge progress is unavailable right now. Try again later.",
    inactive: "No active period is available for this challenge right now.",
    start: "Your next study session can start here.", allDone: "All challenges for this period are complete. Keep studying at your own pace.",
    periodProgress: "Period progress", activeWindow: "Active period", ends: "Ends", starts: "Started",
    next: "Closest to completion",
    noNext: "There is no active challenge to continue right now.", details: "Challenge details", close: "Close details",
    requirement: "How to complete it", progress: "Progress", reward: "Automatic reward", coins: "Coins",
    automatic: "Just study. Rewards happen automatically.",
    automaticDetail: "Focusly counts qualifying Focus sessions and completed tasks in your active period. Once a challenge completes, its XP and Coins are awarded without a claim button. Rewards can also contribute to your City.",
    goTo: "Continue with",
    entries: {
      daily_focus_25: { name: "Focused 25", description: "Make room for one focused study block today.", requirement: "Complete 25 qualifying Focus minutes during this day.", action: "Focus", unit: "minutes", left: n => n === 1 ? "1 focus minute left" : `${n} focus minutes left` },
      daily_tasks_2: { name: "Get Things Done", description: "Turn two real study tasks into finished work.", requirement: "Complete two study tasks during this day.", action: "Tasks", unit: "tasks", left: n => n === 1 ? "1 task left" : `${n} tasks left` },
      weekly_focus_180: { name: "Deep Week", description: "Build a steady 180 minutes of focused study.", requirement: "Complete 180 qualifying Focus minutes during this week.", action: "Focus", unit: "minutes", left: n => n === 1 ? "1 focus minute left" : `${n} focus minutes left` },
      weekly_subjects_2: { name: "Balanced Study", description: "Give two different subjects meaningful attention.", requirement: "Make qualifying Focus or Task progress in two different subjects during this week.", action: "Subjects", unit: "subjects", left: n => n === 1 ? "1 subject left" : `${n} subjects left` },
    },
  },
  ar: {
    title: "تحدياتك", all: "الكل", of: (n, target, unit) => target === "2" ? `${n} من ${unit === "مادة" ? "مادتين" : "مهمتين"}` : `${n} من ${target} ${unit}`, done: (n, total) => `اكتمل ${n} من ${total}`,
    daily: "اليومية", weekly: "الأسبوعية", dailyDescription: "بداية جديدة كل يوم",
    weeklyDescription: "خطوات ثابتة من السبت إلى الجمعة",
    completed: "مكتمل", inProgress: "قيد التقدم", pending: "وصلت للهدف · في انتظار تسجيل الإكمال",
    unavailable: "تقدم التحديات غير متاح حاليًا. حاول مرة أخرى لاحقًا.",
    inactive: "لا توجد فترة نشطة لهذا التحدي حاليًا.",
    start: "يمكن أن تكون جلسة الدراسة القادمة هي البداية.", allDone: "أكملت تحديات هذه الفترة. واصل الدراسة بالوتيرة التي تناسبك.",
    periodProgress: "تقدم الفترة", activeWindow: "الفترة الحالية", ends: "ينتهي", starts: "بدأت",
    next: "الأقرب للاكتمال",
    noNext: "لا يوجد تحدٍ نشط تواصل فيه حاليًا.", details: "تفاصيل التحدي", close: "إغلاق التفاصيل",
    requirement: "طريقة إكماله", progress: "التقدم", reward: "مكافأة تلقائية", coins: "عملات",
    automatic: "ركّز على دراستك، وستصلك المكافآت تلقائيًا.",
    automaticDetail: "يحسب Focusly جلسات التركيز والمهام المكتملة المستوفية للشروط خلال الفترة النشطة. عند إكمال التحدي تُضاف نقاط XP والعملات دون زر مطالبة، وقد تساهم المكافأة في نمو مدينتك.",
    goTo: "تابع في",
    entries: {
      daily_focus_25: { name: "25 دقيقة تركيز", description: "خصّص وقتًا لدراسة مركّزة اليوم.", requirement: "أكمل 25 دقيقة تركيز مستوفية للشروط خلال اليوم.", action: "التركيز", unit: "دقيقة", left: arMinutesLeft },
      daily_tasks_2: { name: "أنجز مهامك", description: "أكمل مهمتين من مهامك.", requirement: "أكمل مهمتين دراسيتين خلال اليوم.", action: "المهام", unit: "مهمة", left: n => `المتبقي: ${arabicCount(n, { one: "مهمة واحدة", two: "مهمتان", few: "مهام", many: "مهمة" })}` },
      weekly_focus_180: { name: "أسبوع عميق", description: "اجمع 180 دقيقة من الدراسة المركّزة.", requirement: "أكمل 180 دقيقة تركيز مستوفية للشروط خلال الأسبوع.", action: "التركيز", unit: "دقيقة", left: arMinutesLeft },
      weekly_subjects_2: { name: "دراسة متوازنة", description: "اهتم بمادتين مختلفتين خلال الأسبوع.", requirement: "حقق تقدمًا مستوفيًا للشروط في التركيز أو المهام لمادتين مختلفتين خلال الأسبوع.", action: "المواد", unit: "مادة", left: n => `المتبقي: ${arabicCount(n, { one: "مادة واحدة", two: "مادتان", few: "مواد", many: "مادة" })}` },
    },
  },
};
