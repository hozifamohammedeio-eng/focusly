import {
  dayInZone, overlaps, toInstant, validDate, validTask, validText, validZone, weekStart, type Block, type Task,
} from "../planning/logic.ts";
import { currentStreak, elapsedSeconds, groupSessions, remainingSeconds, type Progress } from "../focus/logic.ts";
import { calculateFocusRewards, calculateTaskRewards } from "../progression/rewards.ts";
import { calculateLevelProgress } from "../progression/levels.ts";
import { BUILDINGS, DEMO_COSTS, MINUTES_PER_FLOOR, UPGRADE_COUNT, heroOpenFloors, type BuildingId } from "../city3d/model.ts";
import { buildingIndex, isBuildingId, type BuildingState, type CityV2State, type FloorOutcome } from "../city3d/state.ts";
import { OWNER, sampleBlocks, samplePlan, sampleSessions, sampleSubjects, sampleTasks, sessionRow, type DemoSession, type Lang } from "./samples.ts";

/**
 * The whole trial as plain functions: a state in the browser, and the same rules as the real app. No server,
 * no storage and no clock of its own, so every rule can be tested. Points and coins come from the app's own
 * reward rules; the two city rules that live in the database are repeated here and compared in tests/demo.test.ts.
 */
export const MIN_FLOOR_SECONDS = MINUTES_PER_FLOOR * 60;
export const DAILY_FLOOR_CAP = 8;
/** The database keeps a session only when it lasted a minute. */
const MIN_SESSION_SECONDS = 60;
export const DAILY_GOAL_MINUTES = 120;
/** 25 minutes pass in ten seconds. */
export const SPEED = 150;

export type DemoTheme = "system" | "light" | "dark";
export type DemoState = {
  version: 1;
  /** The visitor's day when the sample data was made, and how often the trial was restarted. */
  day: string; zone: string; run: number;
  tasks: Task[]; blocks: Block[];
  sessions: DemoSession[]; active: DemoSession | null; last: DemoSession | null;
  /** How far the timer is ahead of the real clock (ms), and since when it has been running fast. */
  clock: { shift: number; since: number | null };
  selected: BuildingId | null;
  upgrades: { id: BuildingId; tier: number; cost: number }[];
  /** Tasks that already earned their points: finishing one twice pays once, as in the app. */
  rewarded: string[];
  plan: "draft" | "accepted";
  /** The last session whose new floor the city has shown. */
  shown: string | null;
  lang: Lang; theme: DemoTheme;
};

export function createDemo(now: number, zone: string, lang: Lang = "ar", theme: DemoTheme = "system", run = 0): DemoState {
  const tasks = sampleTasks(now, zone), sessions = sampleSessions(now, zone);
  return {
    version: 1, day: dayInZone(now, zone), zone, run, tasks, blocks: sampleBlocks(now, zone), sessions,
    active: null, last: null, clock: { shift: 0, since: null }, selected: "needle", upgrades: [],
    rewarded: tasks.filter(task => task.status === "completed").map(task => task.id), plan: "draft", shown: sessions.at(-1)?.id ?? null, lang, theme,
  };
}
export const restartDemo = (state: DemoState, now: number) => createDemo(now, state.zone, state.lang, state.theme, state.run + 1);

/* ---- numbers: all of them are counted from the sessions, the tasks and the upgrades ---- */

export function progressOf(state: DemoState, now: number): Progress {
  const { zone } = state, today = dayInZone(now, zone), first = weekStart(today);
  const done = state.sessions, { days, subjects } = groupSessions(done, zone);
  return {
    zone, today, weekStart: first, streak: currentStreak(new Set(days.keys()), today),
    totalSeconds: done.reduce((sum, row) => sum + row.duration_seconds, 0), totalSessions: done.length,
    days: [...days].filter(([day]) => day >= first && day <= today).sort().map(([day, seconds]) => ({ day, seconds, sessions: done.filter(row => dayInZone(row.ended_at!, zone) === day).length })),
    subjects: [...subjects].map(([subject_id, seconds]) => ({ subject_id, seconds })).sort((a, b) => b.seconds - a.seconds),
    recent: [...done].sort((a, b) => b.ended_at!.localeCompare(a.ended_at!)).slice(0, 8)
      .map(({ id, subject_id, duration_seconds, ended_at }) => ({ id, subject_id, duration_seconds, ended_at })),
  };
}

