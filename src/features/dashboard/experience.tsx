"use client";

import { AppLink as Link } from "@/components/shell/area";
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
import { dayCount, minuteCount } from "@/features/i18n/plural";
import { wholeMinutes } from "@/features/focus/statistics-view";
import { city3dCopy } from "@/features/i18n/city3d";
import { achievementCopy } from "@/features/i18n/achievements";
import type { DashboardData } from "./data";
import { BuildingArt } from "@/features/city3d/city2d-art";
import { BUILDINGS } from "@/features/city3d/model";
import { LiquidStage } from "@/features/liquid/liquid-stage";
import styles from "./dashboard.module.css";
import { latinDigits } from "@/lib/format/latin";

/** A glass tube with liquid in it. */
function Track({ value, max, label }: { value: number; max: number; label: string }) {
  return <div className="lq-tube lq-flat" role="progressbar" aria-label={label}
    aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)}>
    <span style={{ inlineSize: `${Math.min(100, Math.max(0, value / max * 100))}%` }} />
  </div>;
}

/** `showAchievements={false}`: the public trial has no achievements page to open. */
export function DashboardExperience({ data, showAchievements = true }: { data: DashboardData; showAchievements?: boolean }) {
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
  /** The days add up to the week above them. */
  const weekMinutes = wholeMinutes(focus?.days.map(day => day.seconds) ?? []);
  const goal = focus ? goalProgress(focus.todaySeconds, data.goal) : null;
  const [choice, setChoice] = useState(0);
  const candidates = data.tasks ? suggestedTasks(data.tasks, data.today, data.zone) : [];
  const suggested = candidates[choice % Math.max(1, candidates.length)];
  const periods = { overdue: t.overdue, today: t.today, upcoming: t.upcoming, completed: t.complete };
  const percent = Math.min(100, Math.round((goal?.ratio ?? 0) * 100));
  const focusLabel = data.activeFocus === "unavailable" ? t.openFocus
    : data.activeFocus === "running" || data.activeFocus === "paused" ? t.returnFocus : t.startFocus;
  // One main action: a session that is already open comes first, then the suggested task, then a free session.
  const suggest = data.activeFocus === null ? suggested : undefined;
  const waiting = (["overdue", "upcoming"] as const).map(period => ({ period, rows: (data.tasks ?? []).filter(task => taskPeriod(task, data.today, data.zone) === period) })).filter(({ rows }) => rows.length);
  const next = data.cityV2?.next ?? null, nextIndex = next ? BUILDINGS.findIndex(row => row.id === next.id) : -1;
  const remaining = !goal ? t.noData : goal.remaining === 0 ? studyMessages[locale].goal_reached : `${formatDuration(goal.remaining, locale)} ${t.remaining}`;

  return <main id="main" className={`study-main ${styles.page}`} dir={locale === "ar" ? "rtl" : "ltr"}>
    <section className={styles.hero} aria-labelledby="dashboard-focus">
      <LiquidStage className={styles.stage} level={goal?.ratio ?? 0} satellites {...(focus ? {
        role: "progressbar", "aria-label": t.dailyGoal, "aria-valuemin": 0, "aria-valuemax": data.goal * 60,
        "aria-valuenow": Math.min(focus.todaySeconds, data.goal * 60), "aria-valuetext": `${number(percent)}% · ${remaining}`,
      } : {})} />
      <div className={styles.now}>
        <h1 className={styles.greeting}><span>{data.name ? t.hello(greeting, data.name) : greeting}</span><span className="sr-only"> · {formatDay(data.today, locale, { dateStyle: "full" })}</span></h1>
        <p id="dashboard-focus" className={styles.today}>
          <strong>{focus ? number(Math.floor(focus.todaySeconds / 60)) : "—"}</strong>
          <span>{focus ? t.ofGoal(number(data.goal)) : t.noData}</span>
        </p>
        {goal?.remaining === 0 && <p className={styles.softNote}>{remaining}</p>}
        <Link className={`lq-b lq-p ${styles.start}`} href={suggest ? `/app/focus?task=${suggest.id}` : "/app/focus"}>{suggest ? <><span>{t.startTask}</span><bdi>{suggest.title}</bdi></> : <span>{focusLabel}</span>}</Link>
        {suggest && candidates.length > 1 && <button type="button" className="lq-b lq-s" onClick={() => setChoice(value => value + 1)}>{t.anotherTask}</button>}
        {suggest ? <p className={styles.softNote}>{periods[taskPeriod(suggest, data.today, data.zone)]} · {t.priority}: {t.priorities[suggest.priority]}
          {suggest.due_at && <> · {t.due} <bdi>{formatTime(suggest.due_at, locale, data.zone)}</bdi></>}
          {typeof suggest.estimated_minutes === "number" && Number.isFinite(suggest.estimated_minutes) && <> · <bdi>{minuteCount(suggest.estimated_minutes, locale)}</bdi></>}</p>
          : focus?.todaySeconds === 0 && <p className={styles.softNote}>{t.focusEmpty}</p>}
      </div>
    </section>

    <div className={styles.cards}>
      <section className={styles.card} aria-labelledby="dashboard-today">
        <div className={styles.sectionHead}><h2 id="dashboard-today">{t.tasks}</h2><Link className="lq-b lq-s" href="/app/tasks">{t.viewAll}</Link></div>
        {!todayTasks ? <p role="status" className={styles.empty}>{t.tasksUnavailable}</p>
          : todayTasks.length === 0 ? <div className={styles.empty}><p>{t.tasksEmpty}</p><Link href="/app/tasks">{t.openTasks}</Link></div>
          : <><ul className={styles.taskList}>{todayTasks.slice(0, 4).map(task => {
            const subject = data.subjects?.find(row => row.id === task.subject_id), done = task.status === "completed";
            return <li key={task.id}>
              <span className={styles.vessel} data-full={done || undefined} aria-hidden="true" />
              <div><bdi className={done ? styles.done : undefined}>{task.title}</bdi>
                {(subject || task.due_at) && <small>{subject && <bdi>{subjectLabel(subjectText, subject.name)}</bdi>}{subject && task.due_at && " · "}{task.due_at && <>{t.due} {formatTime(task.due_at, locale, data.zone)}</>}</small>}</div>
              {done && <span className="sr-only">{t.complete}</span>}
            </li>;
          })}</ul>{todayTasks.length > 4 && <p className={styles.softNote}>{number(todayTasks.length - 4)} {t.tasksMore}</p>}</>}
      </section>

      <section className={styles.card} aria-labelledby="dashboard-week">
        <div className={styles.sectionHead}><h2 id="dashboard-week">{t.week}</h2><Link className="lq-b lq-s" href="/app/statistics" aria-label={t.openStatistics}>{t.details}</Link></div>
        {!focus ? <p role="status" className={styles.empty}>{t.noData}</p> : <>
          <p className={styles.bigNumber}>{duration(focus.weekSeconds)}</p>
          <div className={styles.week} role="list" aria-label={t.week}>{focus.days.map((day, index) => <div key={day.day} role="listitem" aria-label={`${formatDay(day.day, locale, { weekday: "long" })}: ${duration(weekMinutes[index]! > 0 ? weekMinutes[index]! * 60 : Math.min(day.seconds, 59))}`}>
            <span className="lq-tube" aria-hidden="true">{day.seconds > 0 && <span style={{ blockSize: `${Math.max(8, Math.min(100, day.seconds / Math.max(3600, ...focus.days.map(item => item.seconds)) * 100))}%` }} />}</span>
            <small aria-hidden="true">{formatDay(day.day, locale, { weekday: "narrow" })}</small>
          </div>)}</div>
          <p className={styles.softNote}>{focus.weekSeconds === 0 ? t.weekEmpty : <>{t.studyDays}: {number(focus.studyDays)} · {t.streak}: {dayCount(focus.streak, locale)}</>}</p>
        </>}
      </section>

      <section className={styles.card} aria-labelledby="dashboard-city">
        <div className={styles.sectionHead}><h2 id="dashboard-city">{t.city}</h2><Link className="lq-b lq-s" href="/app/city">{t.openCity}</Link></div>
        {data.cityV2 ? <>
          {next && <Link href="/app/city" className={styles.scene} aria-label={t.openCity}><BuildingArt k={nextIndex} floors={next.floors} upgrades={0} /></Link>}
          <p className={styles.softNote}>{next ? cityText.home.next(cityText.names[next.id], next.floors, next.need) : cityText.plan.allComplete}</p>
          <Track value={data.cityV2.floors} max={data.cityV2.totalFloors} label={t.city} />
          <p className={styles.softNote}><bdi dir="ltr">{number(data.cityV2.floors)} / {number(data.cityV2.totalFloors)}</bdi> {cityText.home.floors} · {cityText.home.buildings(data.cityV2.completed, data.cityV2.others)}</p>
        </> : !data.city ? <p role="status" className={styles.empty}>{t.cityUnavailable}</p> : <>
          <p className={styles.bigNumber}><bdi dir="ltr">{number(data.city.completedLevels)} / {number(data.city.totalLevels)}</bdi> <small>{t.levels}</small></p>
          <Track value={data.city.completedLevels} max={data.city.totalLevels} label={t.city} />
          <p className={styles.softNote}>{data.city.completedLevels === data.city.totalLevels ? t.cityDone
            : data.city.built === 0 ? t.cityEmpty : `${number(data.city.built)} / ${number(data.city.totalBuildings)} ${t.buildings}`}</p>
        </>}
      </section>
    </div>

    <div className={styles.rest}>
      {waiting.length > 0 && <section className={styles.card} aria-labelledby="dashboard-next">
        <h2 id="dashboard-next">{t.otherTasks}</h2>
        {waiting.map(({ period, rows }) => <details key={period} className={styles.details}><summary>{periods[period]} · {number(rows.length)}</summary>
          <ul className={styles.taskList}>{rows.map(task => <li key={task.id}><Link href={`/app/focus?task=${task.id}`}><bdi>{task.title}</bdi></Link>
            <small><bdi>{formatDay(task.task_date, locale)}</bdi></small></li>)}</ul></details>)}
      </section>}

      {showAchievements && <section className={styles.card} aria-labelledby="dashboard-achievements">
        <div className={styles.sectionHead}><h2 id="dashboard-achievements">{t.achievements}</h2><Link className="lq-b lq-s" href="/app/achievements" aria-label={t.openAchievements}>{t.details}</Link></div>
        {!data.achievements ? <p role="status" className={styles.empty}>{t.achievementsUnavailable}</p>
          : <><p className={styles.bigNumber}><bdi dir="ltr">{number(data.achievements.unlocked)} / {number(data.achievements.total)}</bdi> <small>{t.unlocked}</small></p>
            {data.achievements.next ? <div className={styles.milestone}><span className={styles.softNote}>{t.achievementClose}</span>
              <div className={styles.progressLabel}><span>{achievementText.entries[data.achievements.next.definition.key].name}</span><bdi dir="ltr">{number(data.achievements.next.progress)} / {number(data.achievements.next.target)}</bdi></div>
              <Track value={data.achievements.next.progress} max={data.achievements.next.target} label={t.achievementClose} /></div>
              : <p className={styles.softNote}>{data.achievements.unlocked === data.achievements.total ? t.achievementsDone : t.achievementsEmpty}</p>}</>}
      </section>}
    </div>
  </main>;
}
