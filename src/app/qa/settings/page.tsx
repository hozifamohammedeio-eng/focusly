import { notFound } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { SettingsPanel } from "@/features/profile/profile-ui";
import { qaPreviewEnabled } from "@/features/qa/access";
import { isSupabaseConfigured } from "@/lib/env/client";
import { qaSettings } from "../qa-settings";
import type { Database } from "@/types/database";

export const dynamic = "force-dynamic";

/** Local-only visual check of Settings with fixture data (same guard as /qa). */
const baseSettings: Database["public"]["Tables"]["user_settings"]["Row"] = {
  user_id: "00000000-0000-4000-8000-000000000000", locale: "en", theme: "system", accent: "violet",
  focus_minutes: 25, short_break_minutes: 5, long_break_minutes: 15, time_zone: "Africa/Cairo",
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
};
const profile = { id: "u", display_name: "Mona", daily_goal_minutes: 120, onboarding_completed: true, education_stage: null, education_year: null } as unknown as Parameters<typeof SettingsPanel>[0]["profile"];

export default async function Page({ searchParams }: { searchParams: Promise<{ lang?: string; theme?: string; accent?: string }> }) {
  const settings = qaSettings(baseSettings, await searchParams);
  if (!qaPreviewEnabled(process.env.NODE_ENV, isSupabaseConfigured())) notFound();
  return (
    <AppShell settings={settings} name="Mona" stats={{ streak: 5, coins: 128, level: 7 }}>
      <main id="main" className="study-main"><SettingsPanel profile={profile} settings={settings} email="mona@example.com" /></main>
    </AppShell>
  );
}
