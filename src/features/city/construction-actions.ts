"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isBuildingKey } from "./construction";
import type { ConstructionAward, ConstructionState } from "./construction";
import { getCityConstruction } from "./construction-data";
import { UUID } from "@/features/planning/logic";
import { cityConstructionEnabled } from "./flag";

export async function selectConstructionTarget(key: string): Promise<{ ok: boolean }> {
  if (!cityConstructionEnabled() || !isBuildingKey(key)) return { ok: false };
  try {
    const client = await createClient();
    const { data: auth, error: authError } = await client.auth.getUser();
    if (authError || !auth.user) return { ok: false };
    const { error } = await client.rpc("select_city_construction_target", { p_key: key });
    if (error) return { ok: false };
    revalidatePath("/app/city"); revalidatePath("/app/focus");
    return { ok: true };
  } catch { return { ok: false }; }
}

export async function retryConstructionReward(sessionId: string): Promise<{ ok: boolean; state?: ConstructionState; part?: ConstructionAward | null }> {
  if (!cityConstructionEnabled() || !UUID.test(sessionId) || process.env.FOCUSLY2_REWARDS_ENABLED !== "true") return { ok: false };
  try {
    const client = await createClient();
    const { data: auth, error } = await client.auth.getUser();
    if (error || !auth.user) return { ok: false };
    const before = await getCityConstruction();
    if (before?.pending !== sessionId) return { ok: false };
    const reward = await client.rpc("claim_focus_progression_reward", { p_session_id: sessionId });
    if (reward.error) return { ok: false };
    const state = await getCityConstruction();
    if (!state) return { ok: false };
    const newlyAwarded = reward.data && typeof reward.data === "object" && !Array.isArray(reward.data) && reward.data.awarded === true;
    const part = newlyAwarded ? state.activity.find(a => a.sessionId === sessionId) ?? null : null;
    for (const path of ["/app", "/app/city", "/app/focus", "/app/challenges", "/app/achievements", "/app/statistics"]) revalidatePath(path);
    return { ok: true, state, part };
  } catch { return { ok: false }; }
}
