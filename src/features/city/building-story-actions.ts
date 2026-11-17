"use server";
import { createClient } from "@/lib/supabase/server";
import { isBuildingKey } from "./construction";
import { buildingStory, type BuildingStory } from "./building-story-model";
import { cityConstructionEnabled } from "./flag";
export async function getBuildingStory(key: string): Promise<BuildingStory | null> {
 if (!cityConstructionEnabled() || !isBuildingKey(key)) return null;
 try {
  const client=await createClient();
  const identity=await client.auth.getUser();
  if(identity.error || !identity.data.user) return null;
  const {data,error}=await client.rpc("get_city_building_story",{p_key:key});
  return error ? null : buildingStory(data);
 } catch { return null; }
}