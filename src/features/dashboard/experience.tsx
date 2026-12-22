"use client";

import Link from "next/link";
import { useState } from "react";
import { suggestedTasks, taskPeriod } from "@/features/planning/task-context";
import { studyMessages } from "@/features/study-continuity/motivation";
import { dashboardFocusWeek, dashboardTodayTasks } from "./overview";
import { formatDuration, goalProgress } from "@/features/focus/logic";
import { formatDay, formatTime } from "@/features/planning/logic";
import { useLocale } from "@/features/i18n/locale-provider";
import { useCopy } from "@/features/i18n/use-copy";
import { subjectLabel } from "@/features/i18n/phase2";
import { dashboardCopy } from "@/features/i18n/dashboard";
import { city3dCopy } from "@/features/i18n/city3d";
import { achievementCopy } from "@/features/i18n/achievements";
import type { DashboardData } from "./data";
import styles from "./dashboard.module.css";
import { latinDigits } from "@/lib/format/latin";

function Track({ value, max, label }: { value: number; max: number; label: string }) {
  return <div className={styles.track} role="progressbar" aria-label={label}
    aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)}>
    <span style={{ width: `${Math.min(100, Math.max(0, value / max * 100))}%` }} />
  </div>;
}

/** Decorative dial: an INSET ring with an accent arc. The numbers beside it carry the same information as text. */
function Dial({ ratio, text }: { ratio: number; text: string }) {
  const radius = 48, circumference = 2 * Math.PI * radius;
  const arc = Math.min(1, Math.max(0, ratio)) * circumference;
  return <div className={styles.dial} aria-hidden="true">
    <svg viewBox="0 0 120 120" width="100%" height="100%">
      <circle className={styles.dialTrack} cx="60" cy="60" r={radius} />
      <circle className={styles.dialArc} cx="60" cy="60" r={radius} strokeDasharray={`${arc} ${circumference}`} transform="rotate(-90 60 60)" />
    </svg>
    <span>{text}</span>
  </div>;
}

function phasePriority(priority: "high" | "medium" | "low", locale: "ar" | "en") {
  return locale === "ar" ? { high: "عالية", medium: "متوسطة", low: "منخفضة" }[priority] : priority;
}