const rewardOf = (row: DemoSession) => calculateFocusRewards(Math.floor(row.duration_seconds / 60));
export function pointsOf(state: DemoState): { xp: number; coins: number; level: number } {
  const task = calculateTaskRewards(), rewards = state.sessions.map(rewardOf);
  const xp = rewards.reduce((sum, reward) => sum + reward.xp, state.rewarded.length * task.xp);
  const coins = rewards.reduce((sum, reward) => sum + reward.coins, state.rewarded.length * task.coins) - state.upgrades.reduce((sum, row) => sum + row.cost, 0);
  return { xp, coins, level: calculateLevelProgress(xp).level };
}

/** Replays the finished sessions in order, with the same questions in the same order as the database. */
export function cityOf(state: DemoState, now: number): CityV2State {
  const floors = BUILDINGS.map(() => 0), focusSeconds = BUILDINGS.map(() => 0), perDay = new Map<string, number>();
  const upgrades = BUILDINGS.map(b => state.upgrades.filter(row => row.id === b.id).length);
  const stateOf = (k: number): BuildingState => floors[k]! >= BUILDINGS[k]!.need ? "building_complete"
    : k === 0 && floors[0]! >= heroOpenFloors({ floors, upgrades }) ? "building_locked" : "open";
  const recent: CityV2State["recent"] = [];
  let lastSession: CityV2State["lastSession"] = null;
  for (const row of [...state.sessions].sort((a, b) => a.ended_at!.localeCompare(b.ended_at!))) {
    const k = row.building ? buildingIndex(row.building) : -1, day = dayInZone(row.ended_at!, state.zone), built = perDay.get(day) ?? 0;
    const outcome: FloorOutcome = row.duration_seconds < MIN_FLOOR_SECONDS ? "too_short" : k < 0 ? "no_building"
      : stateOf(k) !== "open" ? stateOf(k) as FloorOutcome : built >= DAILY_FLOOR_CAP ? "daily_cap" : "floor";
    if (outcome === "floor" && row.building) {
      floors[k]! += 1; focusSeconds[k]! += row.duration_seconds; perDay.set(day, built + 1);
      recent.push({ sessionId: row.id, key: row.building, floor: floors[k]! });
    }
    lastSession = { sessionId: row.id, key: row.building, outcome };
  }
  const states = BUILDINGS.map((_, k) => stateOf(k));
  return {
    progress: { floors, upgrades }, states, focusSeconds,
    // A building that is finished or locked now asks for a new choice.
    selected: state.selected && states[buildingIndex(state.selected)] === "open" ? state.selected : null,
    coins: pointsOf(state).coins, upgradeCosts: DEMO_COSTS, minFloorSeconds: MIN_FLOOR_SECONDS,
    today: { floors: perDay.get(dayInZone(now, state.zone)) ?? 0, cap: DAILY_FLOOR_CAP },
    introSeen: true, showLegacyNotice: false, pendingReward: null, lastSession, recent,
    active: state.active ? { sessionId: state.active.id, key: state.active.building, tracked: true } : null,
  };
}

export function buyUpgrade(state: DemoState, k: number, now: number): DemoState {
  const b = BUILDINGS[k], city = cityOf(state, now);
  if (!b || city.states[k] !== "building_complete") return state;
  const tier = city.progress.upgrades[k]!, cost = DEMO_COSTS[b.difficulty][tier];
  return tier >= UPGRADE_COUNT || cost === undefined || cost > city.coins ? state : { ...state, upgrades: [...state.upgrades, { id: b.id, tier: tier + 1, cost }] };
}

/* ---- the timer ---- */

