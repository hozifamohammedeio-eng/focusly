import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { isSupportedPushEndpoint } from "../_shared/push-endpoint.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY")!;
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY")!;

webpush.setVapidDetails(
  "https://focusly-beige.vercel.app",
  VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY,
);

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

function reminderBody(
  locale: string,
  title: string,
  minutes: number,
) {
  if (locale === "ar") {
    if (minutes === 0) {
      return `حان الآن موعد ${title}.`;
    }

    if (minutes === 60) {
      return `موعد ${title} بعد ساعة.`;
    }

    if (minutes === 120) {
      return `موعد ${title} بعد ساعتين.`;
    }

    if (minutes === 1440) {
      return `موعد ${title} غدًا.`;
    }

    return `موعد ${title} بعد ${minutes} دقيقة.`;
  }

  if (minutes === 0) {
    return `${title} starts now.`;
  }

  if (minutes === 60) {
    return `${title} starts in 1 hour.`;
  }

  if (minutes === 120) {
    return `${title} starts in 2 hours.`;
  }

  if (minutes === 1440) {
    return `${title} is tomorrow.`;
  }

  return `${title} starts in ${minutes} minutes.`;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return Response.json(
      { error: "Method not allowed" },
      { status: 405 },
    );
  }

  const providedSecret =
    req.headers.get("x-focusly-cron-secret");

  if (!providedSecret) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401 },
    );
  }

  const {
    data: expectedSecret,
    error: secretError,
  } = await admin.rpc(
    "focusly_get_notification_cron_secret",
  );

  if (
    secretError ||
    !expectedSecret ||
    providedSecret !== expectedSecret
  ) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401 },
    );
  }

  const {
    data: due,
    error: dueError,
  } = await admin.rpc(
    "focusly_due_study_notifications",
    {
      p_now: new Date().toISOString(),
    },
  );

  if (dueError) {
    console.error("Could not load due notifications", dueError);

    return Response.json(
      { error: "Could not load due notifications" },
      { status: 500 },
    );
  }

  let sent = 0;
  let failed = 0;

  for (const item of due ?? []) {
    if (!isSupportedPushEndpoint(item.endpoint)) {
      failed += 1;
      continue;
    }

    // web-push makes one request and never follows a redirect: any answer other than 2xx is a failure.
    const payload = JSON.stringify({
      title:
        item.locale === "ar"
          ? "Focusly 🔔"
          : "Focusly 🔔",
      body: reminderBody(
        item.locale,
        item.title,
        item.remind_before_minutes,
      ),
      url: "/app/schedule",
      tag:
        `focusly-schedule-${item.schedule_item_id}-${item.occurrence_at}`,
    });

    try {
      await webpush.sendNotification(
        {
          endpoint: item.endpoint,
          keys: {
            p256dh: item.p256dh,
            auth: item.auth,
          },
        },
        payload,
      );

      const {
        error: deliveryError,
      } = await admin
        .from("study_notification_deliveries")
        .insert({
          user_id: item.user_id,
          schedule_item_id: item.schedule_item_id,
          subscription_id: item.subscription_id,
          occurrence_at: item.occurrence_at,
        });

      if (
        deliveryError &&
        deliveryError.code !== "23505"
      ) {
        console.error(
          "Could not record delivery",
          deliveryError,
        );
      }

      sent += 1;
    } catch (error) {
      failed += 1;

      const statusCode =
        typeof error === "object" &&
        error !== null &&
        "statusCode" in error
          ? Number(
              (error as { statusCode?: number })
                .statusCode,
            )
          : 0;

      console.error("Scheduled push failed", {
        subscriptionId: item.subscription_id,
        scheduleItemId: item.schedule_item_id,
        statusCode,
        message:
          error instanceof Error
            ? error.message
            : String(error),
      });

      if (
        statusCode === 404 ||
        statusCode === 410
      ) {
        await admin
          .from("study_push_subscriptions")
          .delete()
          .eq(
            "id",
            item.subscription_id,
          )
          .eq(
            "user_id",
            item.user_id,
          );
      }
    }
  }

  return Response.json({
    checked: due?.length ?? 0,
    sent,
    failed,
  });
});
