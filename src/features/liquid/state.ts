import type { CompanionState } from "@/features/study-companion/state";

/** What the page asks of the drop. `level` is 0 (empty) to 1 (full). */
export type StageValues = { level: number; crystal: boolean; running: boolean; satellites: boolean };

/*
 * A tiny store outside React: pages write to it, the animation loop reads it every frame.
 * Nothing here causes a render.
 */
const stages = new Map<HTMLElement, StageValues>();
let mood: CompanionState = "happy";

export function setStage(element: HTMLElement, values: StageValues) { stages.set(element, values); }
export function removeStage(element: HTMLElement) { stages.delete(element); }
export function setMood(next: CompanionState) { mood = next; }
export const currentMood = () => mood;

/** The newest stage that is really on the page (a hidden one has no size). */
export function activeStage(): { element: HTMLElement; values: StageValues } | null {
  let found: { element: HTMLElement; values: StageValues } | null = null;
  for (const [element, values] of stages) if (element.isConnected && element.offsetWidth) found = { element, values };
  return found;
}

