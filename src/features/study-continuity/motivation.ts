export type StudyMessage = "first_session" | "goal_reached" | "session_completed" | "task_completed";
export const studyMessages = {
  ar: { first_session: "هذه أول جلسة مكتملة لك اليوم. خذ استراحة قصيرة.", goal_reached: "وصلت إلى هدفك. يمكنك أن ترتاح الآن.", session_completed: "سُجّلت الجلسة. خذ قسطًا من الراحة، ثم اختر خطوتك التالية.", task_completed: "اكتملت المهمة. اختر خطوة صغيرة بعدها." },
  en: { first_session: "That's your first completed session today. Take a short break.", goal_reached: "You reached your goal. You can rest now.", session_completed: "Your session is recorded. Take a breath and choose your next step.", task_completed: "The task is marked complete. Choose a small next step?" },
} as const;

const alternatives = {
  ar: { first_session: "سُجّلت أول جلسة مكتملة اليوم. استراحة قصيرة مناسبة الآن.", goal_reached: "تحقق هدف اليوم. الراحة خيار مناسب الآن.", session_completed: "حُفظ وقت الجلسة. اختر الخطوة التالية بالوتيرة التي تناسبك.", task_completed: "أصبحت حالة المهمة مكتملة. تكفي خطوة واحدة في كل مرة." },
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
