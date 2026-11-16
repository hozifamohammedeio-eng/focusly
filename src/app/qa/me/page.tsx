import { notFound } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { SectionTabs } from "@/components/shell/section-tabs";
import { StatisticsExperience } from "@/app/app/statistics/statistics-experience";
import { qaPreviewEnabled } from "@/features/qa/access";
import { isSupabaseConfigured } from "@/lib/env/client";
import type { Progress } from "@/features/focus/logic";
import type { Database } from "@/types/database";

export const dynamic = "force-dynamic";

/** Local-only visual check of the Me screen (Progress tab) with fixture data (same guard as /qa). */
const settings: Database["public"]["Tables"]["user_settings"]["Row"] = {
  user_id: "00000000-0000-4000-8000-000000000000", locale: "en", theme: "system", accent: "violet",
  focus_minutes: 25, short_break_minutes: 5, long_break_minutes: 15, time_zone: "Africa/Cairo",
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
};
const progress: Progress = {
  zone: "Africa/Cairo", today: "2026-11-16", weekStart: "2026-11-14", streak: 5, totalSeconds: 90000, totalSessions: 31,
  days: [
    { day: "2026-11-14", seconds: 5400, sessions: 3 }, { day: "2026-11-15", seconds: 7200, sessions: 4 }, { day: "2026-11-16", seconds: 2700, sessions: 2 },
  ],
  subjects: [{ subject_id: "s1", seconds: 40000 }, { subject_id: "s2", seconds: 30000 }],
  recent: [{ id: "r1", subject_id: "s1", duration_seconds: 1500, ended_at: "2026-11-16T08:00:00Z" }],
};
const subjects = [
  { id: "s1", user_id: "u", name: "Chemistry", color: "#3DC4B2", sort_order: 1, archived_at: null, created_at: "2026-11-01T00:00:00Z", updated_at: "2026-11-01T00:00:00Z" },
  { id: "s2", user_id: "u", name: "Physics", color: "#B7A6FF", sort_order: 2, archived_at: null, created_at: "2026-11-01T00:00:00Z", updated_at: "2026-11-01T00:00:00Z" },
];

export default function Page() {
  if (!qaPreviewEnabled(process.env.NODE_ENV, isSupabaseConfigured())) notFound();
  return (
    <AppShell settings={settings} name="Mona" stats={{ streak: 5, coins: 128, level: 7 }}>
      <SectionTabs group="me" />
      <main id="main" className="study-main"><StatisticsExperience progress={progress} subjects={subjects} /></main>
    </AppShell>
  );
}
