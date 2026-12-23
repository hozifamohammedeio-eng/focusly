"use client";

import { newId } from "@/lib/new-id";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";

import { useRouter } from "next/navigation";

import {
  Button,
  ButtonLink,
} from "@/components/ui/button";

import { Field } from "@/components/ui/field";
import { Dialog } from "@/components/ui/dialog";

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
  type FocusSession,
  type Progress,
} from "./logic";

import { Notice } from "@/components/ui/notice";
import { GoalCard } from "./progress-ui";
import { CompletionMoment } from "./completion-card";
import { announceStudyChange } from "@/features/planning/live-context";
import { ReflectionEditor, ResumeNote } from "@/features/study-continuity/reflections";
import type { Reflection } from "@/features/study-continuity/model";
import { studyMessageText, type StudyMessage } from "@/features/study-continuity/motivation";
import { FocusTaskPicker } from "./task-picker";
import { completionAlreadyShowsCityGrowth, isNewCompletion } from "./completion";

import { FocusBuilding, FocusOutcome, FocusPlan, chosenBuilding, type BuildingChoice } from "@/features/city3d/focus-plan";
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
}) {
  const { locale } =
    useLocale();

  const t =
    phase4[locale];

  const p2 =
    useCopy();

  const router =
    useRouter();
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
            await focusAction(f);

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
              const key = `focusly-completion:${userId}`;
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
            Date.now();

          setClockOffset(
            offset.current,
          );

          setNow(
            Date.now() +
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
      [router, userId, locale],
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
          Date.now() +
            offset.current,
        ) * 1000;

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
      Date.now() +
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
      className={[
        "study-main",
        "focus-page",
        styles.page,
        immersive
          ? styles.immersive
          : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <ChallengeRewardToast awards={challengeAwards} onDismiss={dismissChallengeAwards} />
      <AchievementRewardToast awards={achievementAwards} onDismiss={dismissAchievementAwards} />
      <CityGrowthToast growth={cityGrowth} onDismiss={dismissCityGrowth} suppressAnnouncement={completionAlreadyShowsCityGrowth(completion, cityGrowth)} />
      {recovered > 0 && city && <Notice><p>{city3dCopy[locale].recovered(recovered)}</p></Notice>}
      {(!session || session.timer_state === "paused") && <ResumeNote rows={reflections} taskId={session?.task_id ?? (task || null)} subjectId={session?.subject_id ?? (subject || null)} />}
      <header
        className={
          styles.header
        }
      >
        <p className="eyebrow">
          {t.focus}
        </p>

        <h1
          className={
            styles.title
          }
        >
          {t.focusTitle}
        </h1>

        <p
          className={[
            "muted",
            styles.subtitle,
          ].join(" ")}
        >
          {t.focusSubtitle}
        </p>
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
              <div
                className={
                  styles.loading
                }
                role="status"
              >
                <div
                  className={
                    styles.loadingOrb
                  }
                />

                <p className="muted">
                  {t.recovering}
                </p>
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
              <section
                className={
                  styles.stage
                }
              >
                <ModePill
                  label={
                    rest.kind ===
                    "short"
                      ? locale ===
                        "ar"
                        ? "استراحة قصيرة"
                        : "Short break"
                      : locale ===
                          "ar"
                        ? "استراحة طويلة"
                        : "Long break"
                  }
                />

                <FocusDial
                  value={
                    timerDigits(
                      breakLeft,
                    )
                  }
                  progress={
                    breakProgress
                  }
                  status={
                    breakLeft ===
                    0
                      ? t.breakDone
                      : rest.state ===
                          "paused"
                        ? t.paused
                        : t.breakHint
                  }
                  ariaLabel={
                    t[
                      rest.kind
                    ]
                  }
                />

                <div
                  className={
                    styles.controls
                  }
                >
                  {breakLeft >
                  0 ? (
                    <Button
                      className={
                        styles.primaryControl
                      }
                      onClick={() => {
                        const anchor =
                          Date.now() +
                          clockOffset;

                        setNow(
                          anchor,
                        );

                        setRest({
                          ...rest,
                          state:
                            rest.state ===
                            "running"
                              ? "paused"
                              : "running",
                          remaining:
                            breakLeft,
                          anchor,
                        });
                      }}
                    >
                      {rest.state ===
                      "running"
                        ? t.pause
                        : t.resume}
                    </Button>
                  ) : null}

                  <Button
                    variant="ghost"
                    className={
                      styles.secondaryControl
                    }
                    onClick={reset}
                  >
                    {breakLeft >
                    0
                      ? t.skip
                      : t.another}
                  </Button>
                </div>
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

            return (
              <> <section
                className={
                  styles.stage
                }
              >
                <ModePill
                  label={
                    openSession
                      ? locale ===
                        "ar"
                        ? "مذاكرة مفتوحة"
                        : "Open study"
                      : locale ===
                          "ar"
                        ? "جلسة تركيز"
                        : "Focus session"
                  }
                  active
                />

                <FocusDial
                  value={
                    openSession
                      ? stopwatchDigits(
                          left,
                        )
                      : timerDigits(
                          left,
                        )
                  }
                  progress={
                    progressValue
                  }
                  subject={
                    name(
                      session.subject_id,
                    )
                  }
                  task={
                    taskLabel
                  }
                  status={
                    session.timer_state ===
                    "paused"
                      ? t.paused
                      : t.running
                  }
                  ariaLabel={
                    t.focus
                  }
                />

                {openSession ? (
                  <p
                    className={
                      styles.helper
                    }
                  >
                    {locale ===
                    "ar"
                      ? "الوقت يزيد من الصفر، والجلسة تستمر حتى تنهيها."
                      : "Time counts up from zero and keeps running until you end the session."}
                  </p>
                ) : null}

                <div
                  className={
                    styles.controls
                  }
                >
                  <Button
                    disabled={
                      pending
                    }
                    className={
                      styles.primaryControl
                    }
                    onClick={() =>
                      void sync(
                        session.timer_state ===
                          "paused"
                          ? "resume"
                          : "pause",
                      )
                    }
                  >
                    {pending
                      ? t.saving
                      : session.timer_state ===
                          "paused"
                        ? t.resume
                        : t.pause}
                  </Button>

                  <Button
                    variant="ghost"
                    disabled={
                      pending
                    }
                    className={
                      styles.secondaryControl
                    }
                    onClick={() =>
                      setConfirm(
                        true,
                      )
                    }
                  >
                    {t.end}
                  </Button>
                </div>

                {city && <FocusBuilding locale={locale} read={city} sessionId={session.id} />}
              </section><LivingCityPreview initial={construction} session={session} elapsed={elapsed} /></>
            );
          }

          if (session) {
            return (
              <section
                className={[
                  styles.result,
                  session.completed
                    ? styles.resultComplete
                    : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <div
                  className={
                    styles.resultIcon
                  }
                  aria-hidden="true"
                >
                  {session.completed
                    ? "✓"
                    : "—"}
                </div>

                <h2
                  className={
                    styles.resultTitle
                  }
                  role="status"
                >
                  {session.completed
                    ? t.complete
                    : t.discarded}
                </h2>

                <p
                  className={
                    styles.resultTime
                  }
                >
                  {session.completed
                    ? formatDuration(
                        session.duration_seconds,
                        locale,
                      )
                    : t.discardHint}
                </p>

                <p className="muted">
                  {name(
                    session.subject_id,
                  )}
                </p>

                {session.completed ? (
                  <>
                    {completion?.id === session.id && <CompletionMoment key={`moment-${session.id}`} locale={locale} message={completion.message} xp={completion.xp} growth={completion.growth} part={completion.part} studyMessage={completion.studyMessage} text={completion.text}>
                      {city && <FocusOutcome locale={locale} read={city} sessionId={session.id} pending={pending} onRetry={() => void sync("recover")} />}
                    </CompletionMoment>}
                    {city && completion?.id !== session.id && <FocusOutcome locale={locale} read={city} sessionId={session.id} pending={pending} onRetry={() => void sync("recover")} />}
                    <LivingCityPreview initial={construction} session={session} elapsed={elapsed} />
                    <ReflectionEditor key={`reflection-${session.id}`} sessionId={session.id} />
                    <p
                      className={
                        styles.synced
                      }
                    >
                      {t.synced}
                    </p>

                    <GoalCard
                      progress={
                        progress
                      }
                      goal={
                        goal
                      }
                    />

                    <div
                      className={
                        styles.resultActions
                      }
                    >
                      <Button
                        onClick={() =>
                          startBreak(
                            "short",
                          )
                        }
                      >
                        {t.break}
                      </Button>

                      <Button
                        variant="ghost"
                        onClick={() =>
                          startBreak(
                            "long",
                          )
                        }
                      >
                        {t.long}
                      </Button>
                    </div>
                  </>
                ) : null}

                <div
                  className={
                    styles.resultActions
                  }
                >
                  <Button
                    variant="ghost"
                    onClick={
                      reset
                    }
                  >
                    {t.another}
                  </Button>

                  <ButtonLink
                    href="/app"
                    variant="ghost"
                  >
                    {t.dashboard}
                  </ButtonLink>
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

          return (
            <section
              className={
                styles.setupLayout
              }
            >
              <div
                className={
                  styles.previewColumn
                }
              >
                <div
                  className={
                    styles.modeTabs
                  }
                  role="group"
                  aria-label={
                    locale ===
                    "ar"
                      ? "نوع الجلسة"
                      : "Session type"
                  }
                >
                  <button
                    type="button"
                    className={[
                      styles.modeTab,
                      mode ===
                      "countdown"
                        ? styles.modeTabActive
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onClick={() =>
                      setMode(
                        "countdown",
                      )
                    }
                  >
                    {locale ===
                    "ar"
                      ? "بومودورو"
                      : "Pomodoro"}
                  </button>

                  <button
                    type="button"
                    className={[
                      styles.modeTab,
                      mode ===
                      "stopwatch"
                        ? styles.modeTabActive
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onClick={() =>
                      setMode(
                        "stopwatch",
                      )
                    }
                  >
                    {locale ===
                    "ar"
                      ? "مذاكرة مفتوحة"
                      : "Open study"}
                  </button>
                </div>

                <FocusDial
                  value={
                    previewValue
                  }
                  progress={
                    mode ===
                    "countdown"
                      ? 1
                      : null
                  }
                  subject={
                    subject
                      ? name(
                          subject,
                        )
                      : locale ===
                          "ar"
                        ? "اختر المادة"
                        : "Choose subject"
                  }
                  task={
                    task
                      ? availableTasks.find(
                          (item) =>
                            item.id ===
                            task,
                        )
                          ?.title ??
                        ""
                      : ""
                  }
                  status={
                    locale ===
                    "ar"
                      ? "جاهز للتركيز"
                      : "Ready to focus"
                  }
                  ariaLabel={
                    t.focus
                  }
                />
              </div>

              <form
                className={
                  styles.setupCard
                }
                onSubmit={(
                  event,
                ) => {
                  event.preventDefault();

                  if (
                    !startId.current
                  ) {
                    startId.current =
                      newId();
                  }

                  void sync(
                    "start",
                    {
                      id:
                        startId.current,

                      minutes:
                        mode ===
                        "stopwatch"
                          ? "0"
                          : String(
                              minutes,
                            ),

                      subject,
                      task,
                      ...(city?.kind === "v2" ? { building: chosenBuilding(city.state, buildingChoice) ?? "" } : {}),
                    },
                  );
                }}
              >
                {mode ===
                "countdown" ? (
                  <fieldset
                    className={
                      styles.fieldset
                    }
                  >
                    <legend
                      className={
                        styles.legend
                      }
                    >
                      {locale ===
                      "ar"
                        ? "مدة الجلسة"
                        : "Session duration"}
                    </legend>

                    <div
                      className={
                        styles.presets
                      }
                    >
                      {[
                        25,
                        45,
                        50,
                        60,
                      ].map(
                        (
                          value,
                        ) => (
                          <button
                            key={
                              value
                            }
                            type="button"
                            className={[
                              styles.preset,
                              minutes ===
                              value
                                ? styles.presetActive
                                : "",
                            ]
                              .filter(
                                Boolean,
                              )
                              .join(
                                " ",
                              )}
                            onClick={() =>
                              setMinutes(
                                value,
                              )
                            }
                          >
                            {value}
                            <span>
                              {locale ===
                              "ar"
                                ? "د"
                                : "min"}
                            </span>
                          </button>
                        ),
                      )}
                    </div>

                    <Field
                      label={
                        t.custom
                      }
                      name="duration"
                      type="number"
                      min={5}
                      max={180}
                      step={1}
                      required
                      onInvalid={event => event.currentTarget.setCustomValidity(locale === "ar" ? "اكتب مدة من 5 لـ 180 دقيقة." : "Enter a duration from 5 to 180 minutes.")}
                      onInput={event => event.currentTarget.setCustomValidity("")}
                      value={
                        minutes
                      }
                      onChange={(
                        event,
                      ) =>
                        setMinutes(
                          Number(
                            event
                              .target
                              .value,
                          ),
                        )
                      }
                      hint={
                        t.minutes
                      }
                    />
                  </fieldset>
                ) : (
                  <div
                    className={
                      styles.openStudyInfo
                    }
                  >
                    <strong>
                      {locale ===
                      "ar"
                        ? "مذاكرة بدون وقت محدد"
                        : "Study without a time limit"}
                    </strong>

                    <p className="muted">
                      {locale ===
                      "ar"
                        ? "ابدأ من الصفر، وسيُحفظ وقت المذاكرة الفعلي عند إنهاء الجلسة."
                        : "Start from zero. Your actual study time is saved when you finish."}
                    </p>
                  </div>
                )}

                <label
                  className={
                    styles.selectLabel
                  }
                >
                  <span>
                    {t.subject}
                  </span>

                  <select
                    className="field"
                    value={
                      subject
                    }
                    onChange={(
                      event,
                    ) => {
                      setSubject(
                        event
                          .target
                          .value,
                      );

                      setTask(
                        "",
                      );
                    }}
                  >
                    <option value="">
                      {t.general}
                    </option>

                    {subjects
                      .filter(
                        (item) =>
                          !item.archived_at,
                      )
                      .map(
                        (
                          item,
                        ) => (
                          <option
                            value={
                              item.id
                            }
                            key={
                              item.id
                            }
                          >
                            {name(
                              item.id,
                            )}
                          </option>
                        ),
                      )}
                  </select>
                </label>

                <FocusTaskPicker
                  tasks={tasks} today={progress.today} zone={progress.zone} locale={locale}
                  value={task} onChange={setTask} subject={subject}
                  labels={{ linked: t.linkedTask, noTask: t.noTask, hint: t.taskHintToday, empty: t.noTasksToday }}
                  labelClassName={styles.selectLabel} hintClassName={styles.fieldHint}
                />

                {city && <FocusPlan locale={locale} read={city} choice={buildingChoice} onChoice={setBuildingChoice} minutes={mode === "stopwatch" ? null : minutes} disabled={pending} />}

                <Button
                  type="submit"
                  disabled={
                    pending
                  }
                  className={
                    styles.startButton
                  }
                >
                  {pending
                    ? t.saving
                    : locale ===
                        "ar"
                      ? "ابدأ التركيز"
                      : "Start focus"}
                </Button>

              </form>
            </section>
          );
        }}
      </TimerClock>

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
          <p className="muted my-6">
            {t.endHint}
          </p>

          <div className="flex flex-wrap gap-3">
            <Button
              variant="ghost"
              onClick={() =>
                setConfirm(
                  false,
                )
              }
            >
              {t.cancel}
            </Button>

            <Button
              disabled={
                pending
              }
              onClick={() => {
                setConfirm(
                  false,
                );

                void sync(
                  "finish",
                );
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

function ModePill({
  label,
  active = false,
}: {
  label: string;
  active?: boolean;
}) {
  return (
    <div
      className={[
        styles.sessionPill,
        active
          ? styles.sessionPillActive
          : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span
        className={
          styles.pillDot
        }
      />

      {label}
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
 * Focus Orb: an inset sphere that fills with the accent gradient as the session
 * progresses. Same props and timer semantics as the former ring: `progress`
 * is the remaining fraction (1 at the start, 0 at the end) and null for Open
 * Study. Purely presentational.
 */
export function FocusDial({
  value,
  progress,
  subject,
  task,
  status,
  ariaLabel,
}: {
  value: string;
  progress:
    | number
    | null;
  subject?: string;
  task?: string;
  status: string;
  ariaLabel: string;
}) {
  const reduced = useSyncExternalStore(subscribeMotion, motionReduced, () => false);
  const fill = orbFill(progress, reduced);
  const bubbles = [0, 1, 2, 3];

  return (
    <div className={styles.dialWrap}>
      <div
        className={styles.dial}
        role="timer"
        aria-label={`${ariaLabel}: ${value}. ${status}`}
      >
        <div
          className={styles.orb}
          data-mode={progress === null ? "open" : "fixed"}
          data-motion={reduced ? "reduced" : "full"}
          data-empty={fill === 0}
          data-high={fill >= 42}
          style={{ "--orb-fill": `${fill}%` } as CSSProperties}
        >
          <div className={styles.orbFill} aria-hidden="true">
            <span className={styles.orbWave} />
            <span className={`${styles.orbWave} ${styles.orbWaveBack}`} />
            {bubbles.map((i) => <span key={i} className={styles.orbBubble} style={{ "--i": i } as CSSProperties} />)}
          </div>
          <div className={styles.orbShine} aria-hidden="true" />
          <p
            dir="ltr"
            className={`${styles.time} ${value.length > 6 ? styles.timeLong : ""}`}
          >
            {value}
          </p>
        </div>
      </div>
      <p className={styles.status}>{status}</p>
      {(subject || task) ? <div className={styles.context}>
        {subject ? <p className={styles.subject}>{subject}</p> : null}
        {task ? <p className={styles.task}>{task}</p> : null}
      </div> : null}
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
  children,
}: {
  initialNow: number;
  offset: number;
  ticking: boolean;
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
            Date.now(),
          ),
        1000,
      );

    return () => {
      clearInterval(
        timer,
      );
    };
  }, [
    ticking,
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
