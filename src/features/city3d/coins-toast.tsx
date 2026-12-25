"use client";
import { useEffect } from "react";
import { AppLink as Link } from "@/components/shell/area";
import { Notice } from "@/components/ui/notice";
import { useLocale } from "@/features/i18n/locale-provider";
import { city3dCopy } from "@/features/i18n/city3d";

/** After a completed task: the coins it earned for the city. It never says something was built.
 * The usual "task done" line goes in here too: one notice for one task. */
export function CityCoinsToast({ coins, message, onDismiss }: { coins: { earned: number; balance: number } | null; message?: string; onDismiss: () => void }) {
  const t = city3dCopy[useLocale().locale];
  useEffect(() => {
    if (!coins) return;
    const timer = window.setTimeout(onDismiss, 6000);
    return () => window.clearTimeout(timer);
  }, [coins, onDismiss]);
  if (!coins) return null;
  return <Notice>
    <div>{message && <p>{message}</p>}<p className="font-semibold">{t.taskCoins(coins.earned, coins.balance)}</p>
      <Link href="/app/city" className="mt-1 inline-block text-sm underline underline-offset-4">{t.plan.see}</Link></div>
    <button type="button" className="min-h-11 shrink-0 px-2 font-semibold" onClick={onDismiss} aria-label={t.close}>×</button>
  </Notice>;
}
