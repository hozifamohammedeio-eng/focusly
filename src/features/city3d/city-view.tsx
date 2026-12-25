"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { city3dCopy } from "@/features/i18n/city3d";
import type { CityActions } from "./building-card";
import { City2DView } from "./city2d";
import { City3DExperience } from "./city3d-experience";
import type { TimeOfDay } from "./model";
import { chooseView, currentView, reportViewProblem, subscribeView } from "./view-store";
import styles from "./city3d.module.css";

export type CityViewProps = CityActions & {
  introSeen: boolean; onIntroShown?: () => void; onIntroOver?: () => void;
  todOverride?: TimeOfDay | null; className?: string;
  /** The building that is open when the page appears. */
  initialSel?: number;
};

/**
 * Picks the 2D or the 3D city and lets the student change it. Progress, coins and a purchase in progress live
 * above this component and the open building lives in it, so switching never loses anything.
 */
export function CityView({ introSeen, onIntroShown, onIntroOver, todOverride = null, className = "", initialSel = -1, ...city }: CityViewProps) {
  const t = city3dCopy[city.locale], decision = useSyncExternalStore(subscribeView, currentView, () => null);
  const [sel, setSel] = useState(initialSel), [moved, setMoved] = useState(false);
  const flat = decision?.view === "2d", box = useRef<HTMLDivElement>(null);
  // The 2D city has no intro, so nothing covers the page. The intro stays unseen until 3D really shows it.
  useEffect(() => { if (flat) onIntroOver?.(); }, [flat, onIntroOver]);
  // The button that was pressed is gone after a switch: keep the keyboard inside the city.
  useEffect(() => { if (moved) box.current?.focus({ preventScroll: true }); }, [flat, moved]);
  const choose = (view: "2d" | "3d") => { setMoved(true); chooseView(view); };

  return (
    <div ref={box} tabIndex={-1} className={styles.viewBox}>
      {!decision ? <div className={[styles.city, className].join(" ")} data-city-full=""><div className={`lq-glass ${styles.status}`} role="status"><p>{t.loading}</p></div></div>
        : flat ? <City2DView {...city} sel={sel} onSelect={setSel} todOverride={todOverride} reason={decision.reason} {...(decision.can3D ? { on3D: () => choose("3d") } : {})} />
          : <City3DExperience {...city} className={className} introSeen={introSeen} todOverride={todOverride} initialSel={sel} onSelect={setSel} onProblem={reportViewProblem} on2D={() => choose("2d")}
            {...(onIntroShown ? { onIntroShown } : {})} {...(onIntroOver ? { onIntroOver } : {})} />}
    </div>
  );
}
