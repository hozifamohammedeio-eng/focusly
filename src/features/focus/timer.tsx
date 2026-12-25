"use client";

import { newId } from "@/lib/new-id";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { AppLink as Link, useAppHref, useAppRouter, useArea } from "@/components/shell/area";

import {
  Button,
  ButtonLink,
} from "@/components/ui/button";

import { Dialog } from "@/components/ui/dialog";
import { LiquidStage } from "@/features/liquid/liquid-stage";

import {
  useLocale,
} from "@/features/i18n/locale-provider";

import { useCopy } from "@/features/i18n/use-copy";
import { subjectLabel } from "@/features/i18n/phase2";
import { phase4 } from "@/features/i18n/phase4";
import { phase3 } from "@/features/i18n/phase3";

import type { Database } from "@/types/database";

import type {
  Subject,
  Task,
} from "@/features/planning/logic";

import { focusAction } from "./actions";
import { ChallengeRewardToast } from "@/features/challenges/reward-toast";
import { CityGrowthToast } from "@/features/city/growth-toast";
import type { CityGrowth } from "@/features/city/receipt";
import { LivingCityPreview } from "@/features/city/living-preview";
import { PART_STORAGE_KEY, type ConstructionState, type ConstructionAward } from "@/features/city/construction";
import type { ChallengeAward } from "@/features/challenges/receipt";
import { AchievementRewardToast } from "@/features/progression/achievement-toast";
import type { AchievementAward } from "@/features/progression/achievement-receipt";

import {
  elapsedSeconds,
  remainingSeconds,
  timerDigits,
  formatDuration,
  focusPresets,
  stepMinutes,
  type FocusSession,
  type Progress,
} from "./logic";

import { Notice } from "@/components/ui/notice";
import { GoalCard } from "./progress-ui";
import { CompletionMoment } from "./completion-card";
import { announceStudyChange } from "@/features/planning/live-context";
import { ReflectionEditor, ResumeNote } from "@/features/study-continuity/reflections";
import { resumeRow, type Reflection } from "@/features/study-continuity/model";
import { studyMessageText, type StudyMessage } from "@/features/study-continuity/motivation";
import { FocusTaskPicker } from "./task-picker";
import { completionAlreadyShowsCityGrowth, isNewCompletion } from "./completion";

import { FocusBuilding, FocusNote, FocusOutcome, FocusPlan, chosenBuilding, type BuildingChoice } from "@/features/city3d/focus-plan";
import type { CityV2Read } from "@/features/city3d/state";
import type { BuildingId } from "@/features/city3d/model";
import { city3dCopy } from "@/features/i18n/city3d";

import styles from "./timer.module.css";

type BreakState = {
  kind: "short" | "long";
  state: "running" | "paused";
  remaining: number;
  total: number;
  anchor: number;
};

type SessionMode =
  | "countdown"
  | "stopwatch";

