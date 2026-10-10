import type { FocusSession } from "./logic.ts";
import type { CityGrowth } from "@/features/city/receipt";
import { studyMessages } from "../study-continuity/motivation.ts";

export function completionAlreadyShowsCityGrowth(completion: { growth: CityGrowth | null } | null, growth: CityGrowth | null) {
  return growth !== null && completion?.growth?.eventId === growth.eventId;
}

export function isNewCompletion(action: string, previous: FocusSession | null, next: FocusSession | null) {
  return action === "finish" && !!previous && previous.id === next?.id &&
    !previous.completed && (previous.timer_state === "running" || previous.timer_state === "paused") &&
    next.completed && next.timer_state === "completed";
}

export function confirmedFocusXp(value: unknown): number | null {
  if (!value || typeof value !== "object") return null;
  const claim = value as Record<string, unknown>;
  if (claim.awarded !== true || typeof claim.eventId !== "string" || !claim.reward || typeof claim.reward !== "object") return null;
  const xp = (claim.reward as Record<string, unknown>).xp;
  return typeof xp === "number" && Number.isSafeInteger(xp) && xp > 0 ? xp : null;
}

// Retained for existing imports; live copy is selected by confirmed context, not by a counter.
export const completionMessages = { en: Object.values(studyMessages.en), ar: Object.values(studyMessages.ar) };
