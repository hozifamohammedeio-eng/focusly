import { notFound } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { SectionTabs } from "@/components/shell/section-tabs";
import { StatisticsExperience } from "@/app/app/statistics/statistics-experience";
import { ChallengesExperience } from "@/app/app/challenges/challenges-experience";
import { AchievementsExperience } from "@/app/app/achievements/achievements-experience";
import { ProfileView } from "@/features/profile/profile-ui";
import { achievementViews } from "@/features/progression/achievement-view";
import { achievementCatalog } from "@/features/progression/achievements";
import { qaPreviewEnabled } from "@/features/qa/access";
import { isSupabaseConfigured } from "@/lib/env/client";
import { qaSettings } from "../qa-settings";
import type { Progress } from "@/features/focus/logic";
import type { Database } from "@/types/database";

export const dynamic = "force-dynamic";

/** Local-only visual check of the Me screen tabs with fixture data (same guard as /qa). ?tab=progress|challenges|achievements|profile */
const baseSettings: Database["public"]["Tables"]["user_settings"]["Row"] = {
  user_id: "00000000-0000-4000-8000-000000000000", locale: "en", theme: "system", accent: "violet",
  focus_minutes: 25, short_break_minutes: 5, long_break_minutes: 15, time_zone: "Africa/Cairo",
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
} as Database["public"]["Tables"]["user_settings"]["Row"];
const progress: Progress = {
  zone: "Africa/Cairo", today: "2026-11-16", weekStart: "2026-11-14", streak: 5, totalSeconds: 90000, totalSessions: 31,
  days: [
    { day: "2026-11-14", seconds: 5400, sessions: 3 }, { day: "2026-11-15", seconds: 7200, sessions: 4 }, { day: "2026-11-16", seconds: 2700, sessions: 2 },
  ],
  subjects: [{ subject_id: "s1", seconds: 40000 }, { subject_id: "s2", seconds: 30000 }],
  recent: [{ id: "r1", subject_id: "s1", duration_seconds: 1500, ended_at: "2026-11-16T08:00:00Z" }],
};
const subjects = [
  { id: "s1", user_id: "u", name: "Chemistry", color: "#ee9627", sort_order: 1, archived_at: null, created_at: "2026-11-01T00:00:00Z", updated_at: "2026-11-01T00:00:00Z" },
  { id: "s2", user_id: "u", name: "Physics", color: "#3f88e8", sort_order: 2, archived_at: null, created_at: "2026-11-01T00:00:00Z", updated_at: "2026-11-01T00:00:00Z" },
];
const challenges = [
  { challenge_key: "daily_focus_25", progress: 15, target: 25, completed: false, starts_at: "2026-11-16T00:00:00Z", ends_at: "2026-11-17T00:00:00Z" },
  { challenge_key: "daily_tasks_2", progress: 2, target: 2, completed: true, starts_at: "2026-11-16T00:00:00Z", ends_at: "2026-11-17T00:00:00Z" },
  { challenge_key: "weekly_focus_180", progress: 95, target: 180, completed: false, starts_at: "2026-11-14T00:00:00Z", ends_at: "2026-11-21T00:00:00Z" },
  { challenge_key: "weekly_subjects_2", progress: 1, target: 2, completed: false, starts_at: "2026-11-14T00:00:00Z", ends_at: "2026-11-21T00:00:00Z" },
];
const targets = [1, 5, 60, 300, 1, 10, 2, 5, 2];
const evidence = achievementCatalog.map((a, i) => ({ achievement_key: a.key, progress: i < 4 ? targets[i]! : Math.min(Math.max((targets[i] ?? 1) - 1, 0), i), target: targets[i] ?? 1 }));
const unlocked = evidence.filter((e) => e.progress >= e.target).map((e, i) => ({ achievementKey: e.achievement_key, unlockedAt: `2026-11-1${i}T09:00:00Z` }));
const profile = { id: "u", display_name: "Mona", daily_goal_minutes: 120, onboarding_completed: true, education_stage: null, education_year: null } as unknown as Parameters<typeof ProfileView>[0]["profile"];

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string; lang?: string; theme?: string; accent?: string }> }) {
  if (!qaPreviewEnabled(process.env.NODE_ENV, isSupabaseConfigured())) notFound();
  const query = await searchParams;
  const { tab = "progress" } = query;
  const settings = qaSettings(baseSettings, query);
  return (
    <AppShell settings={settings} name="Mona" stats={{ streak: 5, coins: 128, level: 7 }}>
      <SectionTabs group="me" />
      {tab === "challenges" ? <ChallengesExperience challenges={challenges} timeZone="Africa/Cairo" />
        : tab === "achievements" ? <AchievementsExperience views={achievementViews(evidence as never, unlocked as never)} />
        : tab === "profile" ? <ProfileView profile={profile} email="mona@example.com" subjectsCount={2} progress={progress} />
        : <main id="main" className="study-main"><StatisticsExperience progress={progress} subjects={subjects} /></main>}
    </AppShell>
  );
}
