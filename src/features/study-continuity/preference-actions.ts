"use server";
import type { Database } from "@/types/database";
import { revalidatePath } from "next/cache";
import { companionStudent } from "@/features/study-companion/data";
import { experienceDefaults, validExperience, type ExperiencePreferences } from "./preferences";
import { cityConstructionEnabled } from "@/features/city/flag";

export async function experiencePreferences(): Promise<ExperiencePreferences | null> {
  try {
    const student = await companionStudent(); if (!student) return null;
    const result = await student.client.from("study_experience_preferences").select("*").eq("user_id", student.user.id).maybeSingle();
    if (result.error) return null;
    if (!result.data) return experienceDefaults;
    const { glass_opacity, background, density, response_length, motivation, proactive, city_preview, city_preview_motion, city_life } = result.data;
    return { glass_opacity, background, density, response_length, motivation, proactive, city_preview: city_preview ?? true, city_preview_motion: city_preview_motion ?? true, city_life: city_life ?? false };
  } catch { return null; }
}

export async function saveExperience(value: ExperiencePreferences, remove = false): Promise<boolean> {
  if (!validExperience(value)) return false;
  try {
    const student = await companionStudent(); if (!student) return false;
    const result = remove ? await student.client.from("study_experience_preferences").delete().eq("user_id", student.user.id)
      : await student.client.from("study_experience_preferences").upsert({ user_id: student.user.id,
        glass_opacity: value.glass_opacity, background: value.background, density: value.density,
        response_length: value.response_length, motivation: value.motivation, proactive: value.proactive,
        // The three city_* columns exist only after living_city_memory. While the City is frozen they are never written.
        ...(cityConstructionEnabled() ? { city_preview: value.city_preview, city_preview_motion: value.city_preview_motion, city_life: value.city_life } : {}),
        updated_at: new Date().toISOString() });
    if (result.error) return false;
    revalidatePath("/app", "layout"); return true;
  } catch { return false; }
}

/** Save only the requested City flag; never persist an unsaved appearance draft. */
export async function saveCityPreference(key: "city_preview" | "city_preview_motion" | "city_life", value: boolean): Promise<boolean> {
  if (!cityConstructionEnabled() || !["city_preview", "city_preview_motion", "city_life"].includes(key) || typeof value !== "boolean") return false;
  try {
    const student = await companionStudent(); if (!student) return false;
    const table = student.client.from("study_experience_preferences");
    const ensured = await table.upsert({user_id:student.user.id}, {onConflict:"user_id",ignoreDuplicates:true});
    if (ensured.error) return false;
    const patch: Database["public"]["Tables"]["study_experience_preferences"]["Update"] = {updated_at:new Date().toISOString()};
    patch[key] = value;
    const result = await student.client.from("study_experience_preferences").update(patch).eq("user_id",student.user.id).select("user_id").maybeSingle();
    if (result.error || result.data?.user_id !== student.user.id) return false;
    revalidatePath("/app","layout"); return true;
  } catch { return false; }
}
