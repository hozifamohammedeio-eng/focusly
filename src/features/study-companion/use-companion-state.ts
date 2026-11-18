"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  COMPANION_CELEBRATE_MS, COMPANION_FOCUS_STATE_EVENT, COMPANION_IDLE_MS, COMPANION_TASK_COMPLETED_EVENT,
  focusEventEffect, resolveCompanionState, type CompanionState,
} from "./state";

const ACTIVITY_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart", "scroll"] as const;

/**
 * The companion's ambient face (everything except "thinking", which the open panel adds while a request is in flight).
 * Sources, all already in the app: the Focus timer's "focusly-focus-state" event, a task-completed event from the Tasks
 * view, and user activity on the page.
 */
export function useAmbientCompanionState(): { ambient: CompanionState; setFocusRunning: (running: boolean) => void } {
  const [focusRunning, setFocusRunning] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [idle, setIdle] = useState(false);
  const previousFocus = useRef<string | null>(null);
  const celebrateTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const celebrate = useCallback(() => {
    setCelebrating(true);
    clearTimeout(celebrateTimer.current);
    celebrateTimer.current = setTimeout(() => setCelebrating(false), COMPANION_CELEBRATE_MS);
  }, []);

  useEffect(() => {
    const onFocusState = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      const next = typeof detail === "string" ? detail : null;
      const effect = focusEventEffect(previousFocus.current, next);
      previousFocus.current = next;
      setFocusRunning(effect.focusRunning);
      if (effect.celebrate) celebrate();
    };
    const onTaskCompleted = () => celebrate();
    window.addEventListener(COMPANION_FOCUS_STATE_EVENT, onFocusState);
    window.addEventListener(COMPANION_TASK_COMPLETED_EVENT, onTaskCompleted);
    return () => {
      window.removeEventListener(COMPANION_FOCUS_STATE_EVENT, onFocusState);
      window.removeEventListener(COMPANION_TASK_COMPLETED_EVENT, onTaskCompleted);
      clearTimeout(celebrateTimer.current);
    };
  }, [celebrate]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last = 0;
    const arm = () => { clearTimeout(timer); timer = setTimeout(() => setIdle(true), COMPANION_IDLE_MS); };
    const onActivity = () => {
      const now = Date.now();
      if (now - last < 1000) return; // scroll and pointer events are frequent; re-arm at most once a second
      last = now;
      setIdle(false);
      arm();
    };
    arm();
    for (const name of ACTIVITY_EVENTS) window.addEventListener(name, onActivity, { passive: true, capture: true });
    return () => {
      clearTimeout(timer);
      for (const name of ACTIVITY_EVENTS) window.removeEventListener(name, onActivity, { capture: true });
    };
  }, []);

  return { ambient: resolveCompanionState({ celebrating, focusRunning, idle }), setFocusRunning };
}
