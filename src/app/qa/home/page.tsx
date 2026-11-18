import { notFound } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { DashboardExperience } from "@/features/dashboard/experience";
import type { DashboardData } from "@/features/dashboard/data";
import { qaPreviewEnabled } from "@/features/qa/access";
import { isSupabaseConfigured } from "@/lib/env/client";
import { qaSettings } from "../qa-settings";
import type { Database } from "@/types/database";

export const dynamic = "force-dynamic";

/** Local-only visual check of the Home screen with fixture data (same guard as /qa). */
const baseSettings: Database["public"]["Tables"]["user_settings"]["Row"] = {
  user_id: "00000000-0000-4000-8000-000000000000", locale: "en", theme: "system", accent: "violet",
  focus_minutes: 25, short_break_minutes: 5, long_break_minutes: 15, time_zone: "Africa/Cairo",
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
};
const today = "2026-11-16";
const task = (id: string, title: string, status: string, minutes: number) => ({
  id, title, status, task_date: today, due_at: null, estimated_minutes: minutes, priority: "medium", subject_id: null, created_at: "2026-11-15T08:00:00Z", updated_at: "2026-11-15T08:00:00Z", due_on: null, completed_at: null, description: null, user_id: "u",
});
const data = {
  name: "Mona", now: "2026-11-16T09:00:00Z", today, zone: "Africa/Cairo", goal: 120,
  progress: {
    zone: "Africa/Cairo", today, weekStart: "2026-11-14", streak: 5, totalSeconds: 90000, totalSessions: 31,
    days: [
      { day: "2026-11-14", seconds: 5400, sessions: 3 }, { day: "2026-11-15", seconds: 7200, sessions: 4 }, { day: "2026-11-16", seconds: 2700, sessions: 2 },
    ],
    subjects: [], recent: [],
  },
  activeFocus: null,
  tasks: [task("t1", "Revise chemistry chapter 4", "todo", 40), task("t2", "Solve 10 physics problems", "todo", 30), task("t3", "Read English unit 2", "completed", 25)],
  subjects: [], challenges: null,
  achievements: { unlocked: 4, total: 9, next: null },
  city: { completedLevels: 7, totalLevels: 18, built: 4, totalBuildings: 6 },
} as unknown as DashboardData;

export default async function Page({ searchParams }: { searchParams: Promise<{ lang?: string; theme?: string; accent?: string }> }) {
  const settings = qaSettings(baseSettings, await searchParams);
  if (!qaPreviewEnabled(process.env.NODE_ENV, isSupabaseConfigured())) notFound();
  return (
    <AppShell settings={settings} name="Mona" stats={{ streak: 5, coins: 128, level: 7 }}>
      <DashboardExperience data={data} />
    </AppShell>
  );
}
