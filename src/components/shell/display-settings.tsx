"use client";

import { useState, useSyncExternalStore } from "react";

import { Switch } from "@/components/ui/switch";
import { useLocale } from "@/features/i18n/locale-provider";
import { shellCopy } from "@/features/i18n/shell";

const nothingToWatch = () => () => {};

/**
 * Display preferences kept on this device: reduced motion.
 * It is a cookie read by the root layout (data-motion on <html>), so it applies from
 * the first paint and does not need a database column. (The old graphics-quality switch
 * lowered backdrop blur; Tactile has no blur, so it is gone.)
 */
export function DisplaySettings() {
  const { locale } = useLocale();
  const t = shellCopy[locale];
  // The server does not send this choice to the switch, so React must read it again after hydration to draw it correctly.
  const saved = useSyncExternalStore(nothingToWatch, () => document.documentElement.dataset.motion === "reduce", () => false);
  const [chosen, setChosen] = useState<boolean | null>(null);
  const reduced = chosen ?? saved;

  function setReduced(next: boolean) {
    setChosen(next);
    document.documentElement.dataset.motion = next ? "reduce" : "auto";
    document.cookie = `focusly-motion=${next ? "reduce" : "auto"}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  }

  // Inside the appearance card of Settings, under the light and the liquid colour.
  return (
    <div role="group" aria-label={t.displayTitle}>
      <Switch label={t.reduceMotion} hint={`${t.reduceMotionHint} ${t.displayHint}`} checked={reduced} onChange={setReduced} />
    </div>
  );
}
