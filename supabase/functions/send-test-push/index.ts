import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { isSupportedPushEndpoint } from "../_shared/push-endpoint.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY")!;
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY")!;

webpush.setVapidDetails(
  "https://focusly-beige.vercel.app",
  VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY,
);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return jsonResponse({ error: "Missing authorization" }, 401);
  }

  const token = authHeader.slice("Bearer ".length);
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const {
    data: { user },
    error: userError,
  } = await admin.auth.getUser(token);

  if (userError || !user) {
    return jsonResponse({ error: "Invalid user session" }, 401);
  }

  // Counted in the database for the signed-in user, before anything is sent. No counter, no notification.
  const asUser = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authHeader } },
  });
  const { data: quota, error: quotaError } = await asUser.rpc("consume_push_test_quota");
  if (quotaError || !quota) return jsonResponse({ error: "Notification limit unavailable" }, 503);
  if (quota.allowed !== true) return jsonResponse({ error: "limit", reason: quota.reason }, 429);

  const { data: subscriptions, error: subscriptionError } = await admin
    .from("study_push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", user.id);

  if (subscriptionError) {
    console.error(subscriptionError);
    return jsonResponse({ error: "Could not load push subscriptions" }, 500);
  }

  if (!subscriptions?.length) {
    return jsonResponse({ sent: 0, failed: 0, message: "No registered devices" });
  }

  const payload = JSON.stringify({
    title: "Focusly 🔔",
    body: "الإشعارات تعمل. هذا أول إشعار تجريبي من Focusly.",
    url: "/app/schedule",
    tag: "focusly-test-push",
  });

  let sent = 0;
  let failed = 0;

  for (const subscription of subscriptions) {
    if (!isSupportedPushEndpoint(subscription.endpoint)) {
      failed += 1;
      continue;
    }

    // web-push makes one request and never follows a redirect: any answer other than 2xx is a failure.
    try {
      await webpush.sendNotification(
        {
          endpoint: subscription.endpoint,
          keys: {
            p256dh: subscription.p256dh,
            auth: subscription.auth,
          },
        },
        payload,
      );
      sent += 1;
    } catch (error) {
      failed += 1;

      const statusCode =
        typeof error === "object" &&
        error !== null &&
        "statusCode" in error
          ? Number((error as { statusCode?: number }).statusCode)
          : 0;

      console.error("Push send failed", {
        subscriptionId: subscription.id,
        statusCode,
        message: error instanceof Error ? error.message : String(error),
      });

      if (statusCode === 404 || statusCode === 410) {
        await admin
          .from("study_push_subscriptions")
          .delete()
          .eq("id", subscription.id)
          .eq("user_id", user.id);
      }
    }
  }

  return jsonResponse({ sent, failed });
});
