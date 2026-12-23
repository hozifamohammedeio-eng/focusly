"use client";

import { useEffect } from "react";
import { Notice } from "@/components/ui/notice";
import { useLocale } from "@/features/i18n/locale-provider";
import type { ChallengeAward } from "./receipt";

export function ChallengeRewardToast({ awards, onDismiss }: {
  awards: readonly ChallengeAward[];
  onDismiss: () => void;
}) {
  const { locale } = useLocale();
  const receiptKey = awards.map((award) => award.eventId).join(":");
  useEffect(() => {
    if (!receiptKey) return;
    const timer = window.setTimeout(onDismiss, 6000);
    return () => window.clearTimeout(timer);
  }, [receiptKey, onDismiss]);
  if (!awards.length) return null;
  const xp = awards.reduce((sum, award) => sum + award.xp, 0);
  const coins = awards.reduce((sum, award) => sum + award.coins, 0);
  const ar = locale === "ar";
  return (
    <Notice>
      <div>
        <p className="font-semibold">{ar ? "اكتمل التحدي" : "Challenge completed 🎯"}</p>
        <p className="mt-1 text-sm"><bdi dir="ltr">+{xp} XP</bdi> · <bdi dir="ltr">+{coins}</bdi> {ar ? "عملات" : "Coins"}</p>
        {awards.some((award) => award.cityGrew) && <p className="mt-1 text-sm">{ar ? "تطوّرت مدينتك." : "Your city grew."}</p>}
      </div>
      <button type="button" className="min-h-11 shrink-0 px-2 font-semibold" onClick={onDismiss} aria-label={ar ? "إغلاق الإشعار" : "Dismiss notification"}>×</button>
    </Notice>
  );
}
