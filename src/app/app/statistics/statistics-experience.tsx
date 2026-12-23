"use client";

import Link from "next/link";
import { useLocale } from "@/features/i18n/locale-provider";
import { LiquidBadge } from "@/features/liquid/badge";
import { useCopy } from "@/features/i18n/use-copy";
import { subjectLabel } from "@/features/i18n/phase2";
import { statisticsCopy } from "@/features/i18n/statistics";
import { formatDuration, type Progress } from "@/features/focus/logic";
import { statisticsWeek, subjectShare } from "@/features/focus/statistics-view";
import { dateAdd, formatDay, formatRange, type Subject } from "@/features/planning/logic";
import frame from "@/styles/pages.module.css";
import styles from "./statistics.module.css";
import { isolate } from "@/lib/format/bidi";
import { latinDigits } from "@/lib/format/latin";

export function StatisticsExperience({ progress, subjects }: { progress: Progress; subjects: Subject[] }) {
  const { locale } = useLocale();
  const t = statisticsCopy[locale];
  const p2 = useCopy();
  const week = statisticsWeek(progress);
  const number = (value: number) => new Intl.NumberFormat(latinDigits(locale)).format(value);
  const duration = (seconds: number) => seconds === 0 ? `${number(0)} ${t.minutes}` : formatDuration(seconds, locale);
  const subjectName = (id: string | null) => {
    if (id === null) return t.unassigned;
    const subject = subjects.find(item => item.id === id);
    return subject ? subjectLabel(p2, subject.name) : t.missingSubject;
  };
  const empty = progress.totalSessions === 0;
  const maxDay = Math.max(3600, ...week.days.map(day => day.seconds));
  const minutes = Math.floor(week.seconds / 60), hours = Math.floor(minutes / 60), rest = minutes % 60;
  /** Short weekday names without the Arabic article, as in the planner. */
  const shortDay = (day: string) => {
    const label = formatDay(day, locale, { weekday: "short" });
    return locale === "ar" ? label.replace(/^ال/, "") : label;
  };

  return <div className={frame.stack} dir={locale === "ar" ? "rtl" : "ltr"}>
    {empty ? <>
      <h1 className={frame.title}>{t.title}</h1>
      <section className={styles.empty} aria-labelledby="statistics-empty">
        <LiquidBadge percent={0} size={132} />
        <h2 id="statistics-empty">{t.emptyTitle}</h2>
        <p>{t.emptyHint}</p>
        <Link className="lq-b lq-p" href="/app/focus">{t.startFocus}</Link>
      </section>
    </> : <>
      <div className={frame.two}>
        <header className={`${frame.head} ${styles.lead}`}>
          <h1 className={frame.title}>{t.title}</h1>
          <p className={styles.total}><span className="sr-only">{t.focusTime}</span>
            {hours > 0 && <><span>{number(hours)}</span><small>{t.hours}</small></>}{(rest > 0 || !hours) && <><span>{number(rest)}</span><small>{t.minutes}</small></>}
          </p>
          <p className={frame.sub}>{t.weekLine(week.sessions, week.activeDays, week.streak)}</p>
        </header>
        <section className={styles.week} aria-label={t.week}>
          <div className={styles.chart} role="list" aria-label={t.week}>
            {week.days.map(day => <div key={day.day} className={styles.day} data-today={day.day === progress.today ? "" : undefined} role="listitem"
              aria-label={`${formatDay(day.day, locale, { weekday: "long" })}: ${duration(day.seconds)}${day.day === progress.today ? `, ${t.today}` : ""}`}>
              <span className="lq-tube" aria-hidden="true">{day.seconds > 0 && <span style={{ blockSize: `${Math.max(7, day.seconds / maxDay * 100)}%` }} />}</span>
              <span>{shortDay(day.day)}</span>
              <span>{day.seconds >= 60 ? `${number(Math.floor(day.seconds / 60))} ${t.minutes}` : day.seconds ? "<1" : "–"}</span>
            </div>)}
          </div>
          {week.seconds === 0 && <p className={frame.sub}>{t.noWeek}</p>}
          <p className={frame.small}>{formatRange(progress.weekStart, dateAdd(progress.weekStart, 6), locale)} · {t.weekHint}<br />{t.streak}: {t.streakHint}</p>
        </section>
      </div>

      <div className={frame.two}>
        <section className={`${frame.card} ${frame.column}`} aria-labelledby="statistics-subjects">
          <div><h2 id="statistics-subjects">{t.subjectTitle}</h2><p className={frame.small}>{t.subjectHint}</p></div>
          {progress.subjects.length ? <ul className={styles.subjects}>{progress.subjects.map(row => {
            const share = subjectShare(row.seconds, progress.totalSeconds);
            return <li key={row.subject_id ?? "unassigned"}>
              <div className={frame.pair}><bdi>{subjectName(row.subject_id)}</bdi><span>{duration(row.seconds)} · {number(share)}%</span></div>
              <div className="lq-tube lq-flat" role="progressbar" aria-label={`${isolate(subjectName(row.subject_id))} ${t.share}`} aria-valuenow={share} aria-valuemin={0} aria-valuemax={100}><span style={{ inlineSize: `${share}%` }} /></div>
            </li>;
          })}</ul> : <p className={frame.sub}>{t.noSubjects}</p>}
        </section>

        <section className={`${frame.card} ${styles.recent}`} aria-labelledby="statistics-recent">
          <h2 id="statistics-recent">{t.recent}</h2>
          <p className={frame.small}>{t.allTime}: {duration(progress.totalSeconds)} · {t.totalSessions}: {number(progress.totalSessions)}</p>
          {progress.recent.length ? <ol className={frame.rows}>{progress.recent.map(session => <li key={session.id}>
            <div className={frame.grow}><bdi>{subjectName(session.subject_id)}</bdi><small>{session.ended_at ? new Intl.DateTimeFormat(latinDigits(locale), { dateStyle: locale === "ar" ? "long" : "medium", timeStyle: "short", timeZone: progress.zone }).format(new Date(session.ended_at)) : ""}</small></div>
            <span className={frame.end}>{duration(session.duration_seconds)}</span>
          </li>)}</ol> : <p className={frame.sub}>{t.noRecent}</p>}
        </section>
      </div>
    </>}

    <section className={`${frame.card} ${frame.column}`} aria-labelledby="statistics-progression">
      <div><h2 id="statistics-progression">{t.progression}</h2><p className={frame.sub}>{t.progressionHint}</p></div>
      <dl className={styles.why}><div><dt>{t.xp}</dt><dd>{t.xpHint}</dd></div><div><dt>{t.coins}</dt><dd>{t.coinsHint}</dd></div><div><dt>{t.points}</dt><dd>{t.pointsHint}</dd></div></dl>
      <div className={frame.links}><Link className="lq-b" href="/app/achievements">{t.achievements}</Link><Link className="lq-b" href="/app/city">{t.city}</Link></div>
    </section>
  </div>;
}