/** Milliseconds the timer is ahead of the real clock. */
export const shiftAt = (clock: DemoState["clock"], now: number) => clock.shift + (clock.since === null ? 0 : Math.max(0, now - clock.since) * (SPEED - 1));
export function speedUp(state: DemoState, now: number): DemoState {
  const live = state.active?.timer_state === "running" && state.active.planned_seconds !== null;
  return live && state.clock.since === null ? { ...state, clock: { ...state.clock, since: now } } : state;
}

export type FocusReply = { error: true } | { session: DemoSession | null; focusXp: number | null };
/** start, recover, pause, resume and finish, with the answers the real timer gets from the server. */
export function focusDemo(state: DemoState, form: FormData, now: number): { state: DemoState; reply: FocusReply } {
  const field = (name: string) => String(form.get(name) ?? ""), action = field("action"), id = field("id");
  const time = now + shiftAt(state.clock, now), stamp = new Date(now).toISOString(), { active } = state;
  const frozen = { shift: shiftAt(state.clock, now), since: null };
  const answer = (next: DemoState, session: DemoSession | null, focusXp: number | null = null) => ({ state: next, reply: { session, focusXp } });

  if (action === "start") {
    if (active) return answer(state, active);
    const minutes = Number(field("minutes")), open = minutes === 0;
    if (!id || !Number.isInteger(minutes) || (!open && (minutes < 5 || minutes > 180))) return { state, reply: { error: true } };
    const chosen = field("building"), building = isBuildingId(chosen) && cityOf(state, now).states[buildingIndex(chosen)] === "open" ? chosen : null;
    const task = state.tasks.find(row => row.id === field("task") && row.status !== "completed");
    const subject_id = sampleSubjects.find(row => row.id === field("subject"))?.id ?? task?.subject_id ?? null;
    // The timer's clock never goes back: what an earlier session was sped up by stays in it.
    const session: DemoSession = { ...sessionRow({ id, subject_id, task_id: task?.id ?? null, planned: open ? null : minutes * 60, started: now, building }), running_since: new Date(time).toISOString() };
    return answer({ ...state, active: session, last: null, selected: building ?? state.selected, clock: frozen }, session);
  }
  if (!active) return answer(state, id && state.last?.id === id ? state.last : null);

  const elapsed = elapsedSeconds(active, time), over = active.planned_seconds !== null && remainingSeconds(active, time) <= 0;
  if (action === "finish" || over) {
    const completed = elapsed >= MIN_SESSION_SECONDS;
    const session: DemoSession = { ...active, completed, timer_state: completed ? "completed" : "discarded", duration_seconds: elapsed, accumulated_seconds: elapsed, running_since: null, ended_at: stamp, updated_at: stamp };
    return answer({ ...state, active: null, last: session, sessions: completed ? [...state.sessions, session] : state.sessions, clock: frozen }, session, completed ? rewardOf(session).xp : null);
  }
  if (action === "pause" && active.timer_state === "running") {
    const session: DemoSession = { ...active, timer_state: "paused", accumulated_seconds: elapsed, running_since: null, updated_at: stamp };
    return answer({ ...state, active: session, clock: frozen }, session);
  }
  if (action === "resume" && active.timer_state === "paused") {
    const session: DemoSession = { ...active, timer_state: "running", running_since: new Date(time).toISOString(), updated_at: stamp };
    return answer({ ...state, active: session }, session);
  }
  return answer(state, active);
}

/* ---- tasks and study sessions of the week ---- */

