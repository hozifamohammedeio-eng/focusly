"use client";

import { useState, type ReactNode } from "react";
import { AppLink as Link } from "@/components/shell/area";
import { useLocale } from "@/features/i18n/locale-provider";
import { LiquidStage } from "@/features/liquid/liquid-stage";
import { useCopy } from "@/features/i18n/use-copy";
import { subjectLabel } from "@/features/i18n/phase2";
import { statisticsCopy } from "@/features/i18n/statistics";
import { dayCount } from "@/features/i18n/plural";
import { formatDuration, type Progress } from "@/features/focus/logic";
import { statisticsWeek, subjectShare, weeklyGoal, wholeMinutes } from "@/features/focus/statistics-view";
import { ReviewList } from "@/features/study-continuity/reflections";
import { reflectionCopy, reviewItems, type Reflection } from "@/features/study-continuity/model";
import { formatDay, type Subject } from "@/features/planning/logic";
import { Dialog } from "@/components/ui/dialog";
import frame from "@/styles/pages.module.css";
import styles from "./statistics.module.css";
import { isolate } from "@/lib/format/bidi";
import { latinDigits } from "@/lib/format/latin";

/** Sessions shown before "show more". */
const RECENT = 3;

/** What really earns points and coins, and what they do in the city the student sees. */
export function PointsGuide({ locale, newCity }: { locale: "ar" | "en"; newCity: boolean }) {
  const t = statisticsCopy[locale];
  const rows = newCity
    ? [[t.xp, t.newCity.xp], [t.coins, t.newCity.coins], [t.newCity.floors, t.newCity.floorsHint]]
    : [[t.xp, t.oldCity.xp], [t.coins, t.oldCity.coins], [t.oldCity.points, t.oldCity.pointsHint]];
  return <>
    <dl className={styles.guide}>{rows.map(([term, text]) => <div key={term}><dt>{term}</dt><dd>{text}</dd></div>)}</dl>
    <Link className={`lq-b lq-p ${styles.wide}`} href="/app/city">{t.city}</Link>
  </>;
}

