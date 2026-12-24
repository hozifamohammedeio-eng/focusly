import { weekDays, weekSeconds, type Progress } from "./logic";

/** Uses the same owner-scoped Focus RPC week as Dashboard; no history is inferred. */
export function statisticsWeek(progress: Progress) {
  const days = weekDays(progress);
  return {
    days,
    seconds: weekSeconds(progress),
    sessions: days.reduce((total, day) => total + day.sessions, 0),
    activeDays: days.filter(day => day.seconds > 0).length,
    streak: progress.streak,
  };
}

/** The student's own daily goal over seven days, the same sum as in the weekly report. No goal saved = no goal shown. */
export function weeklyGoal(seconds: number, dailyMinutes: number | null | undefined) {
  if (!dailyMinutes || dailyMinutes <= 0) return null;
  const goalSeconds = dailyMinutes * 7 * 60;
  return { goalSeconds, percent: Math.round(seconds / goalSeconds * 100) };
}

/**
 * Whole minutes for the parts of a total, so that what is shown adds up: 33:40 + 3:30 is 37 minutes, not 33 + 3.
 * The minutes lost to rounding down go to the parts that lost the most.
 */
export function wholeMinutes(parts: readonly number[]): number[] {
  const exact = parts.map(seconds => Math.max(0, seconds) / 60), minutes = exact.map(Math.floor);
  const lost = (index: number) => exact[index]! - minutes[index]!;
  let left = Math.floor(parts.reduce((sum, seconds) => sum + Math.max(0, seconds), 0) / 60) - minutes.reduce((sum, value) => sum + value, 0);
  for (const index of parts.map((_, i) => i).sort((a, b) => lost(b) - lost(a) || a - b)) {
    if (left <= 0) break;
    minutes[index]! += 1; left -= 1;
  }
  return minutes;
}

export function subjectShare(seconds: number, totalSeconds: number) {
  return totalSeconds > 0 ? Math.round(seconds / totalSeconds * 100) : 0;
}
