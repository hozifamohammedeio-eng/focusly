"use client";

import { useEffect, useState } from "react";

import { Card } from "@/components/ui/card";
import { useLocale } from "@/features/i18n/locale-provider";
import { shellCopy } from "@/features/i18n/shell";
import { GraphicsToggle } from "./graphics-toggle";

/**
 * Display preferences kept on this device: reduced motion and graphics quality.
 * Both are cookies read by the root layout (data-motion / data-quality on <html>),
 * so they apply from the first paint and do not need a database column.
 */
export function DisplaySettings() {
  const { locale } = useLocale();
  const t = shellCopy[locale];
  const [reduced, setReduced] = useState(() => typeof document !== "undefined" && document.documentElement.dataset.motion === "reduce");

  useEffect(() => {
    document.documentElement.dataset.motion = reduced ? "reduce" : "auto";
    document.cookie = `focusly-motion=${reduced ? "reduce" : "auto"}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  }, [reduced]);

  return (
    <Card>
      <h2 className="mb-2 text-lg font-semibold">{t.displayTitle}</h2>
      <p className="muted mb-4 text-sm">{t.displayHint}</p>
      <div className="grid gap-4">
        <label className="flex items-center gap-3">
          <input type="checkbox" checked={reduced} onChange={(event) => setReduced(event.target.checked)} className="h-5 w-5" />
          <span><strong>{t.reduceMotion}</strong><span className="muted block text-sm">{t.reduceMotionHint}</span></span>
        </label>
        <div><GraphicsToggle /></div>
      </div>
    </Card>
  );
}
