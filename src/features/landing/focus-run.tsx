"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { setStage } from "@/features/liquid/state";
import { frameAt, type Screen } from "./run-model";

/** The same question the stylesheet asks (landing.module.css): without a yes, the moments are ordinary sections. */
const LIVE = "(scripting: enabled) and (prefers-reduced-motion: no-preference)";

/**
 * Scrolling this part is one focus session. The page itself scrolls normally; this only reads how far it
 * is and places the drop, the texts and the city with transforms and opacity (the maths is in run-model.ts).
 */
export function FocusRun({ city, rtl, className, children }: { city: boolean; rtl: boolean; className: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const run = ref.current, page = run?.closest<HTMLElement>("[data-landing]");
    if (!run || !page) return;
    const root = document.documentElement, off = new AbortController(), live = matchMedia(LIVE);
    const one = (name: string) => run.querySelector<HTMLElement>(`[data-${name}]`);
    const stage = one("run-stage")!, screen = one("screen")!, pin = screen.parentElement!, clock = one("run-clock")!, hint = one("hint")!, layer = one("city"), ring = one("ring"), tip = one("tip");
    const steps = [...run.querySelectorAll<HTMLElement>("[data-step]")], pictures = layer?.querySelector("img");
    let raf = 0, last = 0, now: number | null = null, shown = "";
    const enabled = () => live.matches && root.dataset.motion !== "reduce";

    const clear = () => {
      cancelAnimationFrame(raf); raf = 0; now = null; shown = "";
      for (const el of [stage, clock, hint, layer, ring, tip, pictures, ...steps]) el?.removeAttribute("style");
      delete run.dataset.liquidPinned; delete root.dataset.liquidLight; delete page.dataset.top; delete page.dataset.cta; delete layer?.dataset.hit; delete layer?.dataset.near;
      setStage(stage, { level: 0.56, crystal: false, running: false, satellites: true });
    };

    function tick(time: number) {
      raf = 0;
      if (!enabled()) { if (now !== null) clear(); return; }
      const y = -run!.getBoundingClientRect().top, length = run!.offsetHeight - pin.offsetHeight;
      const to = Math.min(1, Math.max(0, y / length)) * (city ? 1 : 0.65), dt = Math.min(0.034, (time - last) / 1000);
      last = time;
      now = now === null ? to : now + (to - now) * (1 - Math.exp(-dt * 11));
      if (Math.abs(to - now) < 0.0004) now = to;
      const size: Screen = { width: screen.clientWidth, height: screen.clientHeight, layerWidth: layer?.clientWidth || innerWidth, layerHeight: layer?.clientHeight || innerHeight, rtl };
      const f = frameAt(now, size), past = y - length;

      stage.style.display = f.landed ? "none" : "";
      stage.style.inlineSize = stage.style.blockSize = `${f.base.toFixed(1)}px`;
      stage.style.transform = `translate(${(f.x - f.base / 2).toFixed(1)}px,${(f.y - f.base / 2).toFixed(1)}px) scale(${(f.size / f.base).toFixed(4)})`;
      const values = { level: f.level, crystal: f.crystal, running: false, satellites: f.satellites }, key = JSON.stringify(values);
      if (key !== shown) { shown = key; setStage(stage, values); if (root.dataset.liquid !== "on") stage.style.setProperty("--lv", String(Math.round(Math.min(1, f.level) * 100))); }
      clock.style.opacity = f.clock.toFixed(3);
      if (clock.dataset.value !== f.time) { clock.dataset.value = f.time; for (const copy of clock.children) copy.textContent = f.time; }
      steps.forEach((el, i) => {
        const { opacity, shift } = f.steps[i]!;
        el.style.opacity = opacity.toFixed(3); el.style.transform = `translateY(${shift.toFixed(1)}px)`;
        if (i === 0) el.style.visibility = opacity < 0.01 ? "hidden" : "visible"; // its buttons must not take the keyboard while they are not shown
      });
      hint.style.opacity = steps[0]!.offsetTop + steps[0]!.offsetHeight > size.height - 74 && !f.wide ? "0" : f.hint.toFixed(3);

      if (layer) {
        layer.dataset.near = now > 0.35 ? "1" : "0"; // the picture is fetched only when the visitor gets close to it
        layer.style.opacity = f.night.toFixed(3); layer.dataset.hit = f.landed ? "1" : "0";
        if (pictures) pictures.style.transform = `scale(${f.zoom.toFixed(4)})`;
        for (const el of [ring, tip]) if (el) { el.style.left = `${f.tower.x.toFixed(1)}px`; el.style.top = `${f.tower.y.toFixed(1)}px`; }
      }
      const dark = f.dark && past < innerHeight * 0.55;
      if (dark) root.dataset.liquidLight = "night"; else delete root.dataset.liquidLight;
      if (past <= 0) run!.dataset.liquidPinned = ""; else delete run!.dataset.liquidPinned;
      page!.dataset.top = f.dark && past < innerHeight - 64 ? "city" : past > 0 ? "page" : "";
      page!.dataset.cta = now > 0.08 ? "1" : "0";
      if (now !== to) raf = requestAnimationFrame(tick);
    }
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    wake();
    addEventListener("scroll", wake, { passive: true, signal: off.signal });
    addEventListener("resize", wake, { signal: off.signal });
    live.addEventListener("change", wake, { signal: off.signal });
    return () => { off.abort(); clear(); };
  }, [city, rtl]); // a new language changes the side of the drop and the length of every text: place them all again
  return <section ref={ref} className={className} data-has-city={city || undefined}>{children}</section>;
}
