"use client";
import { announceStudyChange } from "./live-context";
import { COMPANION_TASK_COMPLETED_EVENT } from "@/features/study-companion/state";
import { studyMessages } from "@/features/study-continuity/motivation";
import { useExperience } from "@/features/study-continuity/experience-provider";
import {
  useCallback,
  useEffect,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import { AppLink as Link, useAppRouter } from "@/components/shell/area";
import { Button } from "@/components/ui/button";
import { LiquidBadge } from "@/features/liquid/badge";
import { LiquidStage } from "@/features/liquid/liquid-stage";
import { formatDuration } from "@/features/focus/logic";
import { subjectShare } from "@/features/focus/statistics-view";
import styles from "./planning.module.css";
import { useLocale } from "@/features/i18n/locale-provider";
import { useCopy } from "@/features/i18n/use-copy";
import { subjectLabel } from "@/features/i18n/phase2";
import { phase3 } from "@/features/i18n/phase3";
import { arabicCount } from "@/features/i18n/plural";
import type { PlanningData } from "./data";
import { mutate } from "./actions";
import { ChallengeRewardToast } from "@/features/challenges/reward-toast";
import { Notice } from "@/components/ui/notice";
import { CityGrowthToast } from "@/features/city/growth-toast";
import { CityCoinsToast } from "@/features/city3d/coins-toast";
import { AiPlannerLauncher } from "@/features/ai-planner/launcher";
import type { CityGrowth } from "@/features/city/receipt";
import type { ChallengeAward } from "@/features/challenges/receipt";
import { AchievementRewardToast } from "@/features/progression/achievement-toast";
import type { AchievementAward } from "@/features/progression/achievement-receipt";
import type { EditorState } from "./editor";
const Editor = dynamic(() => import("./editor").then((module) => module.Editor));
const DeleteDialog = dynamic(() => import("./editor").then((module) => module.DeleteDialog));
import {
  dateAdd,
  dayInZone,
  filterTasks,
  formatDay,
  formatRange,
  formatTime,
  monthMove,
  monthStart,
  occurrences,
  taskDay,
  weekStart,
  type Task,
  type View,
  type Occurrence,
} from "./logic";
import { isolate } from "@/lib/format/bidi";
import { latinDigits } from "@/lib/format/latin";

/** Time studied in each subject, for the drops on the Subjects page. */
export type SubjectStudy = { total: number; seconds: Record<string, number> };
export function Workspace({ data, view, study = null, save = mutate, planner }: {
  data: PlanningData; view: Exclude<View, "home" | "settings">; study?: SubjectStudy | null;
  /** Who saves a change. The public trial keeps it in the browser; everywhere else it is the server. */
  save?: typeof mutate;
  /** Takes the place of the AI planner's button. */
  planner?: ReactNode;
}) {
  const { value: experience } = useExperience();
  const { locale } = useLocale(),
    t = phase3[locale],
    p2 = useCopy(),
    router = useAppRouter();
  const [clock, setClock] = useState(data.now);
  useEffect(() => {
    const update = () => {
      const instant = new Date().toISOString();
      setClock(instant);
      if (dayInZone(instant, data.zone) !== dayInZone(data.now, data.zone)) {
        announceStudyChange();
      }
    };
    const timer = setInterval(update, 60000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, [data.now, data.zone, router]);
  const now = clock > data.now ? clock : data.now;
  const zone = data.zone,
    today = dayInZone(now, zone);
  const [editor, setEditor] = useState<EditorState | null>(null),
    [deleting, setDeleting] = useState<{
      entity: EditorState["entity"];
      id: string;
      weekly: boolean;
    } | null>(null);
  const [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [pending, start] = useTransition();
  const [challengeAwards, setChallengeAwards] = useState<ChallengeAward[]>([]);
  const [achievementAwards, setAchievementAwards] = useState<AchievementAward[]>([]);
  const [cityGrowth, setCityGrowth] = useState<CityGrowth | null>(null);
  const dismissChallengeAwards = useCallback(() => setChallengeAwards([]), []);
  const dismissAchievementAwards = useCallback(() => setAchievementAwards([]), []);
  const dismissCityGrowth = useCallback(() => setCityGrowth(null), []);
  const [cityCoins, setCityCoins] = useState<{ earned: number; balance: number } | null>(null);
  const dismissCityCoins = useCallback(() => { setCityCoins(null); setMessage(""); }, []);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 4500);
    return () => clearTimeout(timer);
  }, [message]);
  const [subjectFilter, setSubjectFilter] = useState(""),
    [priority, setPriority] = useState(""),
    [archived, setArchived] = useState(false);
  const [selected, setSelectedState] = useState({ base: data.selectedDay, day: data.selectedDay });
  const setSelected = (chosen: string) => setSelectedState({ base: data.selectedDay, day: chosen });
  const currentWeek = weekStart(data.selectedDay),
    currentMonth = monthStart(data.selectedDay),
    day = selected.base === data.selectedDay ? selected.day : data.selectedDay;
  const active = data.subjects
    .filter((s) => !s.archived_at)
    .sort(
      (a, b) =>
        a.sort_order - b.sort_order || a.name.localeCompare(b.name, locale),
    );
  const subjectName = (id: string | null) =>
    subjectLabel(
      p2,
      data.subjects.find((s) => s.id === id)?.name || t.noSubject,
    );
  const subjectColor = (id: string | null) =>
    data.subjects.find((s) => s.id === id)?.color || "var(--muted)";
  const number = (n: number) => new Intl.NumberFormat(latinDigits(locale)).format(n);
  function success(text: string) {
    setMessage(text);
    setError("");
    announceStudyChange(true); router.refresh();
  }
  function run(form: FormData) {
    start(async () => {
      try {
        const r = await save(form);
        if (r.error) {
          setError(t[r.error]);
          return;
        }
        success(t.saved);
      } catch {
        setError(t.saveError);
      }
    });
  }
  function complete(task: Task) {
    const f = new FormData();
    f.set("entity", "tasks");
    f.set("action", "complete");
    f.set("id", task.id);
    f.set("completed", String(task.status !== "completed"));
    start(async () => {
      try {
        const r = await save(f);
        if (r.error) setError(t[r.error]);
        else {
          if (task.status !== "completed") window.dispatchEvent(new Event(COMPANION_TASK_COMPLETED_EVENT)); // the companion celebrates
          if (task.status !== "completed" && experience.motivation !== "off") setMessage(studyMessages[locale].task_completed);
          if (r.challengeAwards?.length) setChallengeAwards(r.challengeAwards);
          if (r.achievementAwards?.length) setAchievementAwards(r.achievementAwards);
          if (r.cityGrowth) setCityGrowth(r.cityGrowth);
          if (r.cityCoins) setCityCoins(r.cityCoins);
          setError("");
          announceStudyChange(true); router.refresh();
        }
      } catch {
        setError(t.saveError);
      }
    });
  }
  const minutes = (starts: string, ends: string) => {
    const count = Math.round((Date.parse(ends) - Date.parse(starts)) / 60000);
    return locale === "ar" ? arabicCount(count, { one: "دقيقة واحدة", two: "دقيقتان", few: "دقائق", many: "دقيقة" }) : `${number(count)} ${t.minutes}`;
  };
  const dot = (id: string | null) => <i className={styles.dot} style={{ background: subjectColor(id) }} aria-hidden="true" />;
  const check = (task: Task) => (
    <label className={styles.check}>
      <input
        type="checkbox"
        className="completion-check"
        checked={task.status === "completed"}
        disabled={pending}
        onChange={() => complete(task)}
        aria-label={`${task.status === "completed" ? t.markIncomplete : t.markComplete}: ${isolate(task.title)}`}
      />
    </label>
  );
  const taskRows = (tasks: Task[], compact = false) => (
    <ul className={styles.rows}>
      {tasks.map((task) => (
        <li className={styles.row} data-done={task.status === "completed" || undefined} key={task.id}>
          {check(task)}
          <div className={styles.grow}>
            <button type="button" className={styles.name} onClick={() => setEditor({ entity: "tasks", row: task })}>
              <bdi>{task.title}</bdi>
            </button>
            <p className={styles.meta}>
              {dot(task.subject_id)}
              <span>
                <bdi>{subjectName(task.subject_id)}</bdi> · {t[task.priority]}
                {task.due_at && <> · <bdi>{formatTime(task.due_at, locale, zone)}</bdi></>}
                {task.estimated_minutes ? <> · <bdi>{formatDuration(task.estimated_minutes * 60, locale)}</bdi></> : null}
              </span>
            </p>
          </div>
          {!compact && (
            <button type="button" className="lq-b lq-s" onClick={() => setEditor({ entity: "tasks", row: task })} aria-label={`${t.edit}: ${isolate(task.title)}`}>
              {t.edit}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
  const selectCompanionBlock = (occ: Occurrence) => {
    window.dispatchEvent(new CustomEvent("focusly-agent-selection", { detail: {
      kind: "block", id: occ.block.id, title: occ.block.title, day: dayInZone(occ.starts, zone),
    } }));
    setEditor({ entity: "study_blocks", row: occ.block });
  };
  const sessionRows = (list: Occurrence[], compact = false) =>
    list.length ? (
      <ul className={styles.rows}>
        {list.map((occ) => {
          const { block } = occ, name = block.subject_id ? subjectName(block.subject_id) : block.title;
          const known = data.subjects.find((s) => s.id === block.subject_id)?.name;
          return (
            <li className={styles.row} key={block.id + occ.starts}>
              <bdi className={styles.clock}>{formatTime(occ.starts, locale, zone)}</bdi>
              <div className={styles.grow}>
                <button type="button" className={styles.name} onClick={() => selectCompanionBlock(occ)} aria-label={`${t.editSession}: ${isolate(name)}`}>
                  {dot(block.subject_id)}<bdi>{name}</bdi>
                </button>
                <p className={styles.meta}>
                  <span>
                    {minutes(occ.starts, occ.ends)}
                    {block.subject_id && block.title !== known && block.title !== t.session && <> · <bdi>{block.title}</bdi></>}
                    {block.repeat_weekly && ` · ${t.weekly}`}
                  </span>
                </p>
              </div>
              <div className={styles.rowActions}>
                <button type="button" className={`lq-b lq-s ${compact || dayInZone(occ.starts, zone) !== today ? "" : styles.wideOnly}`} onClick={() => selectCompanionBlock(occ)} aria-label={`${t.edit}: ${isolate(name)}`}>{t.edit}</button>
                {!compact && dayInZone(occ.starts, zone) === today && <Link className="lq-b lq-s" href="/app/focus" aria-label={`${t.begin}: ${isolate(name)}`}>{t.begin}</Link>}
              </div>
            </li>
          );
        })}
      </ul>
    ) : (
      <p className={styles.nothing}>{t.emptyDay}</p>
    );
  const plan = (selectedDay = today) => {
    if (!active.length) {
      setError(t.subjectNeeded);
      return;
    }
    setEditor({ entity: "study_blocks", day: selectedDay });
  };
  const weekDays = Array.from({ length: 7 }, (_, i) => dateAdd(currentWeek, i));
  const weekly = view === "planner" ? occurrences(data.blocks, currentWeek, dateAdd(currentWeek, 6), zone) : [];
  const calendarStart = weekStart(currentMonth);
  /* The sixth week is shown only when the month reaches it. */
  const calendarDays = Array.from({ length: dateAdd(calendarStart, 35).slice(0, 7) === currentMonth.slice(0, 7) ? 42 : 35 }, (_, i) => dateAdd(calendarStart, i));
  const calendarBlocks = view === "calendar" ? occurrences(data.blocks, calendarStart, dateAdd(calendarStart, 41), zone) : [];
  const onDay = (chosen: string) => filterTasks(data.tasks, "all", "", "", today, zone).filter((task) => taskDay(task, zone) === chosen);
  const selectedTasks = onDay(day);
  const selectedBlocks = view === "planner" || view === "calendar" ? occurrences(data.blocks, day, day, zone) : [];
  const filtered = filterTasks(data.tasks, "all", subjectFilter, priority, today, zone).filter((task) => taskDay(task, zone) === day);
  const doneCount = selectedTasks.filter((task) => task.status === "completed").length;
  /** Short weekday names without the Arabic article, as on a wall calendar. */
  const shortDay = (d: string) => {
    const label = formatDay(d, locale, { weekday: "short" });
    return locale === "ar" ? label.replace(/^ال/, "") : label;
  };
  /** Small coloured marks: a round one for a task, a longer one for a study session. */
  const marks = (tasks: Task[], blocks: Occurrence[], most: number) => (
    <span className={styles.marks} aria-hidden="true">
      {[...tasks.map((task) => ({ id: task.subject_id, session: false })), ...blocks.map((occ) => ({ id: occ.block.subject_id, session: true }))]
        .filter((mark, i, all) => all.findIndex((other) => other.id === mark.id && other.session === mark.session) === i)
        .slice(0, most).map((mark, i) => <i key={i} data-session={mark.session || undefined} style={{ background: subjectColor(mark.id) }} />)}
    </span>
  );
  const arrows = (previous: string, next: string) => (
    <>
      <button type="button" className="lq-b lq-i" onClick={() => router.push(previous)} aria-label={t.previous}><Arrow /></button>
      <button type="button" className="lq-b lq-i" onClick={() => router.push(next)} aria-label={t.next}><Arrow forward /></button>
    </>
  );
  return (
    <main id="main" className={`study-main ${styles.page}`}>
      <ChallengeRewardToast awards={challengeAwards} onDismiss={dismissChallengeAwards} />
      <AchievementRewardToast awards={achievementAwards} onDismiss={dismissAchievementAwards} />
      <CityGrowthToast growth={cityGrowth} onDismiss={dismissCityGrowth} />
      <CityCoinsToast coins={cityCoins} message={message} onDismiss={dismissCityCoins} />
      {message && !cityCoins && (
        <Notice>
          <span>{message}</span>
          <Button
            variant="ghost"
            aria-label={t.dismiss}
            onClick={() => setMessage("")}
          >
            ×
          </Button>
        </Notice>
      )}
      {error && (
        <div className={`form-error ${styles.error}`} role="alert">
          <span>{error}</span>
          <button type="button" className="lq-b lq-s" onClick={() => setError("")}>{t.dismiss}</button>
        </div>
      )}

      {view === "tasks" && (
        <>
          <div className={styles.head}>
            <div className={styles.headText}>
              <h1 className={styles.title}>{day === today ? t.today : formatDay(day, locale, { weekday: "long", month: "long", day: "numeric" })}</h1>
              {day === today && <span className="sr-only">{formatDay(day, locale, { dateStyle: "full" })}</span>}
              <p className={styles.sub}>{selectedTasks.length ? t.doneOf(number(doneCount), number(selectedTasks.length)) : t.taskSubtitle}</p>
            </div>
            <LiquidStage className={styles.stage} level={selectedTasks.length ? doneCount / selectedTasks.length : 0} aria-hidden="true" />
            <div className={styles.actions}>
              {day !== today && <Link className="lq-b" href="/app/tasks">{t.backToday}</Link>}
              <button type="button" className="lq-b lq-p" onClick={() => setEditor({ entity: "tasks", day })}>{t.newTask}</button>
            </div>
          </div>
          <div className={styles.filters}>
            <select className="field" aria-label={t.subject} value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
              <option value="">{t.allSubjects}</option>
              {data.subjects.map((s) => (
                <option value={s.id} key={s.id}>
                  {s.archived_at ? `${isolate(subjectLabel(p2, s.name))} (${t.archived})` : subjectLabel(p2, s.name)}
                </option>
              ))}
            </select>
            <select className="field" aria-label={t.priority} value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="">{t.allPriorities}</option>
              {(["low", "medium", "high"] as const).map((p) => <option value={p} key={p}>{t[p]}</option>)}
            </select>
          </div>
          <section className={`${styles.card} ${styles.list}`} aria-label={t.tasks}>
            {filtered.length ? taskRows(filtered) : (
              <div className={styles.empty}>
                <h2>{subjectFilter || priority ? t.noMatches : day === today ? t.noToday : t.noDay}</h2>
                <p>{subjectFilter || priority ? t.tryOther : t.addDayHint}</p>
                {(subjectFilter || priority) && (
                  <button type="button" className="lq-b lq-s" onClick={() => { setPriority(""); setSubjectFilter(""); }}>{t.resetFilters}</button>
                )}
              </div>
            )}
          </section>
        </>
      )}

      {view === "subjects" && (
        <>
          <div className={styles.head}>
            <div className={styles.headText}>
              <h1 className={styles.title}>{archived ? t.archivedTitle : t.subjects}</h1>
              <p className={styles.sub}>{t.subjectSubtitle}</p>
            </div>
            <div className={styles.actions}>
              <button type="button" className="lq-b lq-p" onClick={() => setEditor({ entity: "subjects" })}>{t.addSubject}</button>
            </div>
          </div>
          <ul className={styles.grid}>
            {data.subjects.filter((s) => Boolean(s.archived_at) === archived).map((s) => {
              const seconds = study?.seconds[s.id] ?? 0, share = study ? subjectShare(seconds, study.total) : 0;
              return (
                <li className={`${styles.card} ${styles.subject}`} key={s.id}>
                  <LiquidBadge percent={Math.min(99, share)} tint={s.color} size={58} />
                  <div className={styles.grow}>
                    <h2><bdi>{subjectLabel(p2, s.name)}</bdi></h2>
                    {study && <p className={styles.meta}><span>{seconds >= 60 ? <><bdi>{formatDuration(seconds, locale)}</bdi> · <bdi dir="ltr">{number(share)}%</bdi></> : t.noStudyYet}</span></p>}
                  </div>
                  {archived ? (
                    <button type="button" className="lq-b lq-s" disabled={pending} aria-label={`${t.restore}: ${isolate(subjectLabel(p2, s.name))}`} onClick={() => {
                      const f = new FormData();
                      f.set("entity", "subjects");
                      f.set("action", "restore");
                      f.set("id", s.id);
                      run(f);
                    }}>{t.restore}</button>
                  ) : (
                    <button type="button" className="lq-b lq-s" onClick={() => setEditor({ entity: "subjects", row: s })} aria-label={`${t.edit}: ${isolate(subjectLabel(p2, s.name))}`}>{t.edit}</button>
                  )}
                </li>
              );
            })}
          </ul>
          {!data.subjects.some((s) => Boolean(s.archived_at) === archived) && (
            <div className={`${styles.card} ${styles.empty}`}><p>{archived ? t.noArchived : t.noSubjects}</p></div>
          )}
          <button type="button" className={`lq-b lq-s ${styles.quiet}`} onClick={() => setArchived(!archived)}>{archived ? t.subjects : t.archivedTitle}</button>
        </>
      )}

      {view === "planner" && (
        <>
          <div className={styles.head}>
            <div className={styles.headText}>
              <h1 className={styles.title}>{t.plannerTitle}</h1>
              <p className={styles.sub}>{formatRange(currentWeek, dateAdd(currentWeek, 6), locale)}</p>
            </div>
            <div className={styles.steps}>
              {!weekDays.includes(today) && <button type="button" className="lq-b lq-s" onClick={() => { router.push("/app/planner"); setSelected(today); }}>{t.thisWeek}</button>}
              {arrows(`/app/planner?date=${dateAdd(currentWeek, -7)}`, `/app/planner?date=${dateAdd(currentWeek, 7)}`)}
            </div>
            <div className={styles.actions}>
              {planner ?? <AiPlannerLauncher subjects={data.subjects} weekStart={currentWeek} zone={zone} available={data.aiAvailable === true} />}
              <button type="button" className="lq-b lq-p" onClick={() => plan(day)}>{t.plan}</button>
            </div>
          </div>
          <div className={`lq-seg ${styles.days}`} data-seg="" role="group" aria-label={t.selectDay}>
            <span className="lq-lens" data-lens="" aria-hidden="true" />
            {weekDays.map((d) => {
              const tasks = onDay(d), blocks = weekly.filter((occ) => dayInZone(occ.starts, zone) === d);
              return (
                <button key={d} type="button" data-on={day === d ? "1" : "0"} aria-pressed={day === d} aria-current={d === today ? "date" : undefined}
                  aria-label={`${formatDay(d, locale, { dateStyle: "full" })}: ${number(tasks.length)} ${t.tasks}, ${number(blocks.length)} ${t.planned}`} onClick={() => setSelected(d)}>
                  {shortDay(d)}<b>{number(Number(d.slice(-2)))}</b>{marks(tasks, blocks, 3)}
                </button>
              );
            })}
          </div>
          <div className={styles.two}>
            <section className={styles.card} aria-labelledby="planner-sessions">
              <h2 id="planner-sessions">{t.planned}</h2>
              {sessionRows(selectedBlocks)}
            </section>
            <section className={styles.card} aria-labelledby="planner-tasks">
              <div className={styles.cardHead}>
                <h2 id="planner-tasks">{t.tasks}</h2>
                <Link className="lq-b lq-s" href={`/app/tasks?date=${day}`}>{t.viewDay}</Link>
                <button type="button" className="lq-b lq-s" onClick={() => setEditor({ entity: "tasks", day })}>{t.addTask}</button>
              </div>
              {selectedTasks.length ? taskRows(selectedTasks, true) : <p className={styles.nothing}>{t.noDay}</p>}
            </section>
          </div>
          <p className={styles.foot}>{t.timeZoneHelp} <bdi dir="ltr">({zone})</bdi></p>
        </>
      )}

      {view === "calendar" && (
        <div className={styles.two}>
          <div className={styles.month}>
            <div className={styles.head}>
              <div className={styles.headText}><h1 className={styles.title}>{formatDay(currentMonth, locale, { year: "numeric", month: "long" })}</h1></div>
              <div className={styles.steps}>
                {today.slice(0, 7) !== currentMonth.slice(0, 7) && <button type="button" className="lq-b lq-s" onClick={() => { router.push("/app/calendar"); setSelected(today); }}>{t.thisMonth}</button>}
                {arrows(`/app/calendar?date=${monthMove(currentMonth, -1)}`, `/app/calendar?date=${monthMove(currentMonth, 1)}`)}
              </div>
            </div>
            <div className={styles.calendar}>
              {calendarDays.slice(0, 7).map((d) => <span key={d} className={styles.weekday}>{shortDay(d)}</span>)}
              {calendarDays.map((d) => {
                const tasks = data.tasks.filter((task) => taskDay(task, zone) === d), blocks = calendarBlocks.filter((occ) => dayInZone(occ.starts, zone) === d);
                return (
                  <button key={d} type="button" data-out={d.slice(0, 7) !== currentMonth.slice(0, 7) || undefined} aria-pressed={day === d} aria-current={d === today ? "date" : undefined}
                    aria-label={`${formatDay(d, locale, { dateStyle: "full" })}: ${number(tasks.length)} ${t.tasks}, ${number(blocks.length)} ${t.planned}`} onClick={() => setSelected(d)}>
                    <span>{number(Number(d.slice(-2)))}</span>{marks(tasks, blocks, 3)}
                  </button>
                );
              })}
            </div>
            <p className={styles.legend}>
              <span><span className={styles.marks} aria-hidden="true"><i /></span>{t.calendarTasks}</span>
              <span><span className={styles.marks} aria-hidden="true"><i data-session /></span>{t.calendarBlocks}</span>
            </p>
          </div>
          <section className={styles.card} aria-labelledby="calendar-day">
            <h2 id="calendar-day">{formatDay(day, locale, { weekday: "long", month: "long", day: "numeric" })}</h2>
            <h3>{t.tasksDue}</h3>
            {selectedTasks.length ? taskRows(selectedTasks) : <p className={styles.nothing}>{t.noDay}</p>}
            <h3>{t.planned}</h3>
            {sessionRows(selectedBlocks, true)}
            <button type="button" className={`lq-b ${styles.wide}`} onClick={() => plan(day)}>{t.plan}</button>
          </section>
        </div>
      )}
      {editor && (
        <Editor
          key={editor.entity + (editor.row?.id || "new")}
          editor={editor}
          subjects={data.subjects}
          t={t}
          zone={zone}
          today={today}
          save={save}
          onClose={() => setEditor(null)}
          onSaved={success}
          onDelete={() => {
            if (editor.row) {
              setDeleting({
                entity: editor.entity,
                id: editor.row.id,
                weekly:
                  editor.entity === "study_blocks" && editor.row.repeat_weekly,
              });
              setEditor(null);
            }
          }}
        />
      )}
      {deleting && (
        <DeleteDialog
          {...deleting}
          t={t}
          save={save}
          onClose={() => setDeleting(null)}
          onSaved={success}
        />
      )}
    </main>
  );
}

/** Points back or onward in reading order; the style sheet mirrors it for Arabic. */
function Arrow({ forward = false }: { forward?: boolean }) {
  return <svg className={styles.arrow} data-forward={forward || undefined} viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>;
}
