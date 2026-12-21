import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/env/server";
import { isSupabaseConfigured } from "@/lib/env/client";

/** Starts Google sign-in (PKCE). A plain link, so the form-action CSP does not get in the way of the redirect. */
export async function GET() {
  let target = new URL("/login?status=oauthError", siteUrl()).toString();
  if (isSupabaseConfigured()) {
    try {
      const client = await createClient();
      const { data, error } = await client.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${siteUrl()}/auth/callback`, skipBrowserRedirect: true, queryParams: { prompt: "select_account" } },
      });
      if (!error && data.url) target = data.url;
    } catch { /* Keep the safe failure destination. */ }
  }
  const response = NextResponse.redirect(target);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
