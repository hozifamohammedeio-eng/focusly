"use client";
import { studyMessages } from "@/features/study-continuity/motivation";
import { useLocale } from "@/features/i18n/locale-provider";
import { phase4 } from "@/features/i18n/phase4";
import styles from "./goal.module.css";
import { formatDuration, todaySeconds, goalProgress, type Progress } from "./logic";
export function GoalCard({
  progress,
  goal,
}: {
  progress: Progress;
  goal: number;
}) {
  const { locale } = useLocale(),
    t = phase4[locale],
    seconds = todaySeconds(progress),
    g = goalProgress(seconds, goal);
  return (
    <section className={styles.goal} aria-labelledby="focus-goal-title">
      <div>
        <h2 id="focus-goal-title">{t.goal}</h2>
        <p>
          <bdi>{seconds ? formatDuration(seconds, locale) : "0"}</bdi> / <bdi>{formatDuration(goal * 60, locale)}</bdi>
        </p>
      </div>
      <progress className="focus-progress" aria-label={t.goal} max={100} value={Math.min(100, g.ratio * 100)} />
      <p>
        {g.remaining
          ? `${t.left}: ${formatDuration(g.remaining, locale)}`
          : studyMessages[locale].goal_reached}
      </p>
    </section>
  );
}
