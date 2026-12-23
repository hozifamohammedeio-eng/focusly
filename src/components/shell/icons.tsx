import type { ReactNode } from "react";

const paths = {
  home: "M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z",
  tasks: "M10 6h10M10 12h10M10 18h10M4 6l1.2 1.2L7.4 5M4 12l1.2 1.2L7.4 11M4 18l1.2 1.2L7.4 17",
  focus: "M12 3.2c3.6 4.2 6 7.2 6 10.6a6 6 0 0 1-12 0c0-3.4 2.4-6.4 6-10.6zM9 14.2a3 3 0 0 0 3 3",
  planner: "M5 5h14v15H5zM5 10h14M9 3v4M15 3v4",
  city: "M4 21V11h5v10M9 21V3h6v18M15 21v-7h5v7M3 21h18",
  subjects: "M12 7c-2-1.5-4.5-2-8-2v13c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V5c-3.5 0-6 .5-8 2zM12 7v13",
  week: "M4 5v14M9.3 5v9M14.7 5v14M20 5v6",
  schedule: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2",
  assistant: "M12 3c1 3.5 7 6 7 11a7 7 0 0 1-14 0c0-5 6-7.5 7-11zM9.8 13v2M14.2 13v2",
  progress: "M4 20h16M6.5 16v-4M12 16V5M17.5 16V9",
  challenges: "M6 21V4M6 5h12l-3 4 3 4H6",
  achievements: "M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM8.5 14l-1.5 7 5-2.5 5 2.5-1.5-7",
  settings: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM9 14.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z",
  streak: "M12 3c1 4 6 5.5 6 11a6 6 0 0 1-12 0c0-2.5 1.2-4 2.5-5 .2 1.6 1 2.5 2 3C10 8.5 10.5 5.5 12 3z",
  coins: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 8v8",
  close: "M6 6l12 12M18 6L6 18",
  down: "M5 9l7 7 7-7",
  send: "M12 19V5M6 11l6-6 6 6",
} as const;

export type IconName = keyof typeof paths;

/** Line icons of the shell, one path each. Always decorative: the control beside it carries the name. */
export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return <Frame size={size}><path d={paths[name]} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></Frame>;
}

export function MoreIcon() {
  return <Frame size={22}>{[5.3, 12, 18.7].map((cx) => <circle key={cx} cx={cx} cy="12" r="1.7" fill="currentColor" />)}</Frame>;
}

function Frame({ size, children }: { size: number; children: ReactNode }) {
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width={size} height={size}>{children}</svg>;
}
