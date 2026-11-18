import type { Database } from "@/types/database";
/**
 * The old glass_opacity column is no longer a preference: the Tactile surfaces are solid. Rows saved before
 * that still carry it, and it is simply ignored on read and never written again (no migration needed).
 */
export type ExperiencePreferences = Omit<Database["public"]["Tables"]["study_experience_preferences"]["Row"], "user_id" | "updated_at" | "glass_opacity">;
export const experienceDefaults: ExperiencePreferences = { background: "plain", density: "detailed", response_length: "short", motivation: "gentle", proactive: true, city_preview: true, city_preview_motion: true, city_life: false };
export function validExperience(value: unknown): value is ExperiencePreferences {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return ["plain", "gradient"].includes(String(row.background)) && ["compact", "detailed"].includes(String(row.density)) &&
    ["short", "detailed"].includes(String(row.response_length)) && ["off", "gentle"].includes(String(row.motivation)) && typeof row.proactive === "boolean" && ["city_preview", "city_preview_motion", "city_life"].every(key => typeof row[key] === "boolean");
}
