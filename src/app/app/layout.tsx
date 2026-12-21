import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { needsAgeConsent } from "@/features/auth/consent";
import { focusStudent } from "@/features/focus/data";
import { AppShell } from "@/components/shell/app-shell";
import { getShellStats } from "@/features/shell/stats";
import { LiveStudyContext } from "@/features/planning/live-context";
import { ExperienceProvider } from "@/features/study-continuity/experience-provider";
import { experiencePreferences } from "@/features/study-continuity/preference-actions";
import { dayInZone } from "@/features/planning/logic";
export const dynamic = "force-dynamic";
export default async function Layout({ children }: { children: ReactNode }) {
  const data = await focusStudent();
  // Age / guardian confirmation comes first (Google accounts, and accounts created before it existed).
  if (await needsAgeConsent(data.client, data.user.id)) redirect("/consent");
  const zone = data.settings.time_zone || "UTC";
  const [preferences, stats] = await Promise.all([experiencePreferences(), getShellStats()]);
  return <ExperienceProvider key={data.user.id} initial={preferences}><AppShell settings={data.settings} name={data.profile.display_name} stats={stats}><LiveStudyContext owner={data.user.id} zone={zone} today={dayInZone(new Date().toISOString(), zone)} />{children}</AppShell></ExperienceProvider>;
}
