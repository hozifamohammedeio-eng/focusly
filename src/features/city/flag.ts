/**
 * Release flag for the 3D City construction feature (database migrations
 * city_construction_3d and living_city_memory).
 *
 * Server-side only: read it in server components, server actions and server
 * modules, and pass the boolean to client components as a prop. It is
 * deliberately NOT a NEXT_PUBLIC_ variable.
 *
 * Default OFF: only the exact value "true" turns it on. Unset, empty or any
 * other value keeps the feature off, so a deploy without the migrations is safe.
 * Reward logic and FOCUSLY2_REWARDS_ENABLED are independent of this flag.
 */
export function cityConstructionEnabled(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return env.FOCUSLY_CITY_CONSTRUCTION === "true";
}
