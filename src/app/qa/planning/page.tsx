import { notFound } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { SectionTabs } from "@/components/shell/section-tabs";
import { Workspace } from "@/features/planning/workspace";
import type { PlanningData } from "@/features/planning/data";
import { qaPreviewEnabled } from "@/features/qa/access";
import { isSupabaseConfigured } from "@/lib/env/client";
import { qaSettings } from "../qa-settings";
import type { Database } from "@/types/database";

export const dynamic = "force-dynamic";

/** Local-only visual check of Tasks, Subjects, Planner and Calendar with fixture data (same guard as /qa). */
const baseSettings: Database["public"]["Tables"]["user_settings"]["Row"] = {
  user_id: "00000000-0000-4000-8000-000000000000", locale: "en", theme: "system", accent: "violet",
  focus_minutes: 25, short_break_minutes: 5, long_break_minutes: 15, time_zone: "Africa/Cairo",
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
};
const base = { user_id: "u", created_at: "2026-11-01T08:00:00Z", updated_at: "2026-11-01T08:00:00Z" };
const subjects = [
  { ...base, id: "s1", name: "Chemistry", color: "#ee9627", sort_order: 1, archived_at: null },
  { ...base, id: "s2", name: "Physics", color: "#3f88e8", sort_order: 2, archived_at: null },
  { ...base, id: "s3", name: "English", color: "#2fae74", sort_order: 3, archived_at: null },
];
const task = (id: string, title: string, status: string, subject_id: string, minutes: number) => ({
  ...base, id, title, status, subject_id, priority: "medium", notes: null, due_at: null, due_on: null, task_date: "2026-11-16", estimated_minutes: minutes, completed_at: status === "completed" ? "2026-11-16T07:00:00Z" : null,
});
const tasks = [task("t1", "Revise chapter 4", "todo", "s1", 40), task("t2", "Solve 10 problems", "todo", "s2", 30), task("t3", "Read unit 2", "completed", "s3", 25)];
const blocks = [
  { ...base, id: "b1", subject_id: "s1", title: "Chemistry revision", starts_at: "2026-11-16T14:00:00Z", ends_at: "2026-11-16T15:00:00Z", repeat_weekly: false, time_zone: "Africa/Cairo", notes: null, task_id: null },
  { ...base, id: "b2", subject_id: "s2", title: "Physics practice", starts_at: "2026-11-17T15:00:00Z", ends_at: "2026-11-17T16:00:00Z", repeat_weekly: false, time_zone: "Africa/Cairo", notes: null, task_id: null },
];
const data = {
  profile: { display_name: "Mona", daily_goal_minutes: 120, onboarding_completed: true }, settings: baseSettings, email: "mona@example.com",
  subjects, tasks, blocks, now: "2026-11-16T09:00:00Z", selectedDay: "2026-11-16", zone: "Africa/Cairo",
} as unknown as PlanningData;

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string; lang?: string; theme?: string; accent?: string }> }) {
  if (!qaPreviewEnabled(process.env.NODE_ENV, isSupabaseConfigured())) notFound();
  const query = await searchParams;
  const { view } = query;
  const settings = qaSettings(baseSettings, query);
  const v = view === "subjects" || view === "planner" || view === "calendar" ? view : "tasks";
  return (
    <AppShell settings={settings} name="Mona" stats={{ streak: 5, coins: 128, level: 7 }}>
      <SectionTabs group={v === "planner" || v === "calendar" ? "planner" : "tasks"} />
      <Workspace data={data} view={v} />
    </AppShell>
  );
}