export function FocusTimer({
  userId,
  settings,
  subjects,
  tasks,
  progress,
  goal,
  initialTask,
  initialSubject,
  reflections = null,
  construction = null,
  cityV2 = null,
  initialBuilding = null,
  act = focusAction,
  clock = Date.now,
  speed = 1,
  liveTools = null,
  reflect = true,
}: {
  userId: string;
  settings:
    Database["public"]["Tables"]["user_settings"]["Row"];
  subjects: Subject[];
  tasks: Task[];
  progress: Progress;
  goal: number;
  initialTask?: string | undefined;
  initialSubject?: string | undefined;
  reflections?: Reflection[] | null;
  construction?: ConstructionState | null;
  /** Living City 3D. null = the flag is off: nothing below it renders and nothing extra is sent. */
  cityV2?: CityV2Read | null;
  initialBuilding?: BuildingId | null;
  /** Who answers the timer. The public trial answers in the browser; everywhere else it is the server. */
  act?: typeof focusAction;
  /** The trial's clock and how many times faster than real time it runs. Both must be left out in the app. */
  clock?: () => number;
  speed?: number;
  /** Extra controls under Pause and End while a session is on. */
  liveTools?: ReactNode;
  /** false = no note after the session: there is nowhere to save it. */
  reflect?: boolean;
}) {
  const { locale } =
    useLocale();

  const t =
    phase4[locale];

  const p2 =
    useCopy();

  const router =
    useAppRouter();
  const appHref = useAppHref();
  const { trial } = useArea();
  const [challengeAwards, setChallengeAwards] = useState<ChallengeAward[]>([]);
  const [achievementAwards, setAchievementAwards] = useState<AchievementAward[]>([]);
  const [city, setCity] = useState(cityV2), [cityProp, setCityProp] = useState(cityV2);
  if (cityProp !== cityV2) { setCityProp(cityV2); setCity(cityV2); }
  const [buildingChoice, setBuildingChoice] = useState<BuildingChoice>(initialBuilding);
  const [recovered, setRecovered] = useState(0);
  useEffect(() => {
    if (!recovered) return;
    const timer = window.setTimeout(() => setRecovered(0), 6000);
    return () => window.clearTimeout(timer);
  }, [recovered]);
  const [cityGrowth, setCityGrowth] = useState<CityGrowth | null>(null);
  const [completion, setCompletion] = useState<{ id: string; message: number; xp: number | null; growth: CityGrowth | null; part: ConstructionAward | null; studyMessage: StudyMessage; text: string } | null>(null);
  const celebrated = useRef(new Set<string>());
  const dismissChallengeAwards = useCallback(() => setChallengeAwards([]), []);
  const dismissAchievementAwards = useCallback(() => setAchievementAwards([]), []);
  const dismissCityGrowth = useCallback(() => setCityGrowth(null), []);

  const [
    session,
    setSession,
  ] =
    useState<FocusSession | null>(
      null,
    );

  const [
    loaded,
    setLoaded,
  ] = useState(false);

  const [
    pending,
    setPending,
  ] = useState(false);

  const [
    error,
    setError,
  ] = useState(false);

  const [
    now,
    setNow,
  ] = useState(0);

  const [
    clockOffset,
    setClockOffset,
  ] = useState(0);

  const [
    confirm,
    setConfirm,
  ] = useState(false);

  const [
    mode,
    setMode,
  ] =
    useState<SessionMode>(
      "countdown",
    );

  const [
    minutes,
    setMinutes,
  ] = useState(
    settings.focus_minutes,
  );

  // "Custom" stays chosen while its number happens to equal a preset. A saved length outside the presets starts there.
  const [custom, setCustom] = useState(!focusPresets.includes(settings.focus_minutes));
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [
    subject,
    setSubject,
  ] = useState(tasks.find(item => item.id === initialTask)?.subject_id ?? initialSubject ?? "");

  const [
    task,
    setTask,
  ] = useState(initialTask ?? "");

  const [
    rest,
    setRest,
  ] =
    useState<BreakState | null>(
      null,
    );

  const current =
    useRef<FocusSession | null>(
      null,
    );

  const processedIntent = useRef(`${initialTask ?? ""}:${initialSubject ?? ""}`);
  useEffect(() => {
    const intent = `${initialTask ?? ""}:${initialSubject ?? ""}`;
    if (intent === processedIntent.current) return;
    processedIntent.current = intent;
    if (current.current && ["running", "paused"].includes(current.current.timer_state ?? "")) return;
    const selected = tasks.find(item => item.id === initialTask && item.status !== "completed");
    const timer = setTimeout(() => {
      setTask(selected?.id ?? "");
      setSubject(selected?.subject_id ?? initialSubject ?? "");
    }, 0);
    return () => clearTimeout(timer);
  }, [initialTask, initialSubject, tasks]);

  const busy =
    useRef(false);

  const offset =
    useRef(0);

  const attempted =
    useRef("");

  // Raised by "start a new session". A recovery that was already on its way then belongs to the old session.
  const generation =
    useRef(0);

  const startId =
    useRef("");

  const channel =
    useRef<BroadcastChannel | null>(
      null,
    );

  const sync =
    useCallback(
      async (
        action: string,
        values:
          Record<string, string> = {},
      ) => {
        if (busy.current) {
          return;
        }
        if (!navigator.onLine) { setError(true); return; }

        busy.current = true;
        const asked = generation.current;

        setPending(true);
        setError(false);

        const f =
          new FormData();

        f.set(
          "action",
          action,
        );

        if (current.current) {
          f.set(
            "id",
            current.current.id,
          );

          f.set(
            "revision",
            current.current.updated_at,
          );
        }

        Object.entries(
          values,
        ).forEach(
          ([key, value]) => {
            f.set(
              key,
              value,
            );
          },
        );

        try {
          const result =
            await act(f);

          if (
            "error" in result
          ) {
            setError(true);
            return;
          }

          const stale = asked !== generation.current;
          const newlyCompleted =
            result.session
              ?.completed &&
            !current.current
              ?.completed;
          if (result.construction !== undefined) window.dispatchEvent(new CustomEvent("focusly-construction-state", { detail: result.construction }));
          if (result.cityPart) {
            try { sessionStorage.setItem(PART_STORAGE_KEY, JSON.stringify(result.cityPart)); } catch { /* Optional celebration hint. */ }
          }
          if (isNewCompletion(action, current.current, result.session) && result.session && !celebrated.current.has(result.session.id)) {
            const id = result.session.id;
            celebrated.current.add(id);
            const message = 0;
            let text = studyMessageText(result.studyMessage ?? "session_completed", locale);
            let alreadySeen = false;
            try {
              const key = trial ? "focusly-demo-completion" : `focusly-completion:${userId}`;
              const saved = JSON.parse(sessionStorage.getItem(key) ?? "null") as { id?: string; text?: string } | null;
              alreadySeen = saved?.id === id;
              text = studyMessageText(result.studyMessage ?? "session_completed", locale, saved?.text);
              sessionStorage.setItem(key, JSON.stringify({ id, text }));
            } catch { /* Storage is optional; the in-memory guard still applies. */ }
            if (!alreadySeen) setCompletion({ id, message, xp: result.focusXp ?? null, growth: result.cityGrowth ?? null, part: result.cityPart ?? null, studyMessage: result.studyMessage ?? "session_completed", text });
          }
          if (result.cityV2) setCity(result.cityV2);
          if (result.recoveredRewards) { setRecovered(result.recoveredRewards); router.refresh(); }
          if (result.challengeAwards?.length) setChallengeAwards(result.challengeAwards);
          if (result.achievementAwards?.length) setAchievementAwards(result.achievementAwards);
          if (result.cityGrowth) setCityGrowth(result.cityGrowth);

          offset.current =
            Date.parse(
              result.serverNow,
            ) -
            clock();

          setClockOffset(
            offset.current,
          );

          setNow(
            clock() +
              offset.current,
          );

          if (stale) return;

          current.current =
            result.session;

          setSession(
            result.session,
          );

          setLoaded(true);
          window.dispatchEvent(new CustomEvent("focusly-focus-state", { detail: result.session?.timer_state ?? null }));
          if (action !== "recover") announceStudyChange(!!newlyCompleted);

          if (
            action !==
            "recover"
          ) {
            channel.current
              ?.postMessage(
                "changed",
              );
          }

          if (
            newlyCompleted
          ) {
            channel.current
              ?.postMessage(
                "completed",
              );

            router.refresh();
          }
        } catch {
          setError(true);
        } finally {
          busy.current =
            false;

          setPending(false);
        }
      },
      [router, userId, locale, act, clock, trial],
    );

  useEffect(() => {
    const recover = () => {
      if (
        document.visibilityState ===
        "visible"
      ) {
        void sync(
          "recover",
        );
      }
    };

    const initial =
      setTimeout(
        () => {
          void sync(
            "recover",
          );
        },
        0,
      );

    window.addEventListener(
      "focus",
      recover,
    );
    window.addEventListener("online", recover);

    document.addEventListener(
      "visibilitychange",
      recover,
    );

    if (
      "BroadcastChannel" in
      window
    ) {
      channel.current =
        new BroadcastChannel(
          "focusly:timer:" +
            userId,
        );

      channel.current.onmessage =
        () => {
          void sync(
            "recover",
          );
        };
    }

    return () => {
      clearTimeout(
        initial,
      );

      window.removeEventListener(
        "focus",
        recover,
      );
      window.removeEventListener("online", recover);

      document.removeEventListener(
        "visibilitychange",
        recover,
      );

      channel.current
        ?.close();
    };
  }, [
    sync,
    userId,
  ]);

  const ticking =
    session?.timer_state ===
      "running" ||
    rest?.state ===
      "running";

  const active =
    session?.timer_state ===
      "running" ||
    session?.timer_state ===
      "paused";

  useEffect(() => {
    if (
      session?.timer_state ===
        "running" &&
      session.planned_seconds !==
        null &&
      loaded &&
      !pending &&
      !error &&
      attempted.current !==
        session.id
    ) {
      const delay =
        remainingSeconds(
          session,
          clock() +
            offset.current,
        ) * 1000 / speed;

      const finish =
        setTimeout(
          () => {
            attempted.current =
              session.id;

            void sync(
              "finish",
            );
          },
          delay,
        );

      return () => {
        clearTimeout(
          finish,
        );
      };
    }
  }, [
    session,
    loaded,
    pending,
    error,
    sync,
    clock,
    speed,
  ]);

  const name = (
    id: string | null,
  ) =>
    subjectLabel(
      p2,
      subjects.find(
        (item) =>
          item.id === id,
      )?.name ??
        t.general,
    );

  const reset = () => {
    generation.current += 1;
    current.current =
      null;

    setSettingsOpen(false);
    setSession(null);
    setRest(null);

    startId.current = "";
    attempted.current =
      "";
  };

  function startBreak(
    kind:
      | "short"
      | "long",
  ) {
    const anchor =
      clock() +
      offset.current;

    const total =
      (kind === "short"
        ? settings.short_break_minutes
        : settings.long_break_minutes) *
      60;

    setNow(anchor);

    setRest({
      kind,
      state: "running",
      remaining: total,
      total,
      anchor,
    });
  }

  const availableTasks =
    tasks.filter(
      (item) =>
        item.status !==
          "completed",
    );

  const immersive =
    active ||
    Boolean(rest);

  return (
    <main
      id="main"
      data-focus-live={immersive || undefined}
      className={`study-main focus-page ${styles.page}`}
    >
      <ChallengeRewardToast awards={challengeAwards} onDismiss={dismissChallengeAwards} />
      <AchievementRewardToast awards={achievementAwards} onDismiss={dismissAchievementAwards} />
      <CityGrowthToast growth={cityGrowth} onDismiss={dismissCityGrowth} suppressAnnouncement={completionAlreadyShowsCityGrowth(completion, cityGrowth)} />
      {recovered > 0 && city && <Notice><p>{city3dCopy[locale].recovered(recovered)}</p></Notice>}
      {session?.timer_state === "paused" && <ResumeNote rows={reflections} taskId={session.task_id} subjectId={session.subject_id} />}
      {/* The drop is the page's title for the eye; the words stay for screen readers. */}
      <header className="sr-only">
        <h1>{t.focusTitle}</h1>
        <p>{t.focusSubtitle}</p>
      </header>

      {error ? (
        <div
          className={
            styles.errorCard
          }
          role="alert"
        >
          <p>
            {t.error}
          </p>

          <Button
            className={
              styles.retryButton
            }
            onClick={() => {
              attempted.current =
                "";

              void sync(
                "recover",
              );
            }}
          >
            {t.retry}
          </Button>
        </div>
      ) : null}

      <TimerClock
        initialNow={now}
        offset={clockOffset}
        ticking={ticking}
        clock={clock}
        every={speed > 1 ? 100 : 1000}
      >
        {(serverNow) => {
          const elapsed =
            session
              ? elapsedSeconds(
                  session,
                  serverNow,
                )
              : 0;

          const openSession =
            session
              ?.planned_seconds ===
            null;

          const left =
            session
              ? openSession
                ? elapsed
                : remainingSeconds(
                    session,
                    serverNow,
                  )
              : mode ===
                  "stopwatch"
                ? 0
                : minutes *
                  60;

          const breakLeft =
            rest
              ? Math.max(
                  0,
                  rest.remaining -
                    (rest.state ===
                    "running"
                      ? Math.floor(
                          (serverNow -
                            rest.anchor) /
                            1000,
                        )
                      : 0),
                )
              : 0;

          if (!loaded) {
            return (
              <div className={styles.loading} role="status">
                <LiquidStage className={styles.dial} level={0} aria-hidden="true" />
                <p className={styles.status}>{t.recovering}</p>
              </div>
            );
          }

          if (rest) {
            const breakProgress =
              rest.total > 0
                ? breakLeft /
                  rest.total
                : 0;

            return (
              <section className={styles.live}>
                <p className={styles.liveLabel}>{t[rest.kind]}</p>

                <FocusDial
                  value={timerDigits(breakLeft)}
                  progress={breakProgress}
                  title={breakLeft === 0 ? t.breakDone : rest.state === "paused" ? t.paused : t.breakTitle}
                  status={breakLeft === 0 ? t.breakDone : rest.state === "paused" ? t.paused : t.breakHint}
                  ariaLabel={t[rest.kind]}
                  running={rest.state === "running" && breakLeft > 0}
                />

                <p className={styles.helper}>{t.breakHint}</p>

                <div className={styles.actions}>
                  {breakLeft > 0 ? (
                    <Button
                      className={styles.main}
                      onClick={() => {
                        const anchor = clock() + clockOffset;

                        setNow(anchor);

                        setRest({
                          ...rest,
                          state: rest.state === "running" ? "paused" : "running",
                          remaining: breakLeft,
                          anchor,
                        });
                      }}
                    >
                      {rest.state === "running" ? t.pause : t.resume}
                    </Button>
                  ) : null}

                  <Button variant={breakLeft > 0 ? "secondary" : "primary"} onClick={reset}>
                    {breakLeft > 0 ? t.skip : t.another}
                  </Button>
                </div>

                <Link href="/app" className={styles.leave}>{t.dashboard}</Link>
              </section>
            );
          }

          if (
            active &&
            session
          ) {
            const taskLabel =
              session.task_id
                ? tasks.find(
                    (item) =>
                      item.id ===
                      session.task_id,
                  )?.title ??
                  ""
                : "";

            const progressValue =
              openSession ||
              !session.planned_seconds
                ? null
                : left /
                  session.planned_seconds;

            const paused = session.timer_state === "paused";

            return (
              <> <section className={styles.live}>
                <p className={styles.liveLabel}>
                  {openSession
                    ? locale === "ar" ? "دراسة مفتوحة" : "Open study"
                    : locale === "ar" ? "جلسة تركيز" : "Focus session"}
                </p>

                <FocusDial
                  value={openSession ? stopwatchDigits(left) : timerDigits(left)}
                  progress={progressValue}
                  title={paused ? t.paused : taskLabel || name(session.subject_id)}
                  {...(paused || taskLabel ? { subject: name(session.subject_id) } : {})}
                  task={paused ? taskLabel : ""}
                  status={paused ? t.paused : t.running}
                  ariaLabel={t.focus}
                  running={!paused}
                />

                {openSession ? (
                  <p className={styles.helper}>
                    {locale === "ar"
                      ? "يزيد الوقت من الصفر، وتستمر الجلسة حتى تنهيها."
                      : "Time counts up from zero and keeps running until you end the session."}
                  </p>
                ) : null}

                {city && <FocusBuilding locale={locale} read={city} sessionId={session.id} />}

                <div className={styles.actions}>
                  <Button
                    disabled={pending}
                    className={styles.main}
                    onClick={() => void sync(paused ? "resume" : "pause")}
                  >
                    {pending ? t.saving : paused ? t.resume : t.pause}
                  </Button>

                  <Button variant="secondary" disabled={pending} onClick={() => setConfirm(true)}>
                    {t.end}
                  </Button>
                </div>
                {liveTools}

                <Link href="/app" className={styles.leave}>{t.dashboard}</Link>
              </section><LivingCityPreview initial={construction} session={session} elapsed={elapsed} /></>
            );
          }

          if (session) {
            return (
              <section className={styles.result}>
                <LiquidStage className={styles.resultStage} level={session.completed ? 1 : 0.06} crystal={session.completed} aria-hidden="true" />

                <div className={styles.resultBody}>
                  <div className={styles.resultHead}>
                    <h2 className={styles.resultTitle} role="status">
                      {session.completed ? t.complete : t.discarded}
                    </h2>

                    <p>
                      {session.completed
                        ? <>{formatDuration(session.duration_seconds, locale)} · <bdi>{name(session.subject_id)}</bdi> · {t.synced}</>
                        : t.discardHint}
                    </p>
                  </div>

                  {session.completed ? (
                    <>
                      {completion?.id === session.id && <CompletionMoment key={`moment-${session.id}`} locale={locale} message={completion.message} xp={completion.xp} growth={completion.growth} part={completion.part} studyMessage={completion.studyMessage} text={completion.text}>
                        {city && <FocusOutcome locale={locale} read={city} sessionId={session.id} pending={pending} onRetry={() => void sync("recover")} />}
                      </CompletionMoment>}
                      {city && completion?.id !== session.id && <FocusOutcome locale={locale} read={city} sessionId={session.id} pending={pending} onRetry={() => void sync("recover")} />}
                      <LivingCityPreview initial={construction} session={session} elapsed={elapsed} />
                    </>
                  ) : null}

                  <div className={styles.actions}>
                    {session.completed ? <>
                      <Button onClick={() => startBreak("short")}>{t.break}</Button>
                      <Button variant="secondary" onClick={() => startBreak("long")}>{t.long}</Button>
                    </> : null}
                    <Button variant={session.completed ? "secondary" : "primary"} onClick={reset}>{t.another}</Button>
                    <ButtonLink href={appHref("/app")} variant="ghost">{t.dashboard}</ButtonLink>
                  </div>

                  {session.completed ? <>
                    {reflect && <ReflectionEditor key={`reflection-${session.id}`} sessionId={session.id} open />}
                    <GoalCard progress={progress} goal={goal} />
                  </> : null}
                </div>
              </section>
            );
          }

          const previewValue =
            mode ===
            "stopwatch"
              ? "00:00:00"
              : timerDigits(
                  minutes *
                    60,
                );

          const picked = [subject ? name(subject) : "", availableTasks.find((item) => item.id === task)?.title ?? ""].filter(Boolean);
          const lastNote = resumeRow(reflections, task || null, subject || null)?.note;

          return (
            <section className={styles.setup} data-custom={(mode === "countdown" && custom) || undefined}>
              <div className={`lq-seg ${styles.modes}`} data-seg="" role="group" aria-label={locale === "ar" ? "نوع الجلسة" : "Session type"}>
                <span className="lq-lens" data-lens="" aria-hidden="true" />
                <button type="button" data-on={mode === "countdown" ? "1" : "0"} aria-pressed={mode === "countdown"} onClick={() => setMode("countdown")}>
                  {locale === "ar" ? "بومودورو" : "Pomodoro"}
                </button>
                <button type="button" data-on={mode === "stopwatch" ? "1" : "0"} aria-pressed={mode === "stopwatch"} onClick={() => setMode("stopwatch")}>
                  {locale === "ar" ? "دراسة مفتوحة" : "Open study"}
                </button>
              </div>

              <FocusDial
                value={previewValue}
                progress={mode === "countdown" ? 1 : null}
                status={locale === "ar" ? "جاهز للتركيز" : "Ready to focus"}
                ariaLabel={t.focus}
                caption={false}
                satellites
              />

              <form
                className={styles.form}
                onSubmit={(event) => {
                  event.preventDefault();

                  if (!startId.current) {
                    startId.current = newId();
                  }

                  void sync("start", {
                    id: startId.current,
                    minutes: mode === "stopwatch" ? "0" : String(minutes),
                    subject,
                    task,
                    ...(city?.kind === "v2" ? { building: chosenBuilding(city.state, buildingChoice) ?? "" } : {}),
                  });
                }}
              >
                {mode === "countdown" ? (
                  <>
                    <div className={`lq-seg ${styles.presets}`} data-seg="" role="group" aria-label={locale === "ar" ? "مدة الجلسة" : "Session duration"}>
                      <span className="lq-lens" data-lens="" aria-hidden="true" />
                      {focusPresets.map((value) => (
                        <button key={value} type="button" data-on={!custom && minutes === value ? "1" : "0"} aria-pressed={!custom && minutes === value} onClick={() => { setCustom(false); setMinutes(value); }}>
                          <strong>{value}</strong>
                          <span>{locale === "ar" ? "د" : "min"}</span>
                        </button>
                      ))}
                      <button type="button" data-on={custom ? "1" : "0"} aria-pressed={custom} onClick={() => setCustom(true)}>
                        {locale === "ar" ? "مخصصة" : "Custom"}
                      </button>
                    </div>
                    {custom ? <DurationStepper minutes={minutes} onChange={setMinutes} locale={locale} /> : null}
                  </>
                ) : (
                  <p className={styles.openInfo}>
                    {locale === "ar"
                      ? "يبدأ العدّاد من الصفر، ويُحفظ وقتك الفعلي عند إنهاء الجلسة."
                      : "The clock starts from zero. Your actual study time is saved when you finish."}
                  </p>
                )}

                <Button type="submit" disabled={pending} className={styles.wide}>
                  {pending ? t.saving : locale === "ar" ? "ابدأ التركيز" : "Start focus"}
                </Button>

                {city && <FocusNote locale={locale} read={city} choice={buildingChoice} minutes={mode === "stopwatch" ? null : minutes} />}

                <button type="button" className={styles.summary} aria-haspopup="dialog" onClick={() => setSettingsOpen(true)}>
                  <span className={styles.summaryText}>
                    <small dir={lastNote ? "auto" : undefined}>{lastNote ? <>{locale === "ar" ? "توقفت عند: " : "You stopped at: "}<bdi>{lastNote}</bdi></> : locale === "ar" ? "ستدرس" : "You'll study"}</small>
                    <span>{picked.length ? picked.map((part, index) => <span key={index}>{index > 0 && " · "}<bdi>{part}</bdi></span>) : locale === "ar" ? "جلسة عامة" : "General session"}</span>
                  </span>
                  <span className={styles.change}>
                    {locale === "ar" ? "تغيير" : "Change"}
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 6l6 6-6 6" /></svg>
                  </span>
                </button>
              </form>
            </section>
          );
        }}
      </TimerClock>

      {settingsOpen && loaded && !session && !rest ? (
        <Dialog title={locale === "ar" ? "إعدادات الجلسة" : "Session settings"} closeLabel={phase3[locale].close} onClose={() => setSettingsOpen(false)}>
          <div className={styles.fields}>
            <label className={styles.selectLabel}>
              <span>{t.subject}</span>

              <select
                className="field"
                value={subject}
                onChange={(event) => {
                  setSubject(event.target.value);
                  setTask("");
                }}
              >
                <option value="">{t.general}</option>

                {subjects
                  .filter((item) => !item.archived_at)
                  .map((item) => (
                    <option value={item.id} key={item.id}>
                      {name(item.id)}
                    </option>
                  ))}
              </select>
            </label>

            <FocusTaskPicker
              tasks={tasks} today={progress.today} zone={progress.zone} locale={locale}
              value={task} onChange={setTask} subject={subject}
              labels={{ linked: t.linkedTask, noTask: t.noTask, hint: t.taskHintToday, empty: t.noTasksToday }}
              labelClassName={styles.selectLabel} hintClassName={styles.fieldHint}
            />

            {city && <FocusPlan locale={locale} read={city} choice={buildingChoice} onChoice={setBuildingChoice} minutes={mode === "stopwatch" ? null : minutes} disabled={pending} />}

            <ResumeNote rows={reflections} taskId={task || null} subjectId={subject || null} />

            <Button className={styles.wide} onClick={() => setSettingsOpen(false)}>{locale === "ar" ? "تم" : "Done"}</Button>
          </div>
        </Dialog>
      ) : null}

      {confirm ? (
        <Dialog
          title={
            t.endTitle
          }
          closeLabel={
            phase3[locale]
              .close
          }
          busy={
            pending
          }
          onClose={() =>
            setConfirm(
              false,
            )
          }
        >
          <p className="muted">
            {t.endHint}
          </p>

          <div className={styles.actions}>
            <Button className={styles.grow} onClick={() => setConfirm(false)}>
              {t.cancel}
            </Button>

            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => {
                setConfirm(false);
                void sync("finish");
              }}
            >
              {t.confirmEnd}
            </Button>
          </div>
        </Dialog>
      ) : null}
    </main>
  );
}


