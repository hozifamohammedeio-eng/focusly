"use client";

import { useEffect, useRef } from "react";

import "./fallback.css";

/**
 * Mounted once for the whole site. Two empty layers: one scrolls with the page (the main drop), one
 * stays on the screen (the companion's face). The engine is a separate file that loads after the first
 * paint; until then, and without WebGL, the page is complete with the plain sphere from fallback.css.
 */
export function LiquidHost() {
  const page = useRef<HTMLDivElement>(null), screen = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true, stop: (() => void) | null = null;
    const load = () => {
      void import("./runtime").then(({ startLiquid }) => {
        if (live && page.current && screen.current) stop = startLiquid(page.current, screen.current);
      }).catch(() => { document.documentElement.dataset.liquid = "off"; });
    };
    const frame = requestAnimationFrame(() => { timer = window.setTimeout(load, 0); });
    let timer = 0;
    return () => { live = false; cancelAnimationFrame(frame); clearTimeout(timer); stop?.(); };
  }, []);

  return <>
    <div ref={page} className="liquid-page-layer" aria-hidden="true" />
    <div ref={screen} className="liquid-screen-layer" aria-hidden="true" />
  </>;
}
