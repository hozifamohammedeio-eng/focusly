import { arabicCount } from "./plural";

const arSessions = (n: number) => n === 0 ? "لا جلسات بعد" : arabicCount(n, { one: "جلسة واحدة", two: "جلستان", few: "جلسات", many: "جلسة" });

export const statisticsCopy = {
  en: {
    hours: "h", minutes: "min", today: "Today", thisWeek: "This week", focusTime: "Focus this week",
    goal: "Weekly goal", goalShare: (percent: number) => `${percent}% of your goal`, goalTotal: (time: string) => `Goal ${time}`,
    sessions: "Sessions", studyDays: "Study days", ofSeven: "of 7", streak: "Streak",
    week: "Your study week", noWeek: "No Focus sessions this week yet.",
    subjectTitle: "Your subjects", unassigned: "General / Unassigned", missingSubject: "Removed subject", share: "of study time", noSubjects: "Complete a Focus session with a subject to see your breakdown.",
    reviewTag: "To review",
    recent: "Recent sessions", allTime: "All time", sessionCount: (n: number) => `${n} ${n === 1 ? "session" : "sessions"}`, noRecent: "Your completed sessions will appear here.", more: "Show more", less: "Show less",
    emptyTitle: "Your week starts here.", emptyHint: "Finish your first Focus session, and your study time, days and weekly report will appear here.", startFocus: "Start your first session",
    howLink: "How are points and coins counted?", howTitle: "Points and coins", close: "Close", city: "Explore City",
    xp: "XP", coins: "Coins",
    /** The city built from floors (migration 20261222120000_city_v2_floors.sql). */
    newCity: {
      xp: "1 XP for every minute of focus, plus XP from tasks, challenges and achievements. XP raises your level.",
      coins: "1 coin for every 5 minutes of focus, plus coins from tasks, challenges and achievements. Coins buy upgrades for the buildings you've completed. They don't build floors.",
      floors: "City floors", floorsHint: "Every focus session of 25 minutes or more builds one floor in the building you choose, up to 8 floors a day.",
    },
    oldCity: {
      xp: "Tracks your overall learning progress.", coins: "Help fund automatic City construction.",
      points: "Construction Points", pointsHint: "Work with Coins to grow City buildings.",
    },
  },
  ar: {
    hours: "س", minutes: "د", today: "اليوم", thisWeek: "هذا الأسبوع", focusTime: "التركيز هذا الأسبوع",
    goal: "الهدف الأسبوعي", goalShare: (percent: number) => `${percent}% من هدفك`, goalTotal: (time: string) => `الهدف ${time}`,
    sessions: "الجلسات", studyDays: "أيام الدراسة", ofSeven: "من 7", streak: "السلسلة",
    week: "أسبوعك الدراسي", noWeek: "لا توجد جلسات تركيز هذا الأسبوع بعد.",
    subjectTitle: "موادك", unassigned: "عام / بدون مادة", missingSubject: "مادة محذوفة", share: "من وقت الدراسة", noSubjects: "أكمل جلسة تركيز بمادة لتظهر تفاصيلها هنا.",
    reviewTag: "للمراجعة",
    recent: "آخر الجلسات", allTime: "منذ البداية", sessionCount: arSessions, noRecent: "ستظهر جلساتك المكتملة هنا.", more: "عرض المزيد", less: "عرض أقل",
    emptyTitle: "أسبوعك يبدأ من هنا.", emptyHint: "أكمل أول جلسة تركيز، وسيظهر هنا وقت دراستك وأيامك وتقريرك الأسبوعي.", startFocus: "ابدأ أول جلسة",
    howLink: "كيف تُحتسب النقاط والعملات؟", howTitle: "النقاط والعملات", close: "إغلاق", city: "استكشف المدينة",
    xp: "نقاط XP", coins: "العملات",
    newCity: {
      xp: "نقطة عن كل دقيقة تركيز، ومعها نقاط المهام والتحديات والإنجازات. وهي ترفع مستواك.",
      coins: "عملة عن كل 5 دقائق تركيز، ومعها عملات المهام والتحديات والإنجازات. تشتري بها تطويرات للمباني التي أكملتها، ولا تبني طوابق.",
      floors: "طوابق المدينة", floorsHint: "كل جلسة تركيز من 25 دقيقة أو أكثر تبني طابقًا واحدًا في المبنى الذي تختاره، حتى 8 طوابق في اليوم.",
    },
    oldCity: {
      xp: "توضح تقدمك العام في الدراسة.", coins: "تساعد في تمويل بناء المدينة تلقائيًا.",
      points: "نقاط البناء", pointsHint: "تعمل مع العملات لتطوير مباني المدينة.",
    },
  },
} as const;
