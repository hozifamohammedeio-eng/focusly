import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { cityV2Live } from "./flag";
import { cityV2Read, isBuildingId, type CityV2Read } from "./state";

type Client = Awaited<ReturnType<typeof createClient>>;

/** With the flag off this answers "legacy" without touching the database, so the app stays exactly as it is. */
export async function readCityV2(client: Client): Promise<CityV2Read> {
  if (!cityV2Live()) return { kind: "legacy" };
  try {
    const { data, error } = await client.rpc("get_city_v2");
    if (error) { console.error("city_v2_read_failed", { code: error.code }); return { kind: "error" }; }
    const read = cityV2Read(data);
    if (read.kind === "error") console.error("city_v2_invalid_state");
    return read;
  } catch { return { kind: "error" }; }
}

/**
 * Saves the building the timer showed just before the session starts, so the floor goes where the student was told.
 * A city failure never stops the session: it then starts without a building, and the reply says so.
 */
export async function chooseBuilding(client: Client, building: unknown): Promise<void> {
  if (building === null || !cityV2Live()) return;
  try {
    const chosen = await client.rpc("select_city_v2_building", { p_key: isBuildingId(building) ? building : null });
    if (!chosen.error) return;
    console.error("city_v2_select_failed", { code: chosen.error.code });
    await client.rpc("select_city_v2_building", { p_key: null });
  } catch { console.error("city_v2_select_request_failed"); }
}

/**
 * Claims finished sessions whose reward request never arrived. claim_focus_progression_reward gives each session one
 * reward however often it is called, so two tabs doing this together are safe. `recovered` = rewards saved just now.
 */
export async function claimMissedRewards(client: Client, read: CityV2Read): Promise<{ read: CityV2Read; recovered: string[] }> {
  const recovered: string[] = [], tried = new Set<string>();
  while (read.kind === "v2" && read.state.pendingReward && !tried.has(read.state.pendingReward) && tried.size < 5) {
    const id = read.state.pendingReward;
    tried.add(id);
    try {
      const { data, error } = await client.rpc("claim_focus_progression_reward", { p_session_id: id });
      if (error) { console.error("missed_reward_failed", { code: error.code }); break; }
      if (data && typeof data === "object" && !Array.isArray(data) && data.awarded === true) recovered.push(id);
    } catch { break; }
    read = await readCityV2(client);
  }
  return { read, recovered };
}
