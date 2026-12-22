"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { UUID } from "@/features/planning/logic";
import { cityV2Live } from "./flag";
import { claimMissedRewards, readCityV2 } from "./server";
import { isBuildingId, type CityV2Read } from "./state";
import { UPGRADE_COUNT } from "./model";

async function student() {
  if (!cityV2Live()) return null;
  const client = await createClient();
  const { data, error } = await client.auth.getUser();
  return error || !data.user ? null : client;
}

export type UpgradeReply = { result: "ok" | "not_enough_coins" | "changed" | "failed"; read: CityV2Read | null };

/** Price, balance and order are checked and charged by the database in one transaction; requestId makes a repeat free. */
export async function upgradeCityBuilding(building: string, tier: number, requestId: string): Promise<UpgradeReply> {
  if (!isBuildingId(building) || !Number.isInteger(tier) || tier < 1 || tier > UPGRADE_COUNT || !UUID.test(requestId)) return { result: "failed", read: null };
  try {
    const client = await student();
    if (!client) return { result: "failed", read: null };
    const { error } = await client.rpc("upgrade_city_v2_building", { p_key: building, p_tier: tier, p_request_id: requestId });
    if (error) console.error("city_v2_upgrade_failed", { code: error.code });
    else revalidatePath("/app", "layout");
    const result = !error ? "ok" : error.message === "not_enough_coins" ? "not_enough_coins"
      : error.message === "upgrade_not_next" || error.message === "building_not_complete" ? "changed" : "failed";
    return { result, read: await readCityV2(client) };
  } catch { return { result: "failed", read: null }; }
}

export async function markCitySeen(what: "intro" | "legacy_notice"): Promise<{ ok: boolean }> {
  if (what !== "intro" && what !== "legacy_notice") return { ok: false };
  try {
    const client = await student();
    if (!client) return { ok: false };
    const { error } = await client.rpc("mark_city_v2_seen", { p_what: what });
    // Without this, the browser's Back button could reopen a cached page that still says "not seen".
    if (!error) revalidatePath("/app/city");
    return { ok: !error };
  } catch { return { ok: false }; }
}

/** The browser sends no session id: the server finds this student's own missed rewards itself. */
export async function recoverCityRewards(): Promise<{ read: CityV2Read; recovered: number } | null> {
  try {
    const client = await student();
    if (!client) return null;
    const { read, recovered } = await claimMissedRewards(client, await readCityV2(client));
    if (recovered.length) revalidatePath("/app", "layout");
    return { read, recovered: recovered.length };
  } catch { return null; }
}
