"use client";

import styles from "./switch.module.css";

/** One on / off setting. The label, its hint and the switch are a single button, so the whole row can be tapped. */
export function Switch({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className={styles.row} onClick={() => onChange(!checked)}>
      <span>{label}{hint && <small>{hint}</small>}</span>
      <span className={styles.track} aria-hidden="true"><i /></span>
    </button>
  );
}
