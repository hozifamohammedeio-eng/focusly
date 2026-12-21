import "server-only";
import { ApiError } from "@google/genai";

/** Provider overload, outage or too slow (429, 503, 504, our own timeout): shown as "busy", never as a raw error. */
export function companionProviderBusy(error: unknown): boolean {
  if (error instanceof ApiError) return error.status === 429 || error.status === 503 || error.status === 504;
  return error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
}

/** For the server log: kind and status only, so no student text or key can appear. */
export function providerFailureKind(error: unknown): { name: string; status: number | null } {
  return { name: error instanceof Error ? error.name : typeof error, status: error instanceof ApiError ? error.status : null };
}
