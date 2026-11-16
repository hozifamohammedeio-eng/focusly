import { planningData } from "@/features/planning/data";
import { Workspace } from "@/features/planning/workspace";
import { SectionTabs } from "@/components/shell/section-tabs";
export default async function Page() {
  return <><SectionTabs group="tasks" /><Workspace data={await planningData("subjects")} view="subjects" /></>;
}