/** Any whole number of minutes from 5 to 180 can be typed; the buttons and the arrow keys move in fives. */
export function DurationStepper({ minutes, onChange, locale }: { minutes: number; onChange: (minutes: number) => void; locale: "ar" | "en" }) {
  const input = useRef<HTMLInputElement>(null);
  const ar = locale === "ar";
  const step = (direction: 1 | -1) => {
    input.current?.setCustomValidity("");
    onChange(stepMinutes(minutes, direction));
  };
  const sign = (path: string) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d={path} /></svg>;
  return (
    <div className={styles.stepper}>
      <button type="button" className="lq-b lq-i" aria-disabled={minutes <= 5} aria-label={ar ? "أقل بخمس دقائق" : "5 minutes less"} onClick={() => step(-1)}>{sign("M6 12h12")}</button>
      <span className={styles.stepValue}>
        <input
          ref={input} name="duration" type="number" inputMode="numeric" min={5} max={180} step={1} required
          aria-label={ar ? "مدة الجلسة بالدقائق، من 5 إلى 180" : "Session length in minutes, from 5 to 180"}
          value={minutes || ""}
          onChange={(event) => onChange(Number(event.target.value))}
          onInvalid={(event) => event.currentTarget.setCustomValidity(ar ? "اكتب مدة من 5 إلى 180 دقيقة." : "Enter a duration from 5 to 180 minutes.")}
          onInput={(event) => event.currentTarget.setCustomValidity("")}
          onKeyDown={(event) => {
            if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
            event.preventDefault();
            step(event.key === "ArrowUp" ? 1 : -1);
          }}
        />
        <span aria-hidden="true">{ar ? "دقيقة" : "min"}</span>
      </span>
      <button type="button" className="lq-b lq-i" aria-disabled={minutes >= 180} aria-label={ar ? "أكثر بخمس دقائق" : "5 minutes more"} onClick={() => step(1)}>{sign("M6 12h12M12 6v12")}</button>
    </div>
  );
}

