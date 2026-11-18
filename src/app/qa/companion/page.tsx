import { notFound } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { qaPreviewEnabled } from "@/features/qa/access";
import { isSupabaseConfigured } from "@/lib/env/client";
import { COMPANION_STATES, type CompanionState } from "@/features/study-companion/state";
import { qaSettings } from "../qa-settings";
import { QACompanion } from "./qa-companion";
import type { Database } from "@/types/database";

export const dynamic = "force-dynamic";

const baseSettings: Database["public"]["Tables"]["user_settings"]["Row"] = {
  user_id: "00000000-0000-4000-8000-000000000000", locale: "en", theme: "system", accent: "violet",
  focus_minutes: 25, short_break_minutes: 5, long_break_minutes: 15, time_zone: "Africa/Cairo",
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
};

/** Local-only: /qa/companion?view=closed|open|setup|sheet&state=happy|focus|celebrate|sleepy|thinking (same guard as /qa). */
export default async function Page({ searchParams }: { searchParams: Promise<{ lang?: string; theme?: string; accent?: string; view?: string; state?: string }> }) {
  const query = await searchParams;
  const settings = qaSettings(baseSettings, query);
  if (!qaPreviewEnabled(process.env.NODE_ENV, isSupabaseConfigured())) notFound();
  const state = (COMPANION_STATES as readonly string[]).includes(query.state ?? "") ? (query.state as CompanionState) : "happy";
  return (
    <AppShell settings={settings} name="Mona" stats={{ streak: 5, coins: 128, level: 7 }}>
      <QACompanion view={query.view ?? "closed"} state={state} />
    </AppShell>
  );
}
