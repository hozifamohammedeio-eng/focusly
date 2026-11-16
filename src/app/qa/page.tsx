import { notFound } from "next/navigation";
import { execFileSync } from "node:child_process";
import { qaPreviewEnabled } from "@/features/qa/access";
import { isSupabaseConfigured } from "@/lib/env/client";
import { QAPreview } from "./preview";
export const dynamic = "force-dynamic";
export default function Page() {
 // Temporary server-terminal-only diagnostic; remove after the /qa 404 investigation.
 if (process.env.NODE_ENV === "development") {
  const git = (...args: string[]) => {
   try {
    return execFileSync("git", args, { cwd: process.cwd(), encoding: "utf8", timeout: 2000, windowsHide: true, stdio: ["ignore", "pipe", "ignore"] }).trim();
   } catch { return "unavailable"; }
  };
  // Avoid console APIs: Next can replay Server Component console logs to the browser.
  process.stderr.write(`[focusly-qa-access] ${JSON.stringify({
   NODE_ENV: process.env.NODE_ENV,
   supabaseConfigured: isSupabaseConfigured(),
   reachedQAPage: true,
   checkout: { root: git("rev-parse", "--show-toplevel"), branch: git("branch", "--show-current"), head: git("rev-parse", "HEAD") },
  })}\n`);
 }
 if (!qaPreviewEnabled(process.env.NODE_ENV, isSupabaseConfigured())) notFound();
 return <QAPreview />;
}