/** Fill level for a fixed timer: empty at the start, full at completion (progress is the REMAINING fraction). */
export function orbFill(progress: number | null, reduced = false): number {
  if (progress === null) return 30; // Open Study has no end: a calm, constant level.
  const remaining = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const level = Math.round((1 - remaining) * 100);
  // Reduced motion: no continuous change, the level steps in 5% increments instead.
  return reduced ? Math.round(level / 5) * 5 : level;
}

function subscribeMotion(callback: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
function motionReduced() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce";
}

/**
 * The time inside the drop. The liquid rises as the session progresses: `progress` is the REMAINING
 * fraction (1 at the start, 0 at the end) and null for Open Study. Purely presentational: the clock
 * and every rule about it live in the timer above.
 */
export function FocusDial({ value, progress, subject, task, status, ariaLabel, title, caption = true, running = false, satellites = false }: {
  value: string;
  progress: number | null;
  subject?: string;
  task?: string;
  status: string;
  ariaLabel: string;
  /** Shown under the drop instead of the status while a session or a break is on. */
  title?: string;
  /** false = only the drop and the time. The status is still part of the label for screen readers. */
  caption?: boolean;
  running?: boolean;
  satellites?: boolean;
}) {
  const reduced = useSyncExternalStore(subscribeMotion, motionReduced, () => false);
  const digits = [...value].map((digit, index) => <i key={index} data-colon={digit === ":" || undefined}>{digit}</i>);

  return (
    <div className={styles.dialWrap}>
      <LiquidStage
        className={styles.dial}
        level={orbFill(progress, reduced) / 100}
        running={running}
        satellites={satellites}
        role="timer"
        aria-label={`${ariaLabel}: ${value}. ${status}`}
        data-mode={progress === null ? "open" : "fixed"}
        data-motion={reduced ? "reduced" : "full"}
      >
        {/* Two copies of the same digits: the second is white and shows only below the liquid's surface. */}
        <div dir="ltr" className={`${styles.time} ${value.length > 6 ? styles.timeLong : ""}`} data-liquid-clock="" data-value={value} aria-hidden="true">
          <span>{digits}</span>
          <span>{digits}</span>
        </div>
      </LiquidStage>
      {title ? <p className={styles.liveTitle}><bdi>{title}</bdi></p> : caption ? <p className={styles.status}>{status}</p> : null}
      {caption && (subject || task) ? <p className={styles.context}>{[task, subject].filter(Boolean).map((part, index) => <span key={index}>{index > 0 && " · "}<bdi>{part}</bdi></span>)}</p> : null}
    </div>
  );
}

