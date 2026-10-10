import type { Database } from "@/types/database";
export type ExperiencePreferences = Omit<Database["public"]["Tables"]["study_experience_preferences"]["Row"], "user_id" | "updated_at">;
export const experienceDefaults: ExperiencePreferences = { glass_opacity: 94, background: "plain", density: "detailed", response_length: "short", motivation: "gentle", proactive: true };
export function validExperience(value: unknown): value is ExperiencePreferences {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return Number.isInteger(row.glass_opacity) && Number(row.glass_opacity) >= 88 && Number(row.glass_opacity) <= 100 &&
    ["plain", "gradient"].includes(String(row.background)) && ["compact", "detailed"].includes(String(row.density)) &&
    ["short", "detailed"].includes(String(row.response_length)) && ["off", "gentle"].includes(String(row.motivation)) && typeof row.proactive === "boolean";
}
