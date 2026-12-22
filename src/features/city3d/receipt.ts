/** Coins of a reward given just now. A repeated or unclear answer is not a new reward. */
export function coinsFromClaim(value: unknown): number | null {
  const claim = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const reward = claim.awarded === true && claim.reward && typeof claim.reward === "object" ? claim.reward as Record<string, unknown> : {};
  return Number.isSafeInteger(reward.coins) && (reward.coins as number) > 0 ? reward.coins as number : null;
}
