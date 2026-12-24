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
    let live = true, stop: (() => void) | null = null, started = 0, quick = 0;
    /** A phone may take the graphics back while the app is in the background: the glass starts again. Three quick losses in a row = leave the plain sphere. */
    const again = () => {
      quick = Date.now() - started < 10_000 ? quick + 1 : 0;
      if (quick < 3) timer = window.setTimeout(() => {
        if (document.hidden) document.addEventListener("visibilitychange", restart, { once: true });
        else restart();
      }, 800);
    };
    const restart = () => { if (live) { stop?.(); stop = null; load(); } };
    const load = () => {
      void import("./runtime").then(({ startLiquid }) => {
        if (!live || !page.current || !screen.current) return;
        started = Date.now();
        stop = startLiquid(page.current, screen.current, again);
      }).catch(() => { document.documentElement.dataset.liquid = "off"; started = Date.now(); again(); });
    };
    const frame = requestAnimationFrame(() => { timer = window.setTimeout(load, 0); });
    let timer = 0;
    return () => { live = false; cancelAnimationFrame(frame); clearTimeout(timer); document.removeEventListener("visibilitychange", restart); stop?.(); };
  }, []);

  return <>
    <div ref={page} className="liquid-page-layer" aria-hidden="true" />
    <div ref={screen} className="liquid-screen-layer" aria-hidden="true" />
  </>;
}
