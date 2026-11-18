/**
 * Companion avatar state: pure mapping from app events to the five faces. No data, no AI, no storage.
 * Priority (highest first): thinking > celebrate > focus > sleepy > happy.
 */
export type CompanionState = "happy" | "focus" | "celebrate" | "sleepy" | "thinking";
export const COMPANION_STATES: readonly CompanionState[] = ["happy", "focus", "celebrate", "sleepy", "thinking"];

/** No pointer, key, scroll or touch activity in the app for this long makes the companion sleepy. */
export const COMPANION_IDLE_MS = 10 * 60 * 1000;
/** How long the celebrate face stays after a task is completed or a focus session finishes. */
export const COMPANION_CELEBRATE_MS = 3500;
/** Dispatched by the Tasks view right after a task is newly marked complete (no payload). */
export const COMPANION_TASK_COMPLETED_EVENT = "focusly-task-completed";
/** Existing event from the Focus timer; detail is the session's timer_state or null. */
export const COMPANION_FOCUS_STATE_EVENT = "focusly-focus-state";

export function resolveCompanionState(input: { thinking?: boolean; celebrating?: boolean; focusRunning?: boolean; idle?: boolean }): CompanionState {
  if (input.thinking) return "thinking";
  if (input.celebrating) return "celebrate";
  if (input.focusRunning) return "focus";
  if (input.idle) return "sleepy";
  return "happy";
}

/**
 * A focus session counts as "running" only while timer_state is "running" (paused is not running).
 * It celebrates only on the transition from running/paused to completed, so reloading the app with an old
 * completed session never celebrates.
 */
export function focusEventEffect(previous: string | null, next: string | null): { focusRunning: boolean; celebrate: boolean } {
  return {
    focusRunning: next === "running",
    celebrate: next === "completed" && (previous === "running" || previous === "paused"),
  };
}
