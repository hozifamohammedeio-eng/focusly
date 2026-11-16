import type { ReactNode } from "react";
import s from "./design-lab.module.css";
export function Icon({ name }: { name: "overview" | "tasks" | "subjects" | "focus" | "arrow" | "progress" | "planner" | "calendar" | "city" | "settings" }) {
  const paths = { overview: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z", tasks: "m3 6 2 2 4-4 M12 6h9 M3 13h5 M12 13h9 M3 20h5 M12 20h9", subjects: "M12 5C8 2 4 3 2 4v15c4-2 7-1 10 1 3-2 6-3 10-1V4c-4-1-7-2-10 1v15", focus: "M9 2h6 M12 7a7 7 0 1 0 0 14 7 7 0 0 0 0-14 M12 10v5l3 2", arrow: "M4 12h16 m-6-6 6 6-6 6" };
  const more = {progress:"M3 3v18h18 M7 16v-4 M12 16V8 M17 16V5",planner:"M4 3h16v18H4z M8 7h8 M8 12h8 M8 17h5",calendar:"M3 5h18v16H3z M7 2v6 M17 2v6 M3 10h18 M7 14h2 M15 14h2",city:"M3 21V9h6v12 M9 21V3h6v18 M15 21V12h6v9 M1 21h22 M11 7h2 M11 11h2",settings:"M3 6h18 M3 12h18 M3 18h18 M8 3v6 M16 9v6 M10 15v6"};
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={{...paths,...more}[name]} /></svg>;
}

export function Card({ children, className = "", id }: { children: ReactNode; className?: string | undefined; id?: string }) {
  return <section id={id} className={`${s.card} ${className}`}>{children}</section>;
}