export function StatisticsExperience({ progress, subjects, dailyGoal = null, reflections = [], newCity = false, report = null }: {
  progress: Progress; subjects: Subject[];
  /** The goal the student saved, in minutes a day. null = none: the goal bar is hidden. */
  dailyGoal?: number | null;
  /** null = the notes can't be read right now. */
  reflections?: Reflection[] | null;
  newCity?: boolean;
  /** The weekly report card. Shown only when there is something to report on. */
  report?: ReactNode;
}) {
  const { locale } = useLocale();
  const t = statisticsCopy[locale];
  const p2 = useCopy();
  const [allRecent, setAllRecent] = useState(false);
  const [guide, setGuide] = useState(false);
  const [reviewing, setReviewing] = useState<{ subject: string | null } | null>(null);
  const week = statisticsWeek(progress);
  const goal = weeklyGoal(week.seconds, dailyGoal);
  const review = reflections ? reviewItems(reflections) : [];
  const number = (value: number) => new Intl.NumberFormat(latinDigits(locale)).format(value);
  const duration = (seconds: number) => seconds === 0 ? `${number(0)} ${t.minutes}` : formatDuration(seconds, locale);
  const subjectName = (id: string | null) => {
    if (id === null) return t.unassigned;
    const subject = subjects.find(item => item.id === id);
    return subject ? subjectLabel(p2, subject.name) : t.missingSubject;
  };
  // The days add up to the week, and the subjects to the total.
  const dayMinutes = wholeMinutes(week.days.map(day => day.seconds)), subjectMinutes = wholeMinutes(progress.subjects.map(row => row.seconds));
  const spent = (minutes: number, seconds: number) => duration(minutes > 0 ? minutes * 60 : Math.min(seconds, 59));
  const streak = /^(\d+) (.+)$/.exec(dayCount(week.streak, locale)) ?? ["", "", dayCount(week.streak, locale)];
  const empty = progress.totalSessions === 0;
  const maxDay = Math.max(3600, ...week.days.map(day => day.seconds));
  const minutes = Math.floor(week.seconds / 60), hours = Math.floor(minutes / 60), rest = minutes % 60;
  /** Short weekday names without the Arabic article, as in the planner. */
  const shortDay = (day: string) => {
    const label = formatDay(day, locale, { weekday: "short" });
    return locale === "ar" ? label.replace(/^ال/, "") : label;
  };

  return <div className={frame.stack} dir={locale === "ar" ? "rtl" : "ltr"}>
    {empty ? <section className={styles.empty} aria-labelledby="statistics-empty">
      <LiquidStage className={styles.stage} level={0.05} aria-hidden="true" />
      <div className={styles.emptyText}>
        <h1 id="statistics-empty" className={frame.title}>{t.emptyTitle}</h1>
        <p>{t.emptyHint}</p>
        <Link className="lq-b lq-p" href="/app/focus">{t.startFocus}</Link>
      </div>
    </section> : <>
      <div className={`${frame.two} ${styles.weekRow}`}>
        <header className={styles.lead}>
          <div>
            <h1 className={styles.now}>{t.thisWeek}</h1>
            <p className={styles.total}><span className="sr-only">{t.focusTime}</span>
              {hours > 0 && <><span>{number(hours)}</span><small>{t.hours}</small></>}{(rest > 0 || !hours) && <><span>{number(rest)}</span><small>{t.minutes}</small></>}
            </p>
          </div>
          {goal && <div className={styles.goal}>
            <div className="lq-tube lq-flat" role="progressbar" aria-label={t.goal} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, goal.percent)} aria-valuetext={`${t.goalShare(goal.percent)}. ${t.goalTotal(formatDuration(goal.goalSeconds, locale))}`}><span style={{ inlineSize: `${Math.min(100, goal.percent)}%` }} /></div>
            <p><span>{t.goalShare(goal.percent)}</span><span>{t.goalTotal(formatDuration(goal.goalSeconds, locale))}</span></p>
          </div>}
          <dl className={styles.facts}>
            <div><dt>{t.sessions}</dt><dd>{number(week.sessions)}</dd></div>
            <div><dt>{t.studyDays}</dt><dd>{number(week.activeDays)} <small>{t.ofSeven}</small></dd></div>
            <div><dt>{t.streak}</dt><dd>{streak[1] ? <>{streak[1]} <small>{streak[2]}</small></> : <span className={styles.word}>{streak[2]}</span>}</dd></div>
          </dl>
        </header>
        <section className={styles.week} aria-label={t.week}>
          <div className={styles.chart} role="list" aria-label={t.week}>
            {week.days.map((day, index) => <div key={day.day} className={styles.day} data-today={day.day === progress.today ? "" : undefined} role="listitem"
              aria-label={`${formatDay(day.day, locale, { weekday: "long" })}: ${spent(dayMinutes[index]!, day.seconds)}${day.day === progress.today ? `, ${t.today}` : ""}`}>
              <span className="lq-tube" aria-hidden="true">{day.seconds > 0 && <span style={{ blockSize: `${Math.max(7, day.seconds / maxDay * 100)}%` }} />}</span>
              <span>{shortDay(day.day)}</span>
              <span>{dayMinutes[index]! > 0 ? `${number(dayMinutes[index]!)} ${t.minutes}` : day.seconds ? "<1" : "–"}</span>
            </div>)}
          </div>
          {week.seconds === 0 && <p className={frame.sub}>{t.noWeek}</p>}
        </section>
      </div>

      {report}

      <div className={frame.two}>
        <section className={`${frame.card} ${frame.column}`} aria-labelledby="statistics-subjects">
          <div className={styles.cardHead}><h2 id="statistics-subjects">{t.subjectTitle}</h2><p className={frame.small}>{t.allTime} · {duration(progress.totalSeconds)}</p></div>
          {progress.subjects.length ? <ul className={styles.subjects}>{progress.subjects.map((row, index) => {
            const share = subjectShare(row.seconds, progress.totalSeconds);
            return <li key={row.subject_id ?? "unassigned"}>
              <div className={frame.pair}>
                <span className={styles.subject}><bdi>{subjectName(row.subject_id)}</bdi>
                  {review.some(item => item.subjectId === row.subject_id) && <button type="button" className={styles.tag} aria-haspopup="dialog" aria-label={`${t.reviewTag}: ${isolate(subjectName(row.subject_id))}`} onClick={() => setReviewing({ subject: row.subject_id })}>{t.reviewTag}</button>}
                </span>
                <span>{spent(subjectMinutes[index]!, row.seconds)} · {number(share)}%</span>
              </div>
              <div className="lq-tube lq-flat" role="progressbar" aria-label={`${isolate(subjectName(row.subject_id))} ${t.share}`} aria-valuenow={share} aria-valuemin={0} aria-valuemax={100}><span style={{ inlineSize: `${share}%` }} /></div>
            </li>;
          })}</ul> : <p className={frame.sub}>{t.noSubjects}</p>}
          {reflections === null && <p className={frame.small} role="status">{reflectionCopy[locale].unavailable}</p>}
        </section>

        <section className={`${frame.card} ${styles.recent}`} aria-labelledby="statistics-recent">
          <div className={styles.cardHead}><h2 id="statistics-recent">{t.recent}</h2><p className={frame.small}>{t.allTime} · {t.sessionCount(progress.totalSessions)}</p></div>
          {progress.recent.length ? <ol id="statistics-recent-list" className={frame.rows}>{progress.recent.slice(0, allRecent ? undefined : RECENT).map(session => <li key={session.id}>
            <div className={frame.grow}><bdi>{subjectName(session.subject_id)}</bdi><small>{session.ended_at ? new Intl.DateTimeFormat(latinDigits(locale), { dateStyle: locale === "ar" ? "long" : "medium", timeStyle: "short", timeZone: progress.zone }).format(new Date(session.ended_at)) : ""}</small></div>
            <span className={frame.end}>{duration(session.duration_seconds)}</span>
          </li>)}</ol> : <p className={frame.sub}>{t.noRecent}</p>}
          {progress.recent.length > RECENT && <button type="button" className={frame.link} aria-expanded={allRecent} aria-controls="statistics-recent-list" onClick={() => setAllRecent(!allRecent)}>{allRecent ? t.less : t.more}</button>}
        </section>
      </div>
    </>}

    <button type="button" className={`${frame.link} ${styles.how}`} aria-haspopup="dialog" onClick={() => setGuide(true)}>{t.howLink}</button>
    {guide && <Dialog title={t.howTitle} closeLabel={t.close} onClose={() => setGuide(false)}><PointsGuide locale={locale} newCity={newCity} /></Dialog>}
    {reviewing && <Dialog title={`${t.reviewTag}: ${isolate(subjectName(reviewing.subject))}`} closeLabel={t.close} onClose={() => setReviewing(null)}>
      <ReviewList bare rows={review.filter(item => item.subjectId === reviewing.subject)} />
    </Dialog>}
  </div>;
}
