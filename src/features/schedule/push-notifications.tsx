"use client";

import { useEffect, useState } from "react";

import styles from "@/features/planning/planning.module.css";
import { createClient } from "@/lib/supabase/client";
import { VAPID_PUBLIC_KEY } from "@/features/schedule/push-config";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat(
    (4 - (base64String.length % 4)) % 4,
  );

  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);

  return Uint8Array.from(
    [...rawData].map((character) =>
      character.charCodeAt(0),
    ),
  );
}

export function PushNotifications({
  locale,
}: {
  locale: "ar" | "en";
}) {
  const [permission, setPermission] =
    useState<NotificationPermission | "unsupported">(
      "default",
    );

  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);

  const [message, setMessage] = useState("");
  const [connected, setConnected] = useState(false);

  const isArabic = locale === "ar";

  useEffect(() => {
    if (
      !("Notification" in window) ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      const timer =
        window.setTimeout(
          () => {
            setPermission(
              "unsupported",
            );
          },
          0,
        );

      return () => {
        window.clearTimeout(
          timer,
        );
      };
    }

    const timer =
      window.setTimeout(
        () => {
          setPermission(
            Notification.permission,
          );
        },
        0,
      );

    return () => {
      window.clearTimeout(
        timer,
      );
    };
  }, []);

  async function enableNotifications() {
    setLoading(true);
    setMessage("");

    try {
      if (
        !("Notification" in window) ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window)
      ) {
        setPermission("unsupported");

        throw new Error(
          "Web Push is not supported by this browser.",
        );
      }

      let notificationPermission =
        Notification.permission;

      if (notificationPermission !== "granted") {
        notificationPermission =
          await Notification.requestPermission();
      }

      setPermission(notificationPermission);

      if (notificationPermission !== "granted") {
        throw new Error(
          isArabic
            ? "لم يتم السماح بالإشعارات من المتصفح."
            : "Notification permission was not granted.",
        );
      }

      const registration =
        await navigator.serviceWorker.register(
          "/sw.js",
        );

      await navigator.serviceWorker.ready;

      let subscription =
        await registration.pushManager.getSubscription();

      if (!subscription) {
        subscription =
          await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey:
              urlBase64ToUint8Array(
                VAPID_PUBLIC_KEY,
              ),
          });
      }

      const json = subscription.toJSON();

      const p256dh = json.keys?.p256dh;
      const auth = json.keys?.auth;

      if (!p256dh) {
        throw new Error(
          "Push subscription is missing p256dh.",
        );
      }

      if (!auth) {
        throw new Error(
          "Push subscription is missing auth key.",
        );
      }

      const client = createClient();

      const {
        data: { user },
        error: userError,
      } = await client.auth.getUser();

      if (userError) {
        throw new Error(
          `Auth error: ${userError.message}`,
        );
      }

      if (!user) {
        throw new Error(
          "No authenticated user was found.",
        );
      }

      const { data, error } = await client.rpc(
        "claim_study_push_subscription",
        {
          p_endpoint: subscription.endpoint,
          p_p256dh: p256dh,
          p_auth: auth,
          p_user_agent: navigator.userAgent,
        },
      );

      if (error) {
        throw new Error(
          error.message === "push_device_limit"
            ? isArabic
              ? "وصلت إلى الحد الأقصى للأجهزة المرتبطة بحسابك."
              : "You've reached the maximum number of connected devices."
            : `Supabase: ${error.message}`,
        );
      }

      if (!data) {
        throw new Error(
          "Supabase did not return a subscription ID.",
        );
      }

      setConnected(true);

      setMessage(
        isArabic
          ? "تم ربط هذا الجهاز بإشعارات Focusly"
          : "This device is connected to Focusly notifications ✅",
      );
    } catch (error) {
      console.error(
        "Focusly push notification error:",
        error,
      );

      setConnected(false);

      const errorMessage =
        error instanceof Error
          ? error.message
          : String(error);

      setMessage(
        isArabic
          ? `تعذر تفعيل الإشعارات: ${errorMessage}`
          : `Could not enable notifications: ${errorMessage}`,
      );
    } finally {
      setLoading(false);
    }
  }

  async function sendTestNotification() {
    setTesting(true);
    setMessage("");

    try {
      const client = createClient();

      const {
        data: { user },
        error: userError,
      } = await client.auth.getUser();

      if (userError || !user) {
        throw new Error(
          isArabic
            ? "يجب تسجيل الدخول أولًا."
            : "You must be signed in.",
        );
      }

      const { data, error } =
        await client.functions.invoke(
          "send-test-push",
          {
            body: {},
          },
        );

      if (error) {
        const limited =
          (error as { context?: { status?: number } })
            .context?.status === 429;

        throw new Error(
          limited
            ? isArabic
              ? "أرسلت إشعارات تجريبية كثيرة. حاول مرة أخرى لاحقًا."
              : "Too many test notifications. Please try again later."
            : error.message,
        );
      }

      if (!data || data.sent < 1) {
        throw new Error(
          isArabic
            ? "لم يتم إرسال الإشعار لأي جهاز."
            : "No notification was sent.",
        );
      }

      setMessage(
        isArabic
          ? "تم إرسال الإشعار التجريبي"
          : "Test notification sent 🔔",
      );
    } catch (error) {
      console.error(
        "Focusly test push error:",
        error,
      );

      const errorMessage =
        error instanceof Error
          ? error.message
          : String(error);

      setMessage(
        isArabic
          ? `تعذر إرسال الإشعار: ${errorMessage}`
          : `Could not send notification: ${errorMessage}`,
      );
    } finally {
      setTesting(false);
    }
  }

  if (permission === "unsupported") {
    return (
      <div className={styles.notifications}>
        <h2>
          {isArabic
            ? "إشعارات المواعيد"
            : "Schedule notifications"}
        </h2>

        <p className={styles.sub}>
          {isArabic
            ? "لا يدعم هذا المتصفح إشعارات الويب."
            : "This browser does not support web notifications."}
        </p>
      </div>
    );
  }

  return (
    <div className={styles.notifications}>
      <div>
        <h2>
          {isArabic
            ? "إشعارات المواعيد"
            : "Schedule notifications"}
        </h2>

        <p className={styles.sub}>
          {isArabic
            ? "فعّل الإشعارات ليذكّرك Focusly بالدروس والمحاضرات."
            : "Enable notifications so Focusly can remind you about lessons and lectures."}
        </p>
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className="lq-b"
          onClick={enableNotifications}
          disabled={loading}
        >
          {loading
            ? isArabic
              ? "جارٍ التفعيل..."
              : "Enabling..."
            : connected
              ? isArabic
                ? "الإشعارات متصلة"
                : "Notifications connected ✓"
              : permission === "granted"
                ? isArabic
                  ? "إكمال تفعيل الإشعارات"
                  : "Finish enabling notifications"
                : isArabic
                  ? "تفعيل الإشعارات"
                  : "Enable notifications"}
        </button>

        {permission === "granted" ? (
          <button
            type="button"
            className="lq-b"
            onClick={sendTestNotification}
            disabled={testing}
          >
            {testing
              ? isArabic
                ? "جارٍ الإرسال..."
                : "Sending..."
              : isArabic
                ? "إرسال إشعار تجريبي"
                : "Send test notification 🔔"}
          </button>
        ) : null}
      </div>

      {message ? (
        <p className={styles.sub} role="status">
          {message}
        </p>
      ) : null}
    </div>
  );
}