"use client";

import { useEffect, useState } from "react";

import { useLocale } from "@/features/i18n/locale-provider";
import { shellCopy } from "@/features/i18n/shell";

import styles from "./graphics-toggle.module.css";

type Quality = "high" | "light";

function current(): Quality {
  return typeof document !== "undefined" && document.documentElement.dataset.quality === "light" ? "light" : "high";
}

/**
 * Graphics quality switch (High / Light). Light lowers backdrop blur and skips
 * decorative animation. Stored in a cookie read by the root layout, so it
 * applies from the first paint; the 3D city picks it up the next time it loads.
 */
export function GraphicsToggle() {
  const { locale } = useLocale();
  const t = shellCopy[locale];
  const [quality, setQuality] = useState<Quality>(current);

  // The attribute and cookie follow the state, so the whole app (CSS, the 3D city on its next load) sees it.
  useEffect(() => {
    document.documentElement.dataset.quality = quality;
    document.cookie = `focusly-quality=${quality}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  }, [quality]);

  return (
    <div className={styles.group} role="group" aria-label={t.graphics}>
      <span className={styles.label}>{t.graphics}</span>
      {(["high", "light"] as const).map((value) => (
        <button key={value} type="button" aria-pressed={quality === value} onClick={() => setQuality(value)}>
          {value === "high" ? t.graphicsHigh : t.graphicsLight}
        </button>
      ))}
    </div>
  );
}
