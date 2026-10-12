import { qaPreviewEnabled } from "@/features/qa/access";
import { isSupabaseConfigured } from "@/lib/env/client";
import { AuthForm } from "@/features/auth/auth-form";
export const dynamic = "force-dynamic";
export default function Page() {
  return <AuthForm qaUnavailable={qaPreviewEnabled(process.env.NODE_ENV, isSupabaseConfigured())} mode="forgot" />;
}
