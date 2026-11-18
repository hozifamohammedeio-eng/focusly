import { notFound } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { FocusDial } from "@/features/focus/timer";
import { qaPreviewEnabled } from "@/features/qa/access";
import { isSupabaseConfigured } from "@/lib/env/client";
import { qaSettings } from "../qa-settings";
import type { Database } from "@/types/database";

export const dynamic = "force-dynamic";

/** Local-only visual check of the Focus Orb at several progress levels (same guard as /qa). */
const baseSettings: Database["public"]["Tables"]["user_settings"]["Row"] = {
  user_id: "00000000-0000-4000-8000-000000000000", locale: "en", theme: "system", accent: "violet",
  focus_minutes: 25, short_break_minutes: 5, long_break_minutes: 15, time_zone: "Africa/Cairo",
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ lang?: string; theme?: string; accent?: string }> }) {
  const settings = qaSettings(baseSettings, await searchParams);
  if (!qaPreviewEnabled(process.env.NODE_ENV, isSupabaseConfigured())) notFound();
  return (
    <AppShell settings={settings} name="Mona" stats={{ streak: 5, coins: 128, level: 7 }}>
      <main id="main" style={{ display: "grid", gap: 32, padding: 24, gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))" }}>
        <FocusDial value="25:00" progress={1} status="Ready" ariaLabel="Focus" subject="Chemistry" task="Chapter 4" />
        <FocusDial value="12:30" progress={0.5} status="Running" ariaLabel="Focus" subject="Physics" />
        <FocusDial value="03:10" progress={0.12} status="Running" ariaLabel="Focus" />
        <FocusDial value="00:14:20" progress={null} status="Open study" ariaLabel="Focus" />
      </main>
    </AppShell>
  );
}
