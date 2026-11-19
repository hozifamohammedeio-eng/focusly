/** Size limits for the companion's free-text AI path. Enforced on the server (agent-actions.ts), not only in the UI. */

/** Longest message accepted from the student. Matches the panel's textarea maxLength and the cap the server already applied. */
export const COMPANION_MAX_MESSAGE_CHARS = 500;
/** Longest history turn sent along as context (the panel already trims each turn to this). */
export const COMPANION_MAX_HISTORY_CHARS = 500;
/**
 * Hard cap on what one model call may generate. The agent's JSON answer (a short message plus at most two small tool calls)
 * is a few hundred tokens; the cap also covers the model's low-level thinking tokens. A reply that hits the cap is cut off,
 * fails JSON parsing and is treated as "not understood" (fail closed), never as an action.
 */
export const COMPANION_MAX_OUTPUT_TOKENS = 1200;
