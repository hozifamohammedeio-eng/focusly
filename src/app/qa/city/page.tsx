import { notFound } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { CityExperience } from "@/app/app/city/city-experience";
import { buildingCatalog } from "@/features/city/domain";
import type { CityOverview } from "@/features/city/overview";
import type { ConstructionState } from "@/features/city/construction";
import type { Progress } from "@/features/focus/logic";
import { qaPreviewEnabled } from "@/features/qa/access";
import { isSupabaseConfigured } from "@/lib/env/client";
import { qaSettings } from "../qa-settings";
import type { Database } from "@/types/database";

export const dynamic = "force-dynamic";

/** Local-only visual check of the City screen with fixture data (same guard as /qa). Rules and numbers are the real catalog. */
const baseSettings: Database["public"]["Tables"]["user_settings"]["Row"] = {
  user_id: "00000000-0000-4000-8000-000000000000", locale: "en", theme: "system", accent: "violet",
  focus_minutes: 25, short_break_minutes: 5, long_break_minutes: 15, time_zone: "Africa/Cairo",
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
};
const levels: Record<string, number> = { knowledge_center: 2, focus_tower: 3, library_district: 1, science_lab: 0, language_academy: 0, planner_hall: 2 };
const overview: CityOverview = {
  buildings: buildingCatalog.map((b, i) => ({ ...b, level: levels[b.key] ?? 0, autoPriority: i + 1 })),
  balances: { totalXp: 412, coins: 37, constructionPoints: 11 },
  evidence: { global_xp: 412, focus_minutes: 140, subject_xp: 180, completed_tasks: 9 },
  activity: [{ key: "focus_tower", level: 3, at: "2026-11-15T10:00:00Z", sourceRewardEventId: null }],
};
const construction: ConstructionState = {
  parts: { focus_tower: 12, knowledge_center: 8, library_district: 4, science_lab: 0, language_academy: 1, planner_hall: 6 },
  target: "science_lab", pending: null, active: null, activity: [],
};
/** Focus progress for the fallback scene (today's minutes, streak, goal). Fixture values only. */
const focusProgress: Progress = {
  zone: "Africa/Cairo", today: "2026-11-16", weekStart: "2026-11-14", streak: 5, totalSeconds: 90000, totalSessions: 31,
  days: [{ day: "2026-11-16", seconds: 4500, sessions: 3 }], subjects: [], recent: [],
};

/**
 * ?scene=fallback renders the frozen-release City: construction=null, so the page shows the Papercut Focus Tower,
 * the six-building map and the details sheet. ?tower=0..3 sets the Focus Tower level (stage).
 * Without parameters it renders the 3D City fixture used earlier.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ scene?: string; tower?: string; lang?: string; theme?: string; accent?: string }> }) {
  if (!qaPreviewEnabled(process.env.NODE_ENV, isSupabaseConfigured())) notFound();
  const query = await searchParams;
  const { scene, tower } = query;
  const settings = qaSettings(baseSettings, query);
  const fallback = scene === "fallback";
  const level = Number(tower);
  const shown: CityOverview = tower !== undefined && Number.isInteger(level) && level >= 0 && level <= 3
    ? { ...overview, buildings: overview.buildings.map(b => b.key === "focus_tower" ? { ...b, level } : b) }
    : overview;
  return (
    <AppShell settings={settings} name="Mona" stats={{ streak: 5, coins: 37, level: 7 }}>
      <CityExperience timezone="Africa/Cairo" overview={shown} construction={fallback ? null : construction}
        {...(fallback ? { focusProgress, dailyGoal: 120 } : {})} />
    </AppShell>
  );
}
