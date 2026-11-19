import "server-only";
import { GoogleGenAI } from "@google/genai";
import { requireAi } from "@/features/ai/switch";

// One server-only Gemini configuration for every AI feature (companion, AI Weekly Planner).
// It is the only place a provider client is created, so the master switch here gates every call.
export function configuredGemini() {
  requireAi(); // FOCUSLY_AI_ENABLED must be exactly "true"; otherwise throws AiUnavailableError before any client exists
  const key = process.env.GEMINI_API_KEY;
  const model = process.env.FOCUSLY_AI_PLANNER_MODEL;
  if (!key || !model) throw new Error("provider_unconfigured");
  return { client: new GoogleGenAI({ apiKey: key }), model };
}
