"use server";
import { revalidatePath } from "next/cache";
import { companionStudent } from "@/features/study-companion/data";
import { experienceDefaults, validExperience, type ExperiencePreferences } from "./preferences";

export async function experiencePreferences(): Promise<ExperiencePreferences | null> {
  try {
    const student = await companionStudent(); if (!student) return null;
    const result = await student.client.from("study_experience_preferences").select("*").eq("user_id", student.user.id).maybeSingle();
    if (result.error) return null;
    if (!result.data) return experienceDefaults;
    const { glass_opacity, background, density, response_length, motivation, proactive } = result.data;
    return { glass_opacity, background, density, response_length, motivation, proactive };
  } catch { return null; }
}

export async function saveExperience(value: ExperiencePreferences, remove = false): Promise<boolean> {
  if (!validExperience(value)) return false;
  try {
    const student = await companionStudent(); if (!student) return false;
    const result = remove ? await student.client.from("study_experience_preferences").delete().eq("user_id", student.user.id)
      : await student.client.from("study_experience_preferences").upsert({ user_id: student.user.id,
        glass_opacity: value.glass_opacity, background: value.background, density: value.density,
        response_length: value.response_length, motivation: value.motivation, proactive: value.proactive, updated_at: new Date().toISOString() });
    if (result.error) return false;
    revalidatePath("/app", "layout"); return true;
  } catch { return false; }
}
