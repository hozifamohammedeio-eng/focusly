import { CityExperience } from "./city-experience";
import { getCityOverview } from "@/features/city/data";
import { focusStudent, getFocusProgress } from "@/features/focus/data";
import { getCityConstruction } from "@/features/city/construction-data";
import { selectConstructionTarget } from "@/features/city/construction-actions";

export default async function CityPage() {
  const student = await focusStudent();
  const [city, focus, construction] = await Promise.allSettled([getCityOverview(), getFocusProgress(), getCityConstruction()]);
  const overview = city.status === "fulfilled" ? city.value : null;
  const progress = focus.status === "fulfilled" ? focus.value : null;
  const goal = student.profile.daily_goal_minutes;
  return <CityExperience timezone={student.settings.time_zone ?? "UTC"} overview={overview} focusProgress={progress} dailyGoal={goal} construction={construction.status === "fulfilled" ? construction.value : null} saveTarget={selectConstructionTarget} />;
}
