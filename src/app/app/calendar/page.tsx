import { planningData } from "@/features/planning/data";
import { Workspace } from "@/features/planning/workspace";
import { SectionTabs } from "@/components/shell/section-tabs";
export default async function Page({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { date } = await searchParams;
  return <><SectionTabs group="planner" /><Workspace data={await planningData("calendar", date)} view="calendar" /></>;
}