export type ChangeReply = { error?: "invalid" | "notFound" | "overlap"; success?: "saved" | "deleted"; cityCoins?: { earned: number; balance: number } };
/** The same form the real pages send, checked by the same functions. */
export function changeDemo(state: DemoState, form: FormData, now: number, makeId: () => string): { state: DemoState; reply: ChangeReply } {
  const field = (name: string) => String(form.get(name) ?? "").trim(), entity = field("entity"), action = field("action"), id = field("id");
  const stamp = new Date(now).toISOString(), refuse = (error: NonNullable<ChangeReply["error"]>) => ({ state, reply: { error } });
  if (entity !== "tasks" && entity !== "study_blocks") return refuse("invalid");
  const rows: { id: string }[] = entity === "tasks" ? state.tasks : state.blocks;
  if (id && !rows.some(row => row.id === id)) return refuse("notFound");

  if (action === "delete") {
    if (!id) return refuse("invalid");
    return { state: entity === "tasks" ? { ...state, tasks: state.tasks.filter(row => row.id !== id) } : { ...state, blocks: state.blocks.filter(row => row.id !== id) }, reply: { success: "deleted" } };
  }
  if (action === "complete" && entity === "tasks" && id) {
    const done = field("completed") === "true", first = done && !state.rewarded.includes(id);
    const next: DemoState = {
      ...state, rewarded: first ? [...state.rewarded, id] : state.rewarded,
      tasks: state.tasks.map(row => row.id === id ? { ...row, status: done ? "completed" : "todo", completed_at: done ? stamp : null, updated_at: stamp } : row),
    };
    return { state: next, reply: { success: "saved", ...(first ? { cityCoins: { earned: calculateTaskRewards().coins, balance: pointsOf(next).coins } } : {}) } };
  }
  if (action !== "save") return refuse("invalid");

  const subject_id = field("subject_id") || null;
  if (subject_id && !sampleSubjects.some(row => row.id === subject_id)) return refuse("invalid");
  if (entity === "tasks") {
    const day = field("date"), time = field("time"), title = field("title"), notes = field("notes"), priority = field("priority");
    const due_at = day && time ? toInstant(day, time, state.zone) : null, due_on = day && !time ? day : null;
    if (!validDate(day) || (time && !due_at) || !validTask({ title, notes, priority, due_on, due_at })) return refuse("invalid");
    const values = { title, notes: notes || null, subject_id, due_on, due_at, task_date: day, priority: priority as Task["priority"], updated_at: stamp };
    const tasks = id ? state.tasks.map(row => row.id === id ? { ...row, ...values } : row)
      : [...state.tasks, { ...values, id: makeId(), user_id: OWNER, status: "todo" as const, estimated_minutes: null, completed_at: null, created_at: stamp }];
    return { state: { ...state, tasks }, reply: { success: "saved" } };
  }
  const zone = field("zone"), starts_at = toInstant(field("date"), field("time"), zone), minutes = Number(field("duration")), repeat = field("repeat"), title = field("title") || "Study";
  if (!starts_at || !validZone(zone) || !Number.isInteger(minutes) || minutes < 5 || minutes > 720 || !["never", "weekly"].includes(repeat) || !subject_id || !validText(title, 200)) return refuse("invalid");
  const old = state.blocks.find(row => row.id === id);
  const block: Block = {
    id: old?.id ?? makeId(), user_id: OWNER, task_id: null, notes: null, title, subject_id, starts_at, time_zone: zone, repeat_weekly: repeat === "weekly",
    ends_at: new Date(Date.parse(starts_at) + minutes * 60_000).toISOString(), created_at: old?.created_at ?? stamp, updated_at: stamp,
  };
  if (field("allow_overlap") !== "true" && overlaps(block, state.blocks)) return refuse("overlap");
  return { state: { ...state, blocks: old ? state.blocks.map(row => row.id === old.id ? block : row) : [...state.blocks, block] }, reply: { success: "saved" } };
}

/** The prepared plan becomes ordinary study sessions only when the visitor accepts it. */
export function acceptPlan(state: DemoState, now: number): DemoState {
  if (state.plan === "accepted") return state;
  return { ...state, plan: "accepted", blocks: [...state.blocks, ...samplePlan(now, state.zone, state.blocks)] };
}

/** What was kept for a refresh. Anything unexpected, or from another day, starts a fresh trial instead. */
export function readDemo(text: string | null, now: number): DemoState | null {
  try {
    const value = JSON.parse(text ?? "null") as DemoState | null;
    if (value?.version !== 1 || !validZone(value.zone) || value.day !== dayInZone(now, value.zone)) return null;
    if (![value.tasks, value.blocks, value.sessions, value.upgrades, value.rewarded].every(Array.isArray) || !value.clock) return null;
    cityOf(value, now); progressOf(value, now); pointsOf(value);
    return value;
  } catch { return null; }
}
