"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

import { StatisticsExperience } from "@/app/app/statistics/statistics-experience";
import { CityView } from "@/features/city3d/city-view";
import cityStyles from "@/features/city3d/city3d-live.module.css";
import { BUILDINGS } from "@/features/city3d/model";
import { buildingIndex, isBuildingId } from "@/features/city3d/state";
import { cityV2Summary } from "@/features/city3d/summary";
import { DashboardExperience } from "@/features/dashboard/experience";
import { todaySeconds } from "@/features/focus/logic";
import { FocusTimer } from "@/features/focus/timer";
import { city3dCopy } from "@/features/i18n/city3d";
import { useLocale } from "@/features/i18n/locale-provider";
import { validDate } from "@/features/planning/logic";
import { Workspace } from "@/features/planning/workspace";
import { confirmedSessionMessage } from "@/features/study-continuity/motivation";
import { newId } from "@/lib/new-id";
import frame from "@/styles/pages.module.css";
import { demoCopy } from "./copy";
import { DemoPlan } from "./plan";
import { demoSettings, useDemo } from "./provider";
import { DAILY_GOAL_MINUTES, SPEED, buyUpgrade, changeDemo, cityOf, focusDemo, progressOf, shiftAt, speedUp, type ChangeReply, type FocusReply } from "./rules";
import { OWNER, sampleSubjects } from "./samples";
import { demoClock, demoSnapshot, updateDemo } from "./store";
import styles from "./demo.module.css";

/** The form of the real pages, answered here instead of by the server. */
async function save(form: FormData): Promise<ChangeReply> {
  let reply: ChangeReply = {};
  updateDemo(state => { const next = changeDemo(state, form, Date.now(), newId); reply = next.reply; return next.state; });
  return reply;
}

export function DemoHome() {
  const { state, now, progress, city, tasks } = useDemo();
  return <DashboardExperience key={state.run} showAchievements={false} data={{
    name: demoCopy[state.lang].guest, now, today: progress.today, zone: state.zone, goal: DAILY_GOAL_MINUTES, progress,
    activeFocus: state.active ? state.active.timer_state === "paused" ? "paused" : "running" : null,
    tasks, subjects: sampleSubjects, challenges: null, achievements: null, city: null, cityV2: cityV2Summary(city),
  }} />;
}

type Planning = Parameters<typeof Workspace>[0]["data"];
/** The planner's data has a place for an account. The trial has none, and the tasks and week pages never read it. */
const ACCOUNT = { profile: null, email: null } as unknown as Pick<Planning, "profile" | "email">;

function DemoWorkspace({ view }: { view: "tasks" | "planner" }) {
  const { state, now, progress, tasks, blocks } = useDemo(), asked = useSearchParams().get("date");
  return <Workspace key={state.run} view={view} save={save} planner={<DemoPlan />} data={{
    ...ACCOUNT, settings: demoSettings(state), subjects: sampleSubjects, tasks, blocks, now,
    selectedDay: asked && validDate(asked) ? asked : progress.today, zone: state.zone, aiAvailable: false,
  }} />;
}
export const DemoTasks = () => <DemoWorkspace view="tasks" />;
export const DemoPlanner = () => <DemoWorkspace view="planner" />;

async function act(form: FormData) {
  const now = Date.now();
  let reply: FocusReply = { error: true };
  updateDemo(state => { const next = focusDemo(state, form, now); reply = next.reply; return next.state; });
  const answer = reply as FocusReply, { state } = demoSnapshot();
  if ("error" in answer) return answer;
  const progress = progressOf(state, now), { session } = answer;
  return {
    ...answer, serverNow: new Date(now + shiftAt(state.clock, now)).toISOString(), cityV2: { kind: "v2" as const, state: cityOf(state, now) },
    ...(session?.completed ? { studyMessage: confirmedSessionMessage({
      sessionsToday: progress.days.find(day => day.day === progress.today)?.sessions ?? 0, secondsToday: todaySeconds(progress), sessionSeconds: session.duration_seconds, goalMinutes: DAILY_GOAL_MINUTES,
    }) } : {}),
  };
}

