import { profileData } from "@/features/focus/data";
import { getShellStats } from "@/features/shell/stats";
import { SectionTabs } from "@/components/shell/section-tabs";
import { ProfileView } from "@/features/profile/profile-ui";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [data, stats] = await Promise.all([profileData(), getShellStats()]);
  return (
    <>
    <SectionTabs group="me" />
    <ProfileView
      profile={data.profile}
      email={data.email}
      subjectsCount={data.subjects.filter((subject) => !subject.archived_at).length}
      progress={data.progress}
      level={stats.level}
      coins={stats.coins}
    />
    </>
  );
}
