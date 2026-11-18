import { notFound } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { qaPreviewEnabled } from "@/features/qa/access";
import { isSupabaseConfigured } from "@/lib/env/client";
import { qaSettings } from "../qa-settings";
import type { Database } from "@/types/database";

export const dynamic = "force-dynamic";

/** Local-only visual check of the app shell with fixture data (same guard as /qa: development, Supabase unconfigured). */
const baseSettings: Database["public"]["Tables"]["user_settings"]["Row"] = {
  user_id: "00000000-0000-4000-8000-000000000000",
  locale: "en",
  theme: "system",
  accent: "violet",
  focus_minutes: 25,
  short_break_minutes: 5,
  long_break_minutes: 15,
  time_zone: "Africa/Cairo",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ lang?: string; theme?: string; accent?: string }> }) {
  const settings = qaSettings(baseSettings, await searchParams);
  if (!qaPreviewEnabled(process.env.NODE_ENV, isSupabaseConfigured())) notFound();
  return (
    <AppShell settings={settings} name="Mona" stats={{ streak: 5, coins: 128, level: 7 }}>
      <main id="main" className="study-main" style={{ padding: "24px" }}>
        <h1 style={{ fontFamily: "var(--fx-font-display)", fontSize: "2rem", margin: 0 }}>Shell preview</h1>
        <p>Fixture content. Local QA only: this page is a 404 when Supabase is configured or in production.</p>
      </main>
    </AppShell>
  );
}
