import { progressData } from "@/features/focus/data";
import { SectionTabs } from "@/components/shell/section-tabs";
import { WeeklyAiReport } from "@/features/focus/weekly-ai-report";
import { aiEnabled } from "@/features/ai/switch";
import { StatisticsExperience } from "./statistics-experience";
import { studyReflections } from "@/features/study-continuity/actions";
import { ReviewList } from "@/features/study-continuity/reflections";

export default async function Page() {
  const { progress, subjects, settings } =
    await progressData();

  return (
    <main id="main" className="study-main">
      <SectionTabs group="me" />
      <StatisticsExperience progress={progress} subjects={subjects} />
      <ReviewList rows={await studyReflections()} />
      {progress.totalSessions > 0 && <WeeklyAiReport
        aiEnabled={aiEnabled()}
        locale={
          settings.locale === "ar"
            ? "ar"
            : "en"
        }
      />}

    </main>
  );
}
