/** Server-side per-user AI limits. The counting and the limits live in the database (consume_ai_quota). */
export type AiFeature = "companion" | "planner" | "weekly_report";
export type QuotaResult = { allowed: true } | { allowed: false; reason: "day" | "minute" | "unavailable" };

type RpcClient = { rpc(name: "consume_ai_quota", args: { p_feature: string }): PromiseLike<{ data: unknown; error: unknown }> };

/**
 * Call immediately before a request to an AI provider, with the signed-in user's client. Fails CLOSED: if the counter
 * cannot be read (function missing, database error, odd reply) no provider request may be made.
 */
export async function consumeAiQuota(client: unknown, feature: AiFeature): Promise<QuotaResult> {
  try {
    const { data, error } = await (client as RpcClient).rpc("consume_ai_quota", { p_feature: feature });
    if (!error && data && typeof data === "object") {
      const reply = data as { allowed?: unknown; reason?: unknown };
      if (reply.allowed === true) return { allowed: true };
      if (reply.allowed === false && (reply.reason === "day" || reply.reason === "minute")) return { allowed: false, reason: reply.reason };
    }
  } catch { /* reported as unavailable below */ }
  return { allowed: false, reason: "unavailable" };
}

export const AI_LIMIT_MESSAGE = {
  day: { ar: "وصلت للحد اليومي للمساعد الذكي. جرّب تاني بكرة.", en: "You've reached today's AI limit. Please try again tomorrow." },
  minute: { ar: "طلبات كتير ورا بعض. استنى دقيقة وجرّب تاني.", en: "Too many requests in a row. Wait a minute and try again." },
  unavailable: { ar: "مساعد الذكاء الاصطناعي مش متاح دلوقتي.", en: "The AI assistant isn't available right now." },
} as const;
