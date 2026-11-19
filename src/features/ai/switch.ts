/**
 * The AI master switch. Every request to an AI provider goes through `configuredGemini()` (ai-planner/gemini.ts),
 * which calls `requireAi()` first, so with the switch off no provider client is ever constructed and no request is made.
 *
 * - AI is ON unless FOCUSLY_AI_ENABLED is exactly "false" (case-sensitive). Unset, empty, "true", "FALSE" or anything else is ON,
 *   so deployments that never set the variable behave exactly as before the switch existed.
 * - Server-only by construction: it is not a NEXT_PUBLIC_ variable, so it never reaches the browser bundle; client
 *   components receive a boolean prop computed on the server.
 * - "unconfigured" is independent of the switch: GEMINI_API_KEY or FOCUSLY_AI_PLANNER_MODEL is missing. It gets the same honest
 *   message instead of a misleading "I didn't catch that" or a crash.
 */
export type AiAvailability = "ready" | "disabled" | "unconfigured";

export function aiEnabled(): boolean {
  return process.env.FOCUSLY_AI_ENABLED !== "false";
}

export function aiAvailability(): AiAvailability {
  if (!aiEnabled()) return "disabled";
  if (!process.env.GEMINI_API_KEY || !process.env.FOCUSLY_AI_PLANNER_MODEL) return "unconfigured";
  return "ready";
}

/** Thrown instead of making any provider request when AI is off or not configured. */
export class AiUnavailableError extends Error {
  readonly code = "ai_unavailable";
  constructor(readonly reason: Exclude<AiAvailability, "ready">) { super(`ai_${reason}`); }
}

export function isAiUnavailable(error: unknown): error is AiUnavailableError {
  return error instanceof AiUnavailableError;
}

export function requireAi(): void {
  const status = aiAvailability();
  if (status !== "ready") throw new AiUnavailableError(status);
}

/** The honest user-facing message (same text wherever an AI-only entry point is blocked). */
export const AI_UNAVAILABLE_MESSAGE = {
  en: "The AI assistant isn't available right now.",
  ar: "مساعد الذكاء الاصطناعي مش متاح دلوقتي.",
} as const;
