import { BUILDINGS, UPGRADE_COUNT, heroOpenFloors, type BuildingId, type CityProgress, type Difficulty } from "./model.ts";

/**
 * Reads the answer of get_city_v2(). The server owns every number here; the browser never adds a floor or a coin.
 * An answer that does not match this app's buildings is rejected as a whole instead of showing a guessed city.
 */
const OUTCOMES = ["floor", "too_short", "daily_cap", "no_building", "building_complete", "building_locked", "started_before_v2", "error"] as const;
export type FloorOutcome = (typeof OUTCOMES)[number];
export type BuildingState = "open" | "building_complete" | "building_locked";

export type CityV2State = {
  progress: CityProgress;
  states: BuildingState[];
  /** Real focus time behind the floors of each building. */
  focusSeconds: number[];
  selected: BuildingId | null;
  coins: number;
  upgradeCosts: Record<Difficulty, number[]>;
  minFloorSeconds: number;
  today: { floors: number; cap: number };
  introSeen: boolean;
  showLegacyNotice: boolean;
  active: { sessionId: string; key: BuildingId | null; tracked: boolean } | null;
  pendingReward: string | null;
  lastSession: { sessionId: string; key: BuildingId | null; outcome: FloorOutcome } | null;
  recent: { sessionId: string; key: BuildingId; floor: number }[];
};
export type CityV2Read = { kind: "legacy" } | { kind: "error" } | { kind: "v2"; state: CityV2State };

type Row = Record<string, unknown>;
const row = (v: unknown): Row => { if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("shape"); return v as Row; };
const count = (v: unknown) => { if (!Number.isSafeInteger(v) || (v as number) < 0) throw new Error("number"); return v as number; };
const text = (v: unknown) => { if (typeof v !== "string" || !v) throw new Error("text"); return v; };
const flag = (v: unknown) => { if (typeof v !== "boolean") throw new Error("flag"); return v; };
export const isBuildingId = (v: unknown): v is BuildingId => BUILDINGS.some(b => b.id === v);
const key = (v: unknown) => { if (!isBuildingId(v)) throw new Error("building"); return v; };
const maybe = <T,>(v: unknown, read: (v: unknown) => T): T | null => v === null || v === undefined ? null : read(v);

function parse(v: Row): CityV2State {
  const buildings = row(v.buildings), today = row(v.today), costs = row(v.upgradeCosts);
  const rows = BUILDINGS.map(b => {
    const r = row(buildings[b.id]);
    if (r.need !== b.need || r.difficulty !== b.difficulty) throw new Error("rules");
    if (r.state !== "open" && r.state !== "building_complete" && r.state !== "building_locked") throw new Error("state");
    return { floors: count(r.floors), upgrades: count(r.upgrades), state: r.state as BuildingState, seconds: count(r.focusSeconds) };
  });
  const progress = { floors: rows.map(r => r.floors), upgrades: rows.map(r => r.upgrades) };
  if (rows.some((r, k) => r.floors > BUILDINGS[k]!.need || r.upgrades > UPGRADE_COUNT) || v.heroOpen !== heroOpenFloors(progress)) throw new Error("rules");
  const price = (d: Difficulty) => {
    const list = costs[d];
    if (!Array.isArray(list) || list.length !== UPGRADE_COUNT) throw new Error("costs");
    return list.map(count);
  };
  return {
    progress, states: rows.map(r => r.state), focusSeconds: rows.map(r => r.seconds),
    selected: maybe(v.selected, key), coins: count(v.coins),
    upgradeCosts: { goal: price("goal"), easy: price("easy"), medium: price("medium"), hard: price("hard") },
    minFloorSeconds: count(v.minFloorSeconds), today: { floors: count(today.floors), cap: count(today.cap) },
    introSeen: flag(v.introSeen), showLegacyNotice: flag(v.showLegacyNotice),
    active: maybe(v.active, a => { const r = row(a); return { sessionId: text(r.sessionId), key: maybe(r.key, key), tracked: flag(r.tracked) }; }),
    pendingReward: maybe(v.pendingReward, text),
    lastSession: maybe(v.lastSession, a => {
      const r = row(a);
      if (!OUTCOMES.includes(r.outcome as FloorOutcome)) throw new Error("outcome");
      return { sessionId: text(r.sessionId), key: maybe(r.key, key), outcome: r.outcome as FloorOutcome };
    }),
    recent: (Array.isArray(v.recent) ? v.recent : []).map(a => { const r = row(a); return { sessionId: text(r.sessionId), key: key(r.key), floor: count(r.floor) }; }),
  };
}

export function cityV2Read(value: unknown): CityV2Read {
  try {
    const v = row(value);
    if (v.engine === "legacy") return { kind: "legacy" };
    if (v.engine !== "v2") return { kind: "error" };
    return { kind: "v2", state: parse(v) };
  } catch { return { kind: "error" }; }
}

export const buildingIndex = (id: BuildingId) => BUILDINGS.findIndex(b => b.id === id);
export const openBuildings = (s: CityV2State): BuildingId[] => BUILDINGS.filter((_, k) => s.states[k] === "open").map(b => b.id);

/** What the timer preselects when nothing is chosen: a building already started, else the easiest one, the main tower last. */
export function suggestedBuilding(s: CityV2State): BuildingId | null {
  const open = openBuildings(s), started = (id: BuildingId) => (s.progress.floors[buildingIndex(id)] ?? 0) > 0;
  return open.find(id => id !== "hero" && started(id)) ?? open.find(id => id !== "hero") ?? open[0] ?? null;
}

export type FloorForecast = {
  /** "floor": this session builds one if it reaches the minimum. Anything else: it builds nothing, and why. */
  kind: "floor" | "too_short" | "daily_cap" | "no_building" | "all_complete";
  building: BuildingId | null; floor: number; need: number;
  minMinutes: number; leftToday: number; cap: number;
};
/** minutes = null means open study, which has no planned length. */
export function floorForecast(s: CityV2State, building: BuildingId | null, minutes: number | null): FloorForecast {
  const k = building ? buildingIndex(building) : -1, open = k >= 0 && s.states[k] === "open";
  const leftToday = Math.max(0, s.today.cap - s.today.floors);
  const kind = !openBuildings(s).length ? "all_complete" : !open ? "no_building" : leftToday === 0 ? "daily_cap"
    : minutes !== null && !(minutes * 60 >= s.minFloorSeconds) ? "too_short" : "floor";
  return { kind, building: open ? building : null, floor: open ? (s.progress.floors[k] ?? 0) + 1 : 0, need: open ? BUILDINGS[k]!.need : 0,
    minMinutes: Math.ceil(s.minFloorSeconds / 60), leftToday, cap: s.today.cap };
}