export function DemoFocus() {
  const { state, progress, city, tasks } = useDemo(), query = useSearchParams(), t = demoCopy[state.lang];
  const building = query.get("building"), read = useMemo(() => ({ kind: "v2" as const, state: city }), [city]);
  const fast = state.clock.since !== null, live = state.active?.timer_state === "running" && state.active.planned_seconds !== null;
  return <FocusTimer key={state.run} userId={OWNER} settings={demoSettings(state)} subjects={sampleSubjects} tasks={tasks} progress={progress} goal={DAILY_GOAL_MINUTES}
    initialTask={tasks.find(task => task.id === query.get("task") && task.status !== "completed")?.id}
    initialBuilding={isBuildingId(building) ? building : null} cityV2={read} reflect={false}
    act={act} clock={demoClock} speed={fast ? SPEED : 1}
    liveTools={live && <div className={styles.speed} role="status">
      {fast ? <p>{t.sped}</p> : <button type="button" className="lq-b lq-s" onClick={() => updateDemo(now => speedUp(now, Date.now()))}>{t.speed}</button>}
    </div>} />;
}

export function DemoStatistics() {
  const { state, progress } = useDemo();
  return <main id="main" className={`study-main ${frame.page}`}>
    <StatisticsExperience key={state.run} progress={progress} subjects={sampleSubjects} dailyGoal={DAILY_GOAL_MINUTES} newCity />
  </main>;
}

export function DemoCity() {
  const { state } = useDemo();
  return <City key={state.run} />;
}
function City() {
  const { state, city } = useDemo(), { locale } = useLocale(), t = city3dCopy[locale];
  // A floor built since the last visit: its building is open when the city appears, and one line says so.
  const [built] = useState(() => {
    const last = city.lastSession;
    return last?.outcome === "floor" && last.sessionId !== state.shown ? city.recent.find(row => row.sessionId === last.sessionId) ?? null : null;
  });
  const [bought, setBought] = useState<{ k: number; tier: number } | null>(null), [refused, setRefused] = useState(false);
  useEffect(() => { if (built) updateDemo(now => now.shown === built.sessionId ? now : { ...now, shown: built.sessionId }); }, [built]);
  const upgrade = useCallback((k: number) => {
    const tier = city.progress.upgrades[k]!;
    updateDemo(now => buyUpgrade(now, k, Date.now()));
    const done = cityOf(demoSnapshot().state, Date.now()).progress.upgrades[k]! > tier;
    setRefused(!done); setBought(done ? { k, tier } : null);
  }, [city]);
  const k = built ? buildingIndex(built.key) : -1;
  // On a phone the card would hide the city: the line at the top is enough there, and it leaves after a while.
  const [wide] = useState(() => window.matchMedia("(min-width: 768px)").matches), [hidden, setHidden] = useState("");
  const message = refused ? t.notEnough : bought ? t.upgraded(t.names[BUILDINGS[bought.k]!.id], t.upgrades[bought.tier] ?? "")
    : built ? `${t.plan.grew}. ${t.plan.built(t.names[built.key], built.floor, BUILDINGS[k]!.need)}` : "";
  useEffect(() => { if (!message) return; const timer = setTimeout(() => setHidden(message), 9000); return () => clearTimeout(timer); }, [message]);
  return <main id="main" className={cityStyles.page}>
    <div className={cityStyles.notes}><div role="status">{message && message !== hidden && <p className={`lq-glass ${cityStyles.note}`}>{message}</p>}</div></div>
    <CityView className={cityStyles.city ?? ""} locale={locale} progress={city.progress} introSeen initialSel={wide ? k : -1} focusHref={id => `/demo/focus?building=${id}`}
      focusSeconds={city.focusSeconds} coins={city.coins} upgradeCosts={city.upgradeCosts} onUpgrade={upgrade} />
  </main>;
}
