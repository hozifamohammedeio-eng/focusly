import { planningData } from "@/features/planning/data";
import { Workspace } from "@/features/planning/workspace";
import { SectionTabs } from "@/components/shell/section-tabs";
export default async function Page({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { date } = await searchParams;
  return <><SectionTabs group="tasks" /><Workspace data={await planningData("tasks", date)} view="tasks" /></>;
}
