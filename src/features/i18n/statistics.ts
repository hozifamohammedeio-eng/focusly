import { arabicCount, dayWord } from "./plural";

const arSessions = (n: number) => n === 0 ? "لا جلسات بعد" : arabicCount(n, { one: "جلسة واحدة", two: "جلستان", few: "جلسات", many: "جلسة" });
const arDays = (n: number) => n === 1 ? "يوم دراسة واحد" : n === 2 ? "يوما دراسة" : `${n} أيام دراسة`;
const arStreak = (n: number) => n === 1 ? "سلسلة يوم واحد" : n === 2 ? "سلسلة يومين" : `سلسلة ${n} ${dayWord(n, "ar")}`;

export const statisticsCopy = {
  en: {
    title: "The work is adding up.", hours: "h",
    weekLine: (sessions: number, days: number, streak: number) => [`${sessions} ${sessions === 1 ? "session" : "sessions"}`, `${days} of 7 study days`, streak > 0 && `${streak}-day streak`].filter(Boolean).join(" · "),
    week: "Your study week", weekHint: "Saturday to Friday, in your saved study time zone.", focusTime: "Focus this week", streak: "Current streak", streakHint: "Consecutive study days ending today or yesterday.",
    subjectTitle: "Where your time went", subjectHint: "Share of completed Focus time, all time.", unassigned: "General / Unassigned", missingSubject: "Removed subject", share: "of study time", noSubjects: "Complete a Focus session with a subject to see your breakdown.",
    recent: "Recent sessions", allTime: "All-time focus", totalSessions: "Total sessions", noRecent: "Your completed sessions will appear here.",
    emptyTitle: "Your story starts with one session.", emptyHint: "Finish a Focus session and your study week, subjects, and streak will begin to take shape.", startFocus: "Start focusing", noWeek: "No Focus sessions this week yet.",
    progression: "How studying grows your world", progressionHint: "Completed study activity earns trusted rewards. They help unlock Achievements and grow your City automatically.", xp: "XP", xpHint: "Tracks your overall learning progress.", coins: "Coins", coinsHint: "Help fund automatic City construction.", points: "Construction Points", pointsHint: "Work with Coins to grow City buildings.", achievements: "See Achievements", city: "Explore City", minutes: "min", today: "Today",
  },
  ar: {
    title: "جهدك يتراكم.", hours: "س",
    weekLine: (sessions: number, days: number, streak: number) => [arSessions(sessions), days > 0 && `${arDays(days)} من 7`, streak > 0 && arStreak(streak)].filter(Boolean).join(" · "),
    week: "أسبوعك الدراسي", weekHint: "من السبت إلى الجمعة حسب المنطقة الزمنية المحفوظة.", focusTime: "التركيز هذا الأسبوع", streak: "سلسلة الدراسة", streakHint: "أيام متتالية تنتهي اليوم أو أمس.",
    subjectTitle: "وقت دراستك حسب المادة", subjectHint: "نسبة وقت التركيز المكتمل منذ البداية.", unassigned: "عام / بدون مادة", missingSubject: "مادة محذوفة", share: "من وقت الدراسة", noSubjects: "أكمل جلسة تركيز بمادة لتظهر تفاصيلها هنا.",
    recent: "الجلسات الأخيرة", allTime: "إجمالي التركيز", totalSessions: "إجمالي الجلسات", noRecent: "ستظهر جلساتك المكتملة هنا.",
    emptyTitle: "رحلتك تبدأ بجلسة واحدة.", emptyHint: "أكمل جلسة تركيز لتبدأ إحصاءات الأسبوع والمواد وأيام الدراسة.", startFocus: "ابدأ التركيز", noWeek: "لا توجد جلسات تركيز هذا الأسبوع بعد.",
    progression: "كيف تبني دراستك عالمك", progressionHint: "نشاط الدراسة المكتمل يمنح مكافآت مؤكدة تساعد في فتح الإنجازات ونمو المدينة تلقائيًا.", xp: "XP", xpHint: "يوضح تقدمك العام في الدراسة.", coins: "العملات", coinsHint: "تساعد في تمويل بناء المدينة تلقائيًا.", points: "نقاط البناء", pointsHint: "تعمل مع العملات لتطوير مباني المدينة.", achievements: "شاهد الإنجازات", city: "استكشف المدينة", minutes: "د", today: "اليوم",
  },
} as const;
