export type StudyMessage = "first_session" | "goal_reached" | "session_completed" | "task_completed";
export const studyMessages = {
  ar: { first_session: "دي أول جلسة مكتملة ليك النهارده. خد راحة صغيرة.", goal_reached: "وصلت لهدفك. تقدر ترتاح دلوقتي.", session_completed: "الجلسة اتسجلت. خد نفسك واختار خطوتك الجاية.", task_completed: "المهمة اتعلمت مكتملة. نختار خطوة صغيرة بعدها؟" },
  en: { first_session: "That's your first completed session today. Take a short break.", goal_reached: "You reached your goal. You can rest now.", session_completed: "Your session is recorded. Take a breath and choose your next step.", task_completed: "The task is marked complete. Choose a small next step?" },
} as const;

const alternatives = {
  ar: { first_session: "أول جلسة مكتملة النهارده اتسجلت. استراحة قصيرة تنفع دلوقتي.", goal_reached: "هدف اليوم اتعمل. الراحة اختيار مناسب دلوقتي.", session_completed: "وقت الجلسة محفوظ. الخطوة اللي بعدها على راحتك.", task_completed: "حالة المهمة اتحدّثت لمكتملة. كفاية خطوة واحدة كل مرة." },
  en: { first_session: "Your first completed session today is saved. A short break fits now.", goal_reached: "Today's goal is done. Rest is a good next choice.", session_completed: "Your session time is saved. Choose the next step at your pace.", task_completed: "The task status is now complete. One step at a time is enough." },
} as const;
export function studyMessageText(kind: StudyMessage, locale: "ar" | "en", previous?: string) {
  return previous === studyMessages[locale][kind] ? alternatives[locale][kind] : studyMessages[locale][kind];
}

export function confirmedSessionMessage(evidence: { sessionsToday: number; secondsToday: number; sessionSeconds: number; goalMinutes: number }): StudyMessage {
  const { sessionsToday, secondsToday, sessionSeconds, goalMinutes } = evidence;
  if (![sessionsToday, secondsToday, sessionSeconds, goalMinutes].every(Number.isFinite) || sessionsToday < 1) return "session_completed";
  if (goalMinutes > 0 && secondsToday >= goalMinutes * 60 && secondsToday - sessionSeconds < goalMinutes * 60) return "goal_reached";
  return sessionsToday === 1 ? "first_session" : "session_completed";
}
