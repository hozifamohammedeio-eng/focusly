"use client";

import { useEffect, useRef, useState } from "react";

import { LiquidStage } from "@/features/liquid/liquid-stage";

/** The last stage of the page. There is one drop, so this place asks for it only while it is on the screen; its room is always kept. */
export function EndStage({ className }: { className: string }) {
  const ref = useRef<HTMLDivElement>(null), [near, setNear] = useState(true);
  useEffect(() => {
    if (!ref.current || !window.IntersectionObserver) return;
    const watch = new IntersectionObserver(([entry]) => setNear(!!entry?.isIntersecting));
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  return <div ref={ref} className={className}>{near && <LiquidStage level={0.62} satellites />}</div>;
}
