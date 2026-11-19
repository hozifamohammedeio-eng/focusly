/** Size limits for the companion's free-text AI path. Enforced on the server (agent-actions.ts), not only in the UI. */

/** Longest message accepted from the student. Matches the panel's textarea maxLength and the cap the server already applied. */
export const COMPANION_MAX_MESSAGE_CHARS = 500;
/** Longest history turn sent along as context (the panel already trims each turn to this). */
export const COMPANION_MAX_HISTORY_CHARS = 500;
/**
 * Hard cap on what one model call may generate. The agent's JSON answer (a short message plus at most two small tool calls)
 * is a few hundred tokens, but the cap ALSO INCLUDES THE MODEL'S THINKING TOKENS, which are not visible and vary by model.
 * NOTE: this value was NOT tested against the live model. 4096 is a deliberately generous ceiling (an earlier 1200 risked
 * cutting a reply off during thinking); lower it only after measuring real usage. A reply that hits the cap is cut off,
 * fails JSON parsing and is treated as "not understood" (fail closed), never as an action.
 */
export const COMPANION_MAX_OUTPUT_TOKENS = 4096;
