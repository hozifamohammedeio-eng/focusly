/**
 * Living City 3D: pure city rules and layout, shared by the 3D scene, the 2D fallback and tests.
 * No three.js, no DOM. The server will become the source of truth for progress (C2/C3); this file
 * only describes the 12 buildings, the main tower gates and the device-clock time of day.
 */

export const BUILDING_IDS = ["hero", "lib", "arch", "wave", "needle", "deco", "hex", "park", "sail", "twin", "gem", "arena"] as const;
export type BuildingId = (typeof BUILDING_IDS)[number];
export type Difficulty = "goal" | "easy" | "medium" | "hard";

export type Building = {
  id: BuildingId; need: number; height: number;
  /** Angle step (in sixths of a turn) and radius on the island. */
  angle: number; radius: number; pad: number; big: boolean;
  x: number; z: number; difficulty: Difficulty;
};

/** Floors per building: easy 3, medium 8, hard 14, main tower 60. */
const RAW: [BuildingId, number, number, number, number, boolean?][] = [
  ["hero", 60, 126, 0, 0], ["lib", 3, 25, 0.5, 46], ["arch", 3, 38, 2.5, 46], ["wave", 3, 46, 4.5, 46],
  ["needle", 8, 50, 1.5, 80], ["deco", 8, 52, 3.5, 46], ["hex", 8, 50, 5.5, 46], ["park", 8, 15, 0.5, 82, true],
  ["sail", 14, 54, 1.5, 46], ["twin", 14, 48, 3.5, 80], ["gem", 14, 42, 2.5, 80], ["arena", 14, 9, 4.5, 82, true],
];
const SIXTH = Math.PI / 3;

export const BUILDINGS: readonly Building[] = RAW.map(([id, need, height, angle, radius, big = false]) => ({
  id, need, height, angle, radius, big,
  pad: id === "hero" ? 15 : big ? 14 : 8.2,
  x: Math.cos(angle * SIXTH) * radius, z: Math.sin(angle * SIXTH) * radius,
  difficulty: radius === 0 ? "goal" : need < 4 ? "easy" : need < 9 ? "medium" : "hard",
}));

export const TOTAL_FLOORS = BUILDINGS.reduce((sum, b) => sum + b.need, 0);
export const UPGRADE_COUNT = 3;
/** Display only: the planned minimum session that builds one floor. */
export const MINUTES_PER_FLOOR = 25;
/** The main tower opens 12 floors each time this many other buildings are complete. */
export const HERO_GATES = [2, 4, 6, 8, 11] as const;
export const HERO_FLOORS_PER_GATE = 12;

export type CityProgress = { floors: number[]; upgrades: number[] };

export function normalizeProgress(value: CityProgress): CityProgress {
  const int = (v: unknown, max: number) => Number.isInteger(v) ? Math.min(max, Math.max(0, v as number)) : 0;
  return {
    floors: BUILDINGS.map((b, k) => int(value.floors[k], b.need)),
    upgrades: BUILDINGS.map((b, k) => int(value.floors[k], b.need) >= b.need ? int(value.upgrades[k], UPGRADE_COUNT) : 0),
  };
}

export const completedBuildings = (p: CityProgress) => BUILDINGS.filter((b, k) => k > 0 && (p.floors[k] ?? 0) >= b.need).length;
export const totalFloors = (p: CityProgress) => p.floors.reduce((a, b) => a + b, 0);
export const heroOpenFloors = (p: CityProgress) => HERO_GATES.filter(g => completedBuildings(p) >= g).length * HERO_FLOORS_PER_GATE;
export const nextGate = (p: CityProgress) => HERO_GATES.find(g => completedBuildings(p) < g) ?? null;

export type BuildingStatus =
  | { kind: "build" }
  | { kind: "locked"; buildingsLeft: number; started: boolean }
  | { kind: "upgrade"; next: number }
  | { kind: "maxed" };

/** What the main button of a building card offers. A floor is never added from here. */
export function buildingStatus(p: CityProgress, k: number): BuildingStatus {
  const b = BUILDINGS[k]!, floors = p.floors[k] ?? 0, up = p.upgrades[k] ?? 0;
  if (floors >= b.need) return up >= UPGRADE_COUNT ? { kind: "maxed" } : { kind: "upgrade", next: up };
  if (k === 0 && floors >= heroOpenFloors(p)) {
    const gate = nextGate(p);
    return { kind: "locked", buildingsLeft: gate === null ? 0 : gate - completedBuildings(p), started: floors > 0 };
  }
  return { kind: "build" };
}

/** Displayed height in metres, as in the reference (8 m per scene unit, rounded to 10). */
export function heightMetres(k: number, floors: number) { const b = BUILDINGS[k]!; return Math.round(floors / b.need * b.height * 8 / 10) * 10; }

export type TimeOfDay = 0 | 1 | 2;
export type Phase = { index: TimeOfDay; key: "sunrise" | "day" | "sunset" | "night" };

/** Light follows the device clock. Sunrise and sunset move with the season (Egypt's latitude), with DST detection. */
export function phase(d: Date = new Date()): Phase {
  const y = d.getFullYear(), off = (m: number) => new Date(y, m, 1).getTimezoneOffset();
  const std = Math.max(off(0), off(6)), dst = (std - d.getTimezoneOffset()) / 60;
  const n = (d.getTime() - new Date(y, 0, 0).getTime()) / 864e5, dec = -0.4093 * Math.cos(2 * Math.PI * (n + 10) / 365);
  const half = Math.acos(-Math.tan(0.53) * Math.tan(dec)) * 12 / Math.PI, t = d.getHours() + d.getMinutes() / 60;
  const up = 12 + dst - half, dn = 12 + dst + half;
  if (t >= up - 0.6 && t < up + 0.6) return { index: 1, key: "sunrise" };
  if (t >= up + 0.6 && t < dn - 1) return { index: 0, key: "day" };
  if (t >= dn - 1 && t < dn + 0.6) return { index: 1, key: "sunset" };
  return { index: 2, key: "night" };
}

const SKY_KEYS = ["day", "sunset", "night"] as const;
/** The sky and its label, always decided together. A forced light (preview, intro) is not the clock: live = false. */
export type Sky = { index: TimeOfDay; key: Phase["key"]; live: boolean };
export function skyAt(now: Date, forced: TimeOfDay | null = null): Sky {
  return forced === null ? { ...phase(now), live: true } : { index: forced, key: SKY_KEYS[forced], live: false };
}
/** The light of each intro step; null = the clock. The upgrades step is shown at night. */
export const TOUR_SKY: readonly (TimeOfDay | null)[] = [null, null, 2, null];

/** The server's default prices, for the preview only. */
export const DEMO_COSTS: Record<Difficulty, number[]> = { easy: [10, 20, 30], medium: [20, 35, 50], hard: [30, 50, 70], goal: [50, 100, 150] };
/** Demo states for the C1 preview only. Real progress comes from the server in C3. */
export const DEMO: Record<"empty" | "mid" | "full", CityProgress> = {
  empty: { floors: BUILDINGS.map(() => 0), upgrades: BUILDINGS.map(() => 0) },
  mid: normalizeProgress({ floors: [24, 3, 3, 2, 8, 8, 5, 3, 14, 6, 0, 0], upgrades: [0, 3, 1, 0, 2, 0, 0, 0, 1, 0, 0, 0] }),
  full: { floors: BUILDINGS.map(b => b.need), upgrades: BUILDINGS.map(() => UPGRADE_COUNT) },
};
