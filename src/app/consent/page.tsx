import { redirect } from "next/navigation";
import { getIdentity } from "@/features/auth/session";
import { needsAgeConsent } from "@/features/auth/consent";
import { ConsentScreen } from "@/features/auth/consent-screen";

export const dynamic = "force-dynamic";

export default async function Page() {
  const identity = await getIdentity();
  if (identity.kind !== "authenticated") redirect("/login");
  if (!(await needsAgeConsent(identity.client, identity.user.id))) redirect("/app");
  return <ConsentScreen />;
}
