import { decideView, deviceLimit, probeDevice, type CityView, type DeviceLimit, type ViewDecision } from "./capability";

/** Remembered on this device only, because it is about this device: nothing is sent to the server. */
const CHOICE = "focusly-city-view", SLOW = "focusly-city-view-slow", SLOW_DAYS = 30;
/** The public trial keeps its own choice, for as long as its tab is open: the real one is never read or changed there. */
const inTrial = () => /^\/demo(\/|$)/.test(window.location?.pathname ?? "");
const place = (key: string): [Storage, string] => inTrial() ? [window.sessionStorage, key.replace("focusly-", "focusly-demo-")] : [window.localStorage, key];

const listeners = new Set<() => void>();
let limit: DeviceLimit | null | undefined, problem: "failed" | "slow" | null = null, forcedOff = false;
let session: { view: CityView; trial: boolean } | null = null, cached: ViewDecision | null = null;

const read = (key: string) => { try { const [store, name] = place(key); return store.getItem(name); } catch { return null; } };
const write = (key: string, value: string | null) => {
  try { const [store, name] = place(key); if (value === null) store.removeItem(name); else store.setItem(name, value); } catch { /* Storage is optional: the choice still holds for this visit. */ }
};
const choice = (): CityView | null => { const v = read(CHOICE) ?? (session?.trial === inTrial() ? session.view : null); return v === "2d" || v === "3d" ? v : null; };
const slowBefore = () => { const at = Number(read(SLOW)); return at > 0 && Date.now() - at < SLOW_DAYS * 864e5; };
/** Local development only: ?view=2d shows the 2D city as if this device could not run 3D. */
const forced = () => process.env.NODE_ENV !== "production" && !forcedOff && new URLSearchParams(window.location.search).get("view") === "2d";

export function currentView(): ViewDecision {
  if (limit === undefined) limit = deviceLimit(probeDevice({
    canvas: () => document.createElement("canvas"),
    memory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory, cores: navigator.hardwareConcurrency,
  }));
  const next = decideView({ limit, choice: choice(), problem, slowBefore: slowBefore(), forced: forced() });
  if (!cached || cached.view !== next.view || cached.reason !== next.reason || cached.can3D !== next.can3D) cached = next;
  return cached;
}
export function subscribeView(listener: () => void) {
  listeners.add(listener); window.addEventListener("storage", listener);
  return () => { listeners.delete(listener); window.removeEventListener("storage", listener); };
}
const changed = () => listeners.forEach(l => l());

export function chooseView(view: CityView) {
  session = { view, trial: inTrial() }; write(CHOICE, view);
  if (view === "3d") { problem = null; forcedOff = true; write(SLOW, null); }
  changed();
}
/** 3D stopped working, or is too slow. Someone who chose 3D themselves keeps it when it is only slow. */
export function reportViewProblem(what: "failed" | "slow") {
  if (what === "slow") { if (choice() === "3d") return; write(SLOW, String(Date.now())); }
  problem = what; changed();
}
