import { createDemo, readDemo, shiftAt, type DemoState, type DemoTheme } from "./rules.ts";
import type { Lang } from "./samples.ts";

/**
 * The trial's only memory: this module while the page is open, and this tab's sessionStorage for a refresh.
 * Closing the tab ends the trial. Nothing is sent anywhere, and no saved setting of the visitor is touched.
 */
const KEY = "focusly-demo-state";
export type DemoSnapshot = { state: DemoState; /** When this was taken: "now" for everything drawn from it. */ at: number };

let snapshot: DemoSnapshot | null = null;
const listeners = new Set<() => void>();

const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; } };
/** ?lang=en in the link that led here, e.g. from the English landing page. */
function askedLang(): Lang | null { const v = new URLSearchParams(window.location.search).get("lang"); return v === "ar" || v === "en" ? v : null; }
/** The light the visitor already sees. */
function pageTheme(): DemoTheme { const v = document.documentElement.dataset.theme; return v === "light" || v === "dark" ? v : "system"; }

function publish(state: DemoState) {
  snapshot = { state, at: Date.now() };
  listeners.forEach(listener => listener());
}
export function demoSnapshot(): DemoSnapshot {
  if (snapshot) return snapshot;
  const at = Date.now(), asked = askedLang();
  let kept: DemoState | null = null;
  try { kept = readDemo(window.sessionStorage.getItem(KEY), at); } catch { /* Storage is optional: the trial still works until the page is closed. */ }
  const state = kept ?? createDemo(at, zone(), asked ?? "ar", pageTheme());
  return snapshot = { state: asked ? { ...state, lang: asked } : state, at };
}
export function subscribeDemo(listener: () => void) {
  listeners.add(listener);
  const tick = () => { if (snapshot && !document.hidden) publish(snapshot.state); };
  const timer = window.setInterval(tick, 60_000);
  return () => { listeners.delete(listener); window.clearInterval(timer); };
}
export function updateDemo(change: (state: DemoState) => DemoState) {
  const before = demoSnapshot().state, state = change(before);
  if (state === before) return;
  try { window.sessionStorage.setItem(KEY, JSON.stringify(state)); } catch { /* As above. */ }
  publish(state);
}
/** The link's language wins once; afterwards the visitor's own choice does, also after a refresh. */
export function takeAskedLang() {
  const lang = askedLang();
  if (!lang) return;
  updateDemo(state => state.lang === lang ? { ...state } : { ...state, lang });
  const url = new URL(window.location.href);
  url.searchParams.delete("lang");
  window.history.replaceState(window.history.state, "", url);
}

export const setDemoLang = (lang: Lang) => updateDemo(state => state.lang === lang ? state : { ...state, lang });
export const setDemoTheme = (theme: DemoTheme) => updateDemo(state => state.theme === theme ? state : { ...state, theme });
/** The timer's clock: the real one, plus what the visitor sped up. */
export const demoClock = () => { const now = Date.now(); return now + shiftAt(demoSnapshot().state.clock, now); };
