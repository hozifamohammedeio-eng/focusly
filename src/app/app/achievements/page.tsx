import { getAchievements } from "@/features/progression/data";
import { SectionTabs } from "@/components/shell/section-tabs";
import { achievementViews } from "@/features/progression/achievement-view";
import { AchievementsExperience } from "./achievements-experience";

export default async function AchievementsPage() {
  const result = await getAchievements();
  return <><SectionTabs group="me" /><AchievementsExperience views={result.kind === "authenticated"
    ? achievementViews(result.progress, result.unlocked) : null} /></>;
}