export function stopwatchDigits(
  seconds: number,
) {
  const n =
    Math.max(
      0,
      Math.floor(
        seconds,
      ),
    );

  const hours =
    Math.floor(
      n / 3600,
    );

  const minutes =
    Math.floor(
      (n % 3600) /
        60,
    );

  const secs =
    n % 60;

  return (
    String(
      hours,
    ).padStart(
      2,
      "0",
    ) +
    ":" +
    String(
      minutes,
    ).padStart(
      2,
      "0",
    ) +
    ":" +
    String(
      secs,
    ).padStart(
      2,
      "0",
    )
  );
}

/*
 * Keep ticking isolated to this subtree.
 * This prevents the app shell/navigation
 * from rerendering every second.
 */
function TimerClock({
  initialNow,
  offset,
  ticking,
  clock,
  every,
  children,
}: {
  initialNow: number;
  offset: number;
  ticking: boolean;
  clock: () => number;
  every: number;
  children:
    (
      now: number,
    ) => ReactNode;
}) {
  const [
    localNow,
    setLocalNow,
  ] = useState(0);

  useEffect(() => {
    if (!ticking) {
      return;
    }

    const timer =
      setInterval(
        () =>
          setLocalNow(
            clock(),
          ),
        every,
      );

    return () => {
      clearInterval(
        timer,
      );
    };
  }, [
    ticking,
    clock,
    every,
  ]);

  return children(
    Math.max(
      initialNow,
      localNow
        ? localNow +
          offset
        : initialNow,
    ),
  );
}
