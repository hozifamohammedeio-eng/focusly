import type { ReactNode } from "react";
import { focusStudent } from "@/features/focus/data";
import { PlanningShell } from "@/features/planning/shell";
import { LiveStudyContext } from "@/features/planning/live-context";
import { ExperienceProvider } from "@/features/study-continuity/experience-provider";
import { experiencePreferences } from "@/features/study-continuity/preference-actions";
import { dayInZone } from "@/features/planning/logic";
export const dynamic = "force-dynamic";
export default async function Layout({ children }: { children: ReactNode }) {
  const data = await focusStudent();
  const zone = data.settings.time_zone || "UTC";
  return <ExperienceProvider key={data.user.id} initial={await experiencePreferences()}><PlanningShell settings={data.settings}><LiveStudyContext owner={data.user.id} zone={zone} today={dayInZone(new Date().toISOString(), zone)} />{children}</PlanningShell></ExperienceProvider>;
}
