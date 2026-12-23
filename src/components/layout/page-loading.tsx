"use client";
import { useCopy } from "@/features/i18n/use-copy";
import styles from "@/styles/public.module.css";
/** The room of a page while it arrives. No drop here: it would jump from this place to its real one a moment later. */
export function PageLoading() {
  const t = useCopy();
  return (
    <div role="status" className={`${styles.page} ${styles.message}`}>
      <span className="sr-only">{t.working}</span>
      <div aria-hidden="true" className={styles.waiting}><i /><i /><i /></div>
    </div>
  );
}
