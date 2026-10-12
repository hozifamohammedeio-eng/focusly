import { qaPreviewEnabled } from "@/features/qa/access";
import { isSupabaseConfigured } from "@/lib/env/client";
import { AuthForm } from "@/features/auth/auth-form";
import { redirectAuthenticated } from "@/features/auth/session";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await redirectAuthenticated();
  return <AuthForm qaUnavailable={qaPreviewEnabled(process.env.NODE_ENV, isSupabaseConfigured())} mode="login" status={(await searchParams).status} />;
}
