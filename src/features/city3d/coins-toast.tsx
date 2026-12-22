"use client";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useLocale } from "@/features/i18n/locale-provider";
import { city3dCopy } from "@/features/i18n/city3d";
import styles from "./coins-toast.module.css";

/** After a completed task: the coins it earned for the city. It never says something was built.
 * Notices share one place on the screen, so the usual "task done" line goes in here instead of covering it. */
type Props = { coins: { earned: number; balance: number } | null; message?: string; onDismiss: () => void };
export function CityCoinsToast(props: Props) {
  const { coins, onDismiss } = props;
  useEffect(() => {
    if (!coins) return;
    const timer = window.setTimeout(onDismiss, 6000);
    return () => window.clearTimeout(timer);
  }, [coins, onDismiss]);
  if (!coins) return null;
  // Outside the page: its entrance animation would pin a fixed notice to the end of the page instead of the screen.
  return createPortal(<CityCoinsNotice {...props} />, document.querySelector("[data-fx-shell]") ?? document.body);
}

export function CityCoinsNotice({ coins, message, onDismiss }: Props) {
  const t = city3dCopy[useLocale().locale];
  if (!coins) return null;
  return <div className={`${styles.notice} study-toast mb-5 flex items-center justify-between gap-3`} role="status" aria-live="polite">
    <div>{message && <p>{message}</p>}<p className="font-semibold">{t.taskCoins(coins.earned, coins.balance)}</p>
      <Link href="/app/city" className="mt-1 inline-block text-sm underline underline-offset-4">{t.plan.see}</Link></div>
    <button type="button" className="min-h-11 shrink-0 px-2 font-semibold" onClick={onDismiss} aria-label={t.close}>×</button>
  </div>;
}
