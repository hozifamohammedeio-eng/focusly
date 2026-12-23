import { planningData } from "@/features/planning/data";
import { Workspace, type SubjectStudy } from "@/features/planning/workspace";
import { progressData } from "@/features/focus/data";
import { SectionTabs } from "@/components/shell/section-tabs";

/** The study time of each subject is decoration here: if it cannot be read, the page still works without it. */
async function subjectStudy(): Promise<SubjectStudy | null> {
  try {
    const { progress } = await progressData();
    return { total: progress.totalSeconds, seconds: Object.fromEntries(progress.subjects.flatMap(row => row.subject_id ? [[row.subject_id, row.seconds]] : [])) };
  } catch { return null; }
}
export default async function Page() {
  const data = await planningData("subjects");
  return <><SectionTabs group="tasks" /><Workspace data={data} view="subjects" study={await subjectStudy()} /></>;
}
