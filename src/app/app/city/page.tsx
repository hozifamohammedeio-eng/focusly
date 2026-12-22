import { CityExperience } from "./city-experience";
import { getCityOverview } from "@/features/city/data";
import { focusStudent, getFocusProgress } from "@/features/focus/data";
import { getCityConstruction } from "@/features/city/construction-data";
import { selectConstructionTarget } from "@/features/city/construction-actions";

import { cityV2Live } from "@/features/city3d/flag";
import { readCityV2 } from "@/features/city3d/server";
import { City3DLive, City3DUnavailable } from "@/features/city3d/city3d-live";

export default async function CityPage() {
  const student = await focusStudent();
  if (cityV2Live()) {
    const read = await readCityV2(student.client);
    if (read.kind === "v2") return <City3DLive initial={read.state} />;
    // Unknown state: say so. Showing the old city here could look like lost progress.
    if (read.kind === "error") return <City3DUnavailable />;
  }
  const [city, focus, construction] = await Promise.allSettled([getCityOverview(), getFocusProgress(), getCityConstruction()]);
  const overview = city.status === "fulfilled" ? city.value : null;
  const progress = focus.status === "fulfilled" ? focus.value : null;
  const goal = student.profile.daily_goal_minutes;
  return <CityExperience timezone={student.settings.time_zone ?? "UTC"} overview={overview} focusProgress={progress} dailyGoal={goal} construction={construction.status === "fulfilled" ? construction.value : null} saveTarget={selectConstructionTarget} />;
}
