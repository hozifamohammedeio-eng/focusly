import { createLagWatch, lightMode, noteLag } from "@/features/performance/device";
import { Body, CANVAS_SIZE, type Frame } from "./physics";
import { currentLook, LIGHTS, liquidOf } from "./palette";
import { DropRenderer } from "./renderer";
import { activeStage, currentMood } from "./state";
import { hydrated, Touch } from "./touch";

/** The 3D city has its own WebGL picture, so here the companion only repaints when something changed. */
const CALM_PAGES = ["/app/city", "/demo/city"];
const STILL_DELAY = 200;

/**
 * The animation loop. Loaded after the first paint (see liquid-host.tsx), it owns both canvases, the
 * touch physics and the badge pictures, and gives everything back when it is stopped.
 */
export function startLiquid(page: HTMLElement, screen: HTMLElement, onLost?: () => void): () => void {
  const root = document.documentElement, off = new AbortController(), touch = new Touch();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)"), opaque = matchMedia("(prefers-reduced-transparency: reduce)");
  const made: { renderer: DropRenderer; body: Body }[] = [];
  const lag = createLagWatch(noteLag);
  let wide = innerWidth, raf = 0, timer = 0, last = performance.now(), count = 0, failed = false;

  const make = (layer: HTMLElement, face: boolean) => {
    const canvas = document.createElement("canvas");
    canvas.className = "liquid-canvas"; canvas.style.width = canvas.style.height = `${CANVAS_SIZE}px`;
    canvas.setAttribute("aria-hidden", "true");
    layer.appendChild(canvas);
    const renderer = DropRenderer.create(canvas, face);
    if (!renderer) { canvas.remove(); return null; }
    canvas.addEventListener("webglcontextlost", fail, { signal: off.signal });
    const item = { renderer, body: new Body(layer, renderer, face) };
    made.push(item);
    return item;
  };
  /** No WebGL, a lost context or a broken shader: the stylesheet's own sphere takes over (fallback.css). */
  function fail() {
    if (failed) return;
    failed = true; root.dataset.liquid = "off";
    const lost = made.some(({ renderer }) => renderer.lost);
    made.forEach(({ renderer }) => { renderer.canvas.remove(); });
    if (lost) onLost?.();
  }
  const main = make(page, false), face = main && make(screen, true);
  if (!main || !face) fail();
  touch.onRelease = () => main?.body.poke(0.8);

  const pictures = new Map<string, string>();
  /** Badges are still pictures of the same glass, one new picture per call. */
  function badges(light: Frame["light"], liquid: Frame["liquid"]) {
    if (!main) return;
    for (const el of document.querySelectorAll<HTMLElement>("[data-liquid-badge]")) {
      const percent = Number(el.dataset.liquidBadge), tint = el.dataset.tint || liquid;
      // The crystal's own shader can take seconds to compile: until then a complete badge is a full drop.
      if (percent >= 100) main.renderer.prepareCrystal();
      const crystal = percent >= 100 && main.renderer.crystalReady, id = `${light} ${tint} ${percent} ${crystal}`;
      if (el.dataset.key === id || !hydrated(el)) continue;
      const known = pictures.get(id);
      const url = known ?? main.renderer.snap(Math.min(1, percent / 100), crystal, LIGHTS[light], liquidOf(tint), Math.max(0, percent - 100));
      if (!known) { pictures.set(id, url); main.body.refresh(); }
      el.dataset.key = id; el.style.setProperty("--snap", `url(${url})`);
      if (!known) return;
    }
  }

  function tick(now: number) {
    const raw = now - last, dt = Math.min(0.034, raw / 1000);
    last = now; count++;
    const jump = wide !== innerWidth; wide = innerWidth;
    const still = reduced.matches || root.dataset.motion === "reduce", { light, liquid } = currentLook(), saving = lightMode();
    if (!still && !saving) lag.frame(raw / 1000);
    touch.frame(dt, still, jump, count, opaque.matches);
    if (!failed && main && face) {
      const states = [main.renderer.status, face.renderer.status];
      if (states.includes("failed")) fail();
      else if (!states.includes("wait")) {
        const stage = activeStage(), place = document.querySelector<HTMLElement>("[data-liquid-face]"), exit = place?.offsetWidth ? place : null; // hidden while a session runs
        // While a page is pinned to the screen the drop is too: painted in page coordinates it would trail behind the scroll.
        main.body.pin(document.querySelector("[data-liquid-pinned]") !== null);
        const shared = { dt, raw, jump, saving, light, liquid, mood: currentMood(), pointer: touch.pointer, pull: touch.pull, exit: exit?.dataset.liquidFace === "page" ? null : exit };
        main.body.frame({ ...shared, still, target: stage?.element ?? null, values: stage?.values ?? null });
        const calm = still || CALM_PAGES.includes(location.pathname);
        face.body.frame({ ...shared, still: calm, target: exit, values: null });
        if (count % 3 === 0) badges(light, liquid);
        if (root.dataset.liquid !== "on") root.dataset.liquid = "on";
      }
    }
    next(still);
  }
  /** Reduced motion needs no steady loop: a slow look for changes is enough, and costs almost nothing. */
  function next(still: boolean) {
    if (document.hidden || off.signal.aborted) return;
    if (still) timer = window.setTimeout(() => { raf = requestAnimationFrame(tick); }, STILL_DELAY);
    else raf = requestAnimationFrame(tick);
  }
  function halt() { cancelAnimationFrame(raf); clearTimeout(timer); }
  document.addEventListener("visibilitychange", () => { halt(); last = performance.now(); lag.reset(); next(false); }, { signal: off.signal });
  next(false);

  return () => {
    halt(); off.abort(); touch.dispose();
    made.forEach(({ renderer }) => { renderer.dispose(); renderer.canvas.remove(); });
    delete root.dataset.liquid;
  };
}
