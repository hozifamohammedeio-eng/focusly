"use client";

import type { ReactNode } from "react";

import { LiquidStage } from "@/features/liquid/liquid-stage";
import styles from "@/styles/public.module.css";

/** One short message in the middle of the screen, under the drop: not found, an error, a service that is not available. */
export function MessagePage({ level, eyebrow, title, text, inApp = false, children }: {
  level: number; eyebrow?: string; title: string; text?: string; /** Inside the app's own shell. */ inApp?: boolean; children: ReactNode;
}) {
  return (
    <main id="main" className={`${styles.page} ${styles.message} ${inApp ? styles.inApp : ""}`}>
      <LiquidStage className={styles.stage!} level={level} aria-hidden="true" />
      {eyebrow && <p className={styles.small}>{eyebrow}</p>}
      <h1>{title}</h1>
      {text && <p className={styles.sub}>{text}</p>}
      <div className={styles.actions}>{children}</div>
    </main>
  );
}
