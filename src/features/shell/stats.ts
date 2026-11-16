import "server-only";

import { getIdentity } from "@/features/auth/session";
import { getFocusProgress } from "@/features/focus/data";
import { calculateLevelProgress } from "@/features/progression/levels";

/** Read-only numbers for the top bar. `null` means "unavailable": the chip is hidden, never faked. */
export type ShellStats = { streak: number | null; coins: number | null; level: number | null };

export async function getShellStats(): Promise<ShellStats> {
  const stats: ShellStats = { streak: null, coins: null, level: null };
  const identity = await getIdentity();
  if (identity.kind !== "authenticated") return stats;

  const [progress, profile] = await Promise.allSettled([
    getFocusProgress(),
    identity.client
      .from("progression_profiles")
      .select("total_xp, coins")
      .eq("user_id", identity.user.id)
      .maybeSingle(),
  ]);

  if (progress.status === "fulfilled" && Number.isSafeInteger(progress.value.streak) && progress.value.streak >= 0) {
    stats.streak = progress.value.streak;
  }
  // A missing progression table (migrations not applied) returns an error: leave coins and level hidden.
  if (profile.status === "fulfilled" && !profile.value.error) {
    const row = profile.value.data;
    const xp = Number(row?.total_xp ?? 0);
    const coins = Number(row?.coins ?? 0);
    if (Number.isSafeInteger(xp) && xp >= 0 && Number.isSafeInteger(coins) && coins >= 0) {
      stats.coins = coins;
      stats.level = calculateLevelProgress(xp).level;
    }
  }
  return stats;
}
