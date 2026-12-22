"use client";
import { useMemo, useState } from "react";
import { City3DExperience } from "./city3d-experience";
import { DEMO, UPGRADE_COUNT, type CityProgress, type TimeOfDay } from "./model";

/**
 * C1 preview: the 3D city on demo data only. Nothing is read from or written to the server;
 * "seen" for the intro lives in memory, and the upgrade button only changes the demo state.
 */
export function City3DPreview({ locale, demo, tod, intro }: { locale: "ar" | "en"; demo: keyof typeof DEMO; tod: TimeOfDay | null; intro: boolean }) {
  const initial = useMemo(() => structuredClone(DEMO[demo]), [demo]);
  const [progress, setProgress] = useState<CityProgress>(initial);
  const [seen, setSeen] = useState(!intro);
  return (
    <City3DExperience
      locale={locale} progress={progress} introSeen={seen} onIntroOver={() => setSeen(true)} todOverride={tod}
      focusHref={id => `/app/focus?building=${id}`}
      onUpgrade={k => setProgress(p => ({ ...p, upgrades: p.upgrades.map((u, i) => i === k ? Math.min(UPGRADE_COUNT, u + 1) : u) }))}
    />
  );
}
