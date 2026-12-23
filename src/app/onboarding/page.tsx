import { redirect } from "next/navigation";
import { getStudent } from "@/features/auth/session";
import { needsAgeConsent } from "@/features/auth/consent";
import { OnboardingWizard } from "@/features/onboarding/wizard";
import { ServiceState } from "@/components/layout/service-state";
import { cookies } from "next/headers";
export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const student = await getStudent();
  if (student.kind === "anonymous" || student.kind === "unconfigured")
    redirect("/login");
  if (student.kind !== "authenticated") return <ServiceState />;
  if (await needsAgeConsent(student.client, student.user.id)) redirect("/consent");
  if (student.profile.onboarding_completed) redirect("/app");
  const confirmed = (await searchParams).status === "email-confirmed";
  const locale = (await cookies()).get("focusly-locale")?.value === "ar" ? "ar" : student.settings.locale;
  return <OnboardingWizard profile={student.profile} notice={confirmed ? locale === "ar" ? "تم تأكيد البريد" : "Email confirmed ✓" : undefined} />;
}
