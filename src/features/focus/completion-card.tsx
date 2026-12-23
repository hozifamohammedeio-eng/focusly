"use client";

import type { ReactNode } from "react";
import { studyMessageText, type StudyMessage } from "@/features/study-continuity/motivation";
import { useExperience } from "@/features/study-continuity/experience-provider";
import styles from "./completion.module.css";
import type { CityGrowth } from "@/features/city/receipt";
import { cityCopy } from "@/features/i18n/city";
import { constructionCopy, type ConstructionAward } from "@/features/city/construction";

export function CompletionMoment({ locale, xp, growth, part = null, studyMessage = "session_completed", text, children }: { locale: "ar" | "en"; message: number; xp: number | null; growth: CityGrowth | null; part?: ConstructionAward | null; studyMessage?: StudyMessage; text?: string; children?: ReactNode }) {
  const { value } = useExperience();
  return <div className={styles.moment} role="status">
    <span className={styles.spark} aria-hidden="true">✦</span>
    <p>{value.motivation === "off" ? locale === "ar" ? "سُجّلت الجلسة." : "Session recorded." : text ?? studyMessageText(studyMessage, locale)}</p>
    {xp !== null && <p className={styles.xp}><bdi>+{xp} XP</bdi></p>}
    {part && <p className={styles.city}>✓ {constructionCopy[locale].awarded}: {cityCopy[locale].names[part.key]} · {constructionCopy[locale].labels[part.part - 1]}</p>}
    {growth && <div className={styles.city}>
      <span aria-hidden="true">🌱</span>
      <p>{locale === "ar" ? "توسّعت مدينتك" : "Your city just grew"}</p>
      {growth.buildings.map(building => <p key={building.key}>{cityCopy[locale].names[building.key]} · {locale === "ar" ? "المستوى" : "Level"} {building.level}</p>)}
    </div>}
    {children}
  </div>;
}
