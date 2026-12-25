import type { ReactNode } from "react";
import styles from "../app/transition.module.css";

export default function DemoTemplate({ children }: { children: ReactNode }) {
  return <div className={styles.page}>{children}</div>;
}
