import "server-only";
import { createClient } from "@/lib/supabase/server";
import { constructionState, type ConstructionState } from "./construction";
import { cityConstructionEnabled } from "./flag";

export async function getCityConstruction(): Promise<ConstructionState | null> {
  // Frozen release: never call the RPC while the construction migrations are not applied.
  if (!cityConstructionEnabled()) return null;
  try {
    const client = await createClient();
    const { data, error } = await client.rpc("get_city_construction");
    return error ? null : constructionState(data);
  } catch { return null; }
}
