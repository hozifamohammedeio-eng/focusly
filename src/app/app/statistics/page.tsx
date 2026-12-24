import { progressData } from "@/features/focus/data";
import { SectionTabs } from "@/components/shell/section-tabs";
import { WeeklyAiReport } from "@/features/focus/weekly-ai-report";
import { aiEnabled } from "@/features/ai/switch";
import { StatisticsExperience } from "./statistics-experience";
import { studyReflections } from "@/features/study-continuity/actions";
import { cityV2Live } from "@/features/city3d/flag";
import frame from "@/styles/pages.module.css";

export default async function Page() {
  const [{ progress, subjects, settings, profile }, reflections] =
    await Promise.all([progressData(), studyReflections()]);

  return (
    <>
    <SectionTabs group="me" />
    <main id="main" className={`study-main ${frame.page}`}>
      <StatisticsExperience
        progress={progress}
        subjects={subjects}
        dailyGoal={profile.daily_goal_minutes}
        reflections={reflections}
        newCity={cityV2Live()}
        report={<WeeklyAiReport aiEnabled={aiEnabled()} locale={settings.locale === "ar" ? "ar" : "en"} />}
      />
    </main>
    </>
  );
}
