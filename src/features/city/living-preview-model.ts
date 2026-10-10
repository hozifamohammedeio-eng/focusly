import type { FocusSession } from "../focus/logic";
import { PART_COUNT, type ConstructionState } from "./construction";
export type PreviewState = { saved: number; next: number | null; fraction: number; phase: "active" | "paused" | "waiting" | "saved" | "ineligible" | "none"; open: boolean };
/** Presentation only; never mutates saved parts or infers a reward. */
export function livingPreview(state: ConstructionState, key: keyof ConstructionState["parts"], session: FocusSession | null, elapsed: number): PreviewState {
  const saved = state.parts[key], next = saved < PART_COUNT ? saved + 1 : null;
  const open = session?.planned_seconds === null;
  const seconds = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
  if (!session || session.timer_state === "discarded") return { saved, next, fraction: 0, phase: "none", open };
  const receipt = state.activity.find(a => a.sessionId === session.id && a.key === key);
  if (receipt) return { saved, next, fraction: 0, phase: "saved", open };
  if (next === null) return { saved, next, fraction: 0, phase: "none", open };
  const threshold = open ? 60 : Math.max(60, session.planned_seconds ?? 60);
  const fraction = Math.min(1, seconds / threshold);
  if (session.timer_state === "completed") return { saved, next, fraction: session.completed && seconds >= threshold ? fraction : 0, phase: session.completed && seconds >= threshold ? "waiting" : "ineligible", open };
  if (state.active?.sessionId !== session.id || state.active.key !== key) return { saved, next, fraction: 0, phase: "none", open };
  return { saved, next, fraction, phase: session.timer_state === "paused" ? "paused" : "active", open };
}
