import "server-only";
import { ApiError } from "@google/genai";

/** Provider overload (429) or outage (503): shown to the user as "busy", never as a raw error. */
export function companionProviderBusy(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 429 || error.status === 503);
}
