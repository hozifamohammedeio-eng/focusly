"use client";

import { useEffect, useRef, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";

import { removeStage, setStage } from "./state";

/**
 * Marks where the drop goes and how full it is. Renders a plain box of a fixed size, so nothing
 * moves when the drop arrives. Content (for example the time) sits inside the glass.
 */
export function LiquidStage({ level, crystal = false, running = false, satellites = false, className = "", children, ...props }: {
  level: number; crystal?: boolean; running?: boolean; satellites?: boolean; children?: ReactNode;
} & Omit<HTMLAttributes<HTMLDivElement>, "children" | "style">) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (ref.current) setStage(ref.current, { level, crystal, running, satellites }); }, [level, crystal, running, satellites]);
  useEffect(() => { const element = ref.current; return () => { if (element) removeStage(element); }; }, []);
  const percent = Math.round(Math.min(1, Math.max(0, level)) * 100);
  return <div ref={ref} data-liquid-stage="" data-crystal={crystal || undefined} className={`liquid-stage ${className}`}
    style={{ "--lv": percent } as CSSProperties} {...props}>{children}</div>;
}
