import type { CompanionState } from "@/features/study-companion/state";

/** What the page asks of the drop. `level` is 0 (empty) to 1 (full). */
export type StageValues = { level: number; crystal: boolean; running: boolean; satellites: boolean };

/*
 * A tiny store outside React: pages write to it, the animation loop reads it every frame.
 * Nothing here causes a render.
 */
const stages = new Map<HTMLElement, StageValues>();
const listeners = new Set<() => void>();
let mood: CompanionState = "happy";

const changed = () => listeners.forEach((listener) => listener());

export function setStage(element: HTMLElement, values: StageValues) { stages.set(element, values); changed(); }
export function removeStage(element: HTMLElement) { stages.delete(element); changed(); }
export function setMood(next: CompanionState) { mood = next; changed(); }
export const currentMood = () => mood;

/** The newest stage that is really on the page (a hidden one has no size). */
export function activeStage(): { element: HTMLElement; values: StageValues } | null {
  let found: { element: HTMLElement; values: StageValues } | null = null;
  for (const [element, values] of stages) if (element.isConnected && element.offsetWidth) found = { element, values };
  return found;
}

export function onLiquidChange(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
