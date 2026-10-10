import "server-only";
import { createClient } from "@/lib/supabase/server";
import { constructionState, type ConstructionState } from "./construction";

export async function getCityConstruction(): Promise<ConstructionState | null> {
  try {
    const client = await createClient();
    const { data, error } = await client.rpc("get_city_construction");
    return error ? null : constructionState(data);
  } catch { return null; }
}
