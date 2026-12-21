/**
 * Has this user confirmed their age? The database refuses every write without it (20261221150000), so this is only used
 * to send people to /consent. If it cannot be read, the page is allowed through and the database still refuses writes.
 */
type ConsentClient = { from(table: "user_consents"): { select(columns: "user_id"): { eq(column: "user_id", value: string): { maybeSingle(): PromiseLike<{ data: unknown; error: unknown }> } } } };

export async function needsAgeConsent(client: unknown, userId: string): Promise<boolean> {
  try {
    const { data, error } = await (client as ConsentClient).from("user_consents").select("user_id").eq("user_id", userId).maybeSingle();
    return !error && !data;
  } catch {
    return false;
  }
}
