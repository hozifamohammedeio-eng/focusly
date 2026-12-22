/**
 * Release flag for the Living City 3D (floors model). Server-side only; pass the boolean to clients as a prop.
 * Default OFF: only the exact value "true" turns it on. Independent of FOCUSLY_CITY_CONSTRUCTION
 * (the superseded 6-building construction feature) and of the reward rules.
 */
export function cityV2Enabled(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return env.FOCUSLY_CITY_V2 === "true";
}

/**
 * Whether the app uses the new city at all. A floor is saved together with the session's reward, so without
 * rewards nothing could ever be built: the app then stays exactly as it is today.
 */
export function cityV2Live(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return cityV2Enabled(env) && env.FOCUSLY2_REWARDS_ENABLED === "true";
}

/**
 * The C1 demo preview page exists only in local development with the flag on. It shows demo data,
 * reads and writes nothing, and returns 404 in production whatever the flag says.
 */
export function cityPreviewEnabled(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return env.NODE_ENV === "development" && cityV2Enabled(env);
}
