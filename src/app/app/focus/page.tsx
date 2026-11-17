import { focusStudent, progressData } from "@/features/focus/data";
import { planningData } from "@/features/planning/data";
import { FocusTimer } from "@/features/focus/timer";
import { ConstructionTarget } from "@/features/city/construction-target";
import { getCityConstruction } from "@/features/city/construction-data";
import { retryConstructionReward, selectConstructionTarget } from "@/features/city/construction-actions";
import { studyReflections } from "@/features/study-continuity/actions";
import { cityConstructionEnabled } from "@/features/city/flag";
export default async function Page({ searchParams }: { searchParams: Promise<{ task?: string; subject?: string }> }) {
  const query = await searchParams;
  const cityEnabled = cityConstructionEnabled();
  const [student, data, stats, construction, reflections] = await Promise.all([
    focusStudent(),
    planningData("focus"),
    progressData(),
    getCityConstruction(),
    studyReflections(),
  ]);
  return (
    <>{cityEnabled && <ConstructionTarget chooseTarget={selectConstructionTarget} state={construction} retryReward={retryConstructionReward} />}
    <FocusTimer
      key={student.user.id}
      userId={student.user.id}
      settings={student.settings}
      subjects={data.subjects}
      tasks={data.tasks}
      initialTask={data.tasks.find(task => task.id === query.task && task.status !== "completed")?.id}
      initialSubject={data.subjects.find(subject => subject.id === query.subject)?.id}
      reflections={reflections}
      construction={construction}
      progress={stats.progress}
      goal={student.profile.daily_goal_minutes ?? 120}
    /></>
  );
}
