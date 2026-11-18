import { notFound } from "next/navigation";
import { OnboardingWizard } from "@/features/onboarding/wizard";
import { qaPreviewEnabled } from "@/features/qa/access";
import { isSupabaseConfigured } from "@/lib/env/client";
import type { Database } from "@/types/database";

export const dynamic = "force-dynamic";

/** Local-only visual check of the onboarding wizard (same guard as /qa). ?step=1..6 (6 is the theme and accent step). */
export default async function Page({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  if (!qaPreviewEnabled(process.env.NODE_ENV, isSupabaseConfigured())) notFound();
  const step = Math.min(6, Math.max(1, Number((await searchParams).step) || 1));
  const profile: Database["public"]["Tables"]["profiles"]["Row"] = {
    id: "00000000-0000-4000-8000-000000000000",
    display_name: step > 1 ? "Mona" : null,
    school_stage: step > 2 ? "secondary" : null,
    school_year: step > 3 ? "secondary_2" : null,
    daily_goal_minutes: step > 4 ? 120 : null,
    onboarding_completed: false,
    onboarding_step: step,
    onboarding_subjects: step > 5 ? ["Mathematics", "Physics", "Chemistry", "English"] : [],
    education_system: step > 3 ? "general_secondary" : null,
    academic_branch: step > 3 ? "scientific" : null,
    academic_track: null,
    specialization_subject: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
  return <OnboardingWizard profile={profile} />;
}
