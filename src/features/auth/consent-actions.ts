"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { textField } from "./validation";

export type ConsentState = { error?: "required" | "unavailable" | "expired" };

/** Records the signed-in user's age / guardian confirmation; the database sets the time. */
export async function acceptAgeConsent(_previous: ConsentState, form: FormData): Promise<ConsentState> {
  if (textField(form, "age_consent") !== "on") return { error: "required" };
  try {
    const client = await createClient();
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) return { error: "expired" };
    const accepted = await client.rpc("accept_age_consent");
    if (accepted.error) return { error: "unavailable" };
  } catch {
    return { error: "unavailable" };
  }
  revalidatePath("/", "layout");
  redirect("/app"); // /app decides whether onboarding is still needed.
}