export function DashboardExperience({ data }: { data: DashboardData }) {
  const { locale } = useLocale();
  const t = dashboardCopy[locale];
  const achievementText = achievementCopy[locale];
  const cityText = city3dCopy[locale];
  const subjectText = useCopy();
  const number = (value: number) => new Intl.NumberFormat(latinDigits(locale)).format(value);
  const duration = (seconds: number) => seconds === 0 ? `${number(0)} ${t.minutes}` : formatDuration(seconds, locale);
  const hour = Number(new Intl.DateTimeFormat("en", { hour: "numeric", hourCycle: "h23", timeZone: data.zone }).format(new Date(data.now)));
  const greeting = hour < 12 ? t.morning : hour < 18 ? t.afternoon : t.evening;
  const todayTasks = data.tasks ? dashboardTodayTasks(data.tasks, data.today, data.zone) : null;
  const focus = data.progress ? dashboardFocusWeek(data.progress) : null;
  const goal = focus ? goalProgress(focus.todaySeconds, data.goal) : null;
  const [choice, setChoice] = useState(0);
  const candidates = data.tasks ? suggestedTasks(data.tasks, data.today, data.zone) : [];
  const suggested = candidates[choice % Math.max(1, candidates.length)];
  const periods = { overdue: locale === "ar" ? "متأخرة" : "Overdue", today: t.today,
    upcoming: locale === "ar" ? "قادمة" : "Upcoming", completed: t.complete };
  const percent = Math.min(100, Math.round((goal?.ratio ?? 0) * 100));
  const focusLabel = data.activeFocus === "unavailable" ? t.openFocus
    : data.activeFocus === "running" || data.activeFocus === "paused" ? t.returnFocus : t.startFocus;

  return <main id="main" className={`study-main ${styles.page}`} dir={locale === "ar" ? "rtl" : "ltr"}>
    {/* The greeting lives in the shell header; the page keeps one visually hidden heading for screen readers. */}
    <h1 className="sr-only">{greeting}{data.name ? `${locale === "ar" ? "،" : ","} ${data.name}` : ""} · {formatDay(data.today, locale, { dateStyle: "full" })}</h1>

    <section className={`${styles.card} ${styles.hero}`} aria-labelledby="dashboard-focus">
      <div className={styles.heroText}>
        <p className={styles.kicker}>{t.today}</p>
        <h2 id="dashboard-focus">{focus ? duration(focus.todaySeconds) : "—"}
          {focus && <small> / {formatDuration(data.goal * 60, locale)}</small>}</h2>
        <p className={styles.softNote}>{goal ? goal.remaining === 0 ? studyMessages[locale].goal_reached
          : `${formatDuration(goal.remaining, locale)} ${t.remaining}` : t.noData}</p>
        {focus && <div className={styles.goal}><div className={styles.progressLabel}><span>{t.dailyGoal}</span><bdi dir="ltr">{number(percent)}%</bdi></div>
          <Track value={focus.todaySeconds} max={data.goal * 60} label={t.dailyGoal} /></div>}
        <Link className={styles.primaryAction} href="/app/focus">{focusLabel}<span aria-hidden="true">↗</span></Link>
        {focus && focus.todaySeconds === 0 && <p className={styles.supporting}>{t.focusEmpty}</p>}
      </div>
      {focus && <Dial ratio={goal?.ratio ?? 0} text={`${number(percent)}%`} />}
    </section>

    <section className={styles.card} aria-labelledby="dashboard-today">
      <div className={styles.sectionHead}><h2 id="dashboard-today">{t.tasks}</h2><Link href="/app/tasks">{t.viewAll}<span aria-hidden="true"> ↗</span></Link></div>
      {!todayTasks ? <p role="status" className={styles.empty}>{t.tasksUnavailable}</p>
        : todayTasks.length === 0 ? <div className={styles.empty}><p>{t.tasksEmpty}</p><Link href="/app/tasks">{t.openTasks} ↗</Link></div>
        : <><ul className={styles.taskList}>{todayTasks.slice(0, 4).map(task => {
          const subject = data.subjects?.find(row => row.id === task.subject_id);
          return <li key={task.id}>
            <span className={task.status === "completed" ? styles.taskComplete : styles.taskMark} aria-hidden="true">{task.status === "completed" ? "✓" : ""}</span>
            <div><strong className={task.status === "completed" ? styles.done : undefined}>{task.title}</strong>
              <small>{subject ? subjectLabel(subjectText, subject.name) : null}
                {task.due_at && <> · {t.due} {formatTime(task.due_at, locale, data.zone)}</>}</small></div>
            {task.status === "completed" && <span className="sr-only">{t.complete}</span>}
          </li>;
        })}</ul>{todayTasks.length > 4 && <p className={styles.more}>{number(todayTasks.length - 4)} {t.tasksMore}</p>}</>}
    </section>

    {/* Secondary: the suggestion and the overdue / upcoming lists stay one tap away, collapsed. */}
    {data.tasks && (suggested || (["overdue", "upcoming"] as const).some(period => data.tasks!.some(task => taskPeriod(task, data.today, data.zone) === period))) && <section className={`${styles.card} ${styles.secondary}`} aria-labelledby="dashboard-next">
      <h2 id="dashboard-next">{locale === "ar" ? "أبدأ بإيه دلوقتي؟" : "What should I start now?"}</h2>
      {suggested && <div className={styles.next}>
        <div><strong className="break-words" dir="auto">{suggested.title}</strong>
          <small>{periods[taskPeriod(suggested, data.today, data.zone)]} · {locale === "ar" ? "الأولوية" : "Priority"}: {phasePriority(suggested.priority, locale)}
            {suggested.due_at && <> · {t.due} <bdi>{formatTime(suggested.due_at, locale, data.zone)}</bdi></>}
            {typeof suggested.estimated_minutes === "number" && Number.isFinite(suggested.estimated_minutes) && <> · <bdi>{number(suggested.estimated_minutes)}</bdi> {t.minutes}</>}</small></div>
        <div className={styles.nextActions}><Link className={styles.primaryAction} href={`/app/focus?task=${suggested.id}`}>{locale === "ar" ? "ابدأ المهمة" : "Start this task"} ↗</Link>
          {candidates.length > 1 && <button type="button" className={styles.linkButton} onClick={() => setChoice(value => value + 1)}>
            {locale === "ar" ? "اختار مهمة تانية" : "Choose another task"}</button>}</div>
      </div>}
      {(["overdue", "upcoming"] as const).map(period => {
        const rows = data.tasks!.filter(task => taskPeriod(task, data.today, data.zone) === period);
        return rows.length ? <details key={period} className={styles.details}><summary>{periods[period]} · {number(rows.length)}</summary>
          <ul className={styles.taskList}>{rows.map(task => <li key={task.id}><Link className="min-w-0 break-words" dir="auto" href={`/app/focus?task=${task.id}`}>{task.title}</Link>
            <small><bdi>{formatDay(task.task_date, locale)}</bdi></small></li>)}</ul></details> : null;
      })}
    </section>}

    <div className={styles.tiles}>
      <section className={`${styles.card} ${styles.tile}`} aria-labelledby="dashboard-week">
        <div className={styles.sectionHead}><h2 id="dashboard-week">{t.week}</h2><Link href="/app/statistics">{t.openStatistics}<span aria-hidden="true"> ↗</span></Link></div>
        {!focus ? <p role="status" className={styles.empty}>{t.noData}</p> : <>
          <div className={styles.weekTotals}><strong>{duration(focus.weekSeconds)}</strong><span>{t.studyDays}: {number(focus.studyDays)} · {t.streak}: {number(focus.streak)} {t.days}</span></div>
          <div className={styles.weekBars} role="list" aria-label={t.week}>{focus.days.map(day => <div key={day.day} role="listitem" aria-label={`${formatDay(day.day, locale, { weekday: "long" })}: ${day.seconds ? formatDuration(day.seconds, locale) : `0 ${t.minutes}`}`}>
            <span aria-hidden="true" style={{ height: `${Math.max(day.seconds > 0 ? 8 : 3, Math.min(100, day.seconds / Math.max(3600, ...focus.days.map(item => item.seconds)) * 100))}%` }} />
            <small>{formatDay(day.day, locale, { weekday: "short" })}</small>
          </div>)}</div>
          {focus.weekSeconds === 0 && <p className={styles.softNote}>{t.weekEmpty}</p>}
        </>}
      </section>

      <section className={`${styles.card} ${styles.tile}`} aria-labelledby="dashboard-city">
        <div className={styles.sectionHead}><h2 id="dashboard-city">{t.city}</h2><Link href="/app/city">{t.openCity}<span aria-hidden="true"> ↗</span></Link></div>
        {data.cityV2 ? <>
          <p className={styles.bigNumber}><bdi dir="ltr">{number(data.cityV2.floors)} / {number(data.cityV2.totalFloors)}</bdi> <span>{cityText.home.floors}</span></p>
          <Track value={data.cityV2.floors} max={data.cityV2.totalFloors} label={t.city} />
          <p className={styles.softNote}>{cityText.home.buildings(data.cityV2.completed, data.cityV2.others)}</p>
          <p className={styles.softNote}>{data.cityV2.next ? cityText.home.next(cityText.names[data.cityV2.next.id], data.cityV2.next.floors, data.cityV2.next.need) : cityText.plan.allComplete}</p>
        </> : !data.city ? <p role="status" className={styles.empty}>{t.cityUnavailable}</p> : <>
          <p className={styles.bigNumber}><bdi dir="ltr">{number(data.city.completedLevels)} / {number(data.city.totalLevels)}</bdi> <span>{t.levels}</span></p>
          <Track value={data.city.completedLevels} max={data.city.totalLevels} label={t.city} />
          <p className={styles.softNote}>{data.city.completedLevels === data.city.totalLevels ? t.cityDone
            : data.city.built === 0 ? t.cityEmpty : `${number(data.city.built)} / ${number(data.city.totalBuildings)} ${t.buildings}`}</p>
        </>}
      </section>

      <section className={`${styles.card} ${styles.tile}`} aria-labelledby="dashboard-achievements">
        <div className={styles.sectionHead}><h2 id="dashboard-achievements">{t.achievements}</h2><Link href="/app/achievements">{t.openAchievements}<span aria-hidden="true"> ↗</span></Link></div>
        {!data.achievements ? <p role="status" className={styles.empty}>{t.achievementsUnavailable}</p>
          : <><p className={styles.bigNumber}><bdi dir="ltr">{number(data.achievements.unlocked)} / {number(data.achievements.total)}</bdi> <span>{t.unlocked}</span></p>
            {data.achievements.next ? <div className={styles.milestone}><span>{t.achievementClose}</span>
              <strong>{achievementText.entries[data.achievements.next.definition.key].name}</strong>
              <div className={styles.progressLabel}><span>{achievementText.progress}</span><bdi dir="ltr">{number(data.achievements.next.progress)} / {number(data.achievements.next.target)}</bdi></div>
              <Track value={data.achievements.next.progress} max={data.achievements.next.target} label={t.achievementClose} /></div>
              : <p className={styles.softNote}>{data.achievements.unlocked === data.achievements.total ? t.achievementsDone : t.achievementsEmpty}</p>}</>}
      </section>
    </div>
  </main>;
}
