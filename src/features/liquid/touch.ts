import { clamp, type Pull } from "./physics";

/** Every glass button: the shared Button / ButtonLink, and shell pieces that opt in with `lq-b`. */
const PRESSABLE = ".focusly-button:not(.button-ghost), .lq-b";
const EDGE = "[data-liquid-edge]";

/*
 * The page may still be hydrating when the engine starts (server HTML hydrates piece by piece). Writing to
 * an element before React has compared it would look like a server / client mismatch, so the engine leaves
 * it alone until React has attached its own key to it. If that key ever changes, controls stay plain.
 */
const known = new WeakSet<Element>();
export function hydrated(el: Element): boolean {
  if (known.has(el)) return true;
  for (const key in el) if (key.startsWith("__reactFiber$")) { known.add(el); return true; }
  return false;
}
/** The element under the pointer that matches, once it is ready. */
const near = (target: EventTarget | null, selector: string) => {
  const el = target instanceof Element ? target.closest<HTMLElement>(selector) : null;
  return el && hydrated(el) ? el : null;
};

type Press = { el: HTMLElement; down: boolean; ox: number; oy: number; x: number; y: number; s: number; vx: number; vy: number; vs: number; tx: number; ty: number };
type Lens = { x: number; v: number; w: number };
type Drag = { el: HTMLElement; id: number; sx: number; x: number | null };

const itemsOf = (group: HTMLElement) => [...group.querySelectorAll<HTMLElement>("[data-on]")];

/**
 * Touch physics shared by every control: squishy glass buttons, sliding lenses, edge refraction
 * and the header that steps aside. One delegated listener on the document, no hook per button.
 */
export class Touch {
  readonly pointer = { x: innerWidth * 0.5, y: innerHeight * 0.4 };
  pull: Pull | null = null;
  onRelease: (() => void) | null = null;
  private readonly off = new AbortController();
  private readonly lenses = new WeakMap<HTMLElement, Lens>();
  private readonly maps = new Map<string, string>();
  private readonly filters: SVGSVGElement[] = [];
  private press: Press | null = null;
  private drag: Drag | null = null;
  private eaten = 0;
  private scrolled = 0;

  constructor() {
    const on = <K extends keyof DocumentEventMap>(type: K, run: (event: DocumentEventMap[K]) => void, capture = false) =>
      document.addEventListener(type, run, { signal: this.off.signal, capture, ...(capture ? {} : { passive: true }) });
    on("pointermove", (event) => this.move(event));
    on("pointerdown", (event) => this.down(event));
    on("pointerup", () => this.up());
    on("pointercancel", () => this.up());
    // A drag that ended on another tab already chose it; the browser's own click must not choose again.
    on("click", (event) => {
      if (event.isTrusted && performance.now() - this.eaten < 300 && (event.target as Element).closest?.("[data-seg]")) { event.stopPropagation(); event.preventDefault(); }
    }, true);
  }

  private down(event: PointerEvent) {
    if (event.button !== 0 || !(event.target instanceof Element)) return;
    const { clientX: x, clientY: y, target } = event;
    this.pointer.x = x; this.pointer.y = y;
    const stage = target.closest("[data-liquid-stage]");
    if (stage) { this.pull = { ox: x, oy: y, dx: 0, dy: 0 }; try { stage.setPointerCapture(event.pointerId); } catch { /* The pointer is already gone. */ } }
    const button = near(target, PRESSABLE);
    if (button && !button.matches(":disabled, [aria-disabled=true]")) {
      this.release(); this.shine(button, event); button.dataset.press = "1";
      this.press = { el: button, down: true, ox: x, oy: y, x: 0, y: 0, s: 1, vx: 0, vy: 0, vs: 0, tx: 0, ty: 0 };
    }
    const group = target.closest<HTMLElement>("[data-seg]");
    if (group) this.drag = { el: group, id: event.pointerId, sx: x, x: null };
  }

  private move(event: PointerEvent) {
    const { clientX: x, clientY: y, target } = event;
    this.pointer.x = x; this.pointer.y = y;
    if (this.pull) { this.pull.dx = x - this.pull.ox; this.pull.dy = y - this.pull.oy; }
    const button = near(target, PRESSABLE);
    if (button) this.shine(button, event);
    if (this.press?.down) { this.press.tx = clamp((x - this.press.ox) * 0.22, -16, 16); this.press.ty = clamp((y - this.press.oy) * 0.22, -12, 12); }
    const { drag } = this;
    if (!drag) return;
    if (drag.x === null) {
      if (Math.abs(x - drag.sx) < 8) return;
      try { drag.el.setPointerCapture(drag.id); } catch { /* The pointer is already gone. */ }
    }
    drag.x = x - drag.el.getBoundingClientRect().left;
  }

  private up() {
    if (this.pull) { this.pull = null; this.onRelease?.(); }
    if (this.press) { this.press.down = false; this.press.tx = this.press.ty = 0; delete this.press.el.dataset.press; }
    const { drag } = this;
    this.drag = null;
    if (!drag || drag.x === null) return;
    const at = drag.x;
    const nearest = itemsOf(drag.el).map((el) => ({ el, far: Math.abs(el.offsetLeft + el.offsetWidth / 2 - at) })).sort((a, b) => a.far - b.far)[0];
    this.eaten = performance.now();
    nearest?.el.click();
  }

  /** The light on the glass follows the pointer. */
  private shine(button: HTMLElement, event: PointerEvent) {
    const r = button.getBoundingClientRect();
    button.style.setProperty("--mx", `${((event.clientX - r.left) / r.width * 100).toFixed(1)}%`);
    button.style.setProperty("--my", `${((event.clientY - r.top) / r.height * 100).toFixed(1)}%`);
  }

  private release() { if (this.press) { this.press.el.style.transform = ""; delete this.press.el.dataset.press; this.press = null; } }

  /** `jump`: the screen changed its size, so each lens takes its new place at once (gliding there would widen a phone's page). */
  frame(dt: number, still: boolean, jump: boolean, count: number, solid: boolean) {
    document.querySelectorAll<HTMLElement>("[data-seg]").forEach((group) => this.slide(group, dt, still || jump));
    this.squish(dt, still);
    const y = scrollY, root = document.documentElement;
    if (Math.abs(y - this.scrolled) > 6 || y < 14) {
      const away = y > 60 && y > this.scrolled ? "1" : "0";
      if (root.dataset.scrolled !== away) root.dataset.scrolled = away;
      this.scrolled = y;
    }
    // Real refraction at the edge of floating glass: Chromium only. Other browsers keep the plain frosted glass from the stylesheet.
    if (count % 20 === 1 && /Chrome\//.test(navigator.userAgent)) document.querySelectorAll<HTMLElement>(EDGE).forEach((el) => {
      if (!hydrated(el)) return;
      const filter = solid || !el.offsetWidth ? "" : `blur(4.5px) url(#${this.edge(el.offsetWidth, el.offsetHeight)}) saturate(1.7)`;
      if (el.dataset.edge !== filter) { el.dataset.edge = filter; el.style.backdropFilter = filter; }
    });
  }

  private slide(group: HTMLElement, dt: number, still: boolean) {
    const chosen = itemsOf(group).find((el) => el.dataset.on === "1"), lens = group.querySelector<HTMLElement>("[data-lens]");
    if (!lens || !hydrated(group) || !hydrated(lens)) return;
    const shown = chosen ? "1" : "0";
    if (lens.style.opacity !== shown) lens.style.opacity = shown;
    if (!group.dataset.live) group.dataset.live = "1";
    if (!chosen?.offsetWidth) return;
    const dragged = this.drag?.el === group ? this.drag.x : null, w = chosen.offsetWidth;
    const to = dragged === null ? chosen.offsetLeft : clamp(dragged - w / 2, 3, group.offsetWidth - w - 3);
    let now = this.lenses.get(group);
    if (!now || still) { now = { x: to, v: 0, w: 0 }; this.lenses.set(group, now); }
    if (dragged === null && Math.abs(to - now.x) < 0.05 && Math.abs(now.v) < 0.5 && now.w === w) return;
    now.w = w;
    now.v += ((to - now.x) * (dragged === null ? 260 : 620) - now.v * (dragged === null ? 21 : 38)) * dt;
    now.x += now.v * dt;
    const stretch = clamp(Math.abs(now.v) / 2600, 0, 0.42), held = dragged !== null;
    lens.style.width = `${w}px`;
    lens.style.transform = `translateX(${now.x.toFixed(2)}px) scale(${(1 + stretch + (held ? 0.07 : 0)).toFixed(3)},${(1 - stretch * 0.5 + (held ? 0.1 : 0)).toFixed(3)})`;
  }

  private squish(dt: number, still: boolean) {
    const p = this.press;
    if (!p) return;
    if (still) { if (!p.down) this.press = null; return; }
    const damping = p.down ? 26 : 13;
    p.vx += ((p.tx - p.x) * 420 - p.vx * damping) * dt; p.x += p.vx * dt;
    p.vy += ((p.ty - p.y) * 420 - p.vy * damping) * dt; p.y += p.vy * dt;
    p.vs += (((p.down ? 1.055 : 1) - p.s) * 420 - p.vs * damping) * dt; p.s += p.vs * dt;
    const sx = p.s + Math.abs(p.x) * 0.006 - Math.abs(p.y) * 0.003, sy = p.s + Math.abs(p.y) * 0.008 - Math.abs(p.x) * 0.003;
    p.el.style.transform = `translate(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px) scale(${sx.toFixed(4)},${sy.toFixed(4)})`;
    if (!p.down && Math.abs(p.s - 1) + Math.abs(p.x) + Math.abs(p.vs) * 0.1 < 0.004) this.release();
  }

  /** A lens map per size, shared by pieces of the same size. */
  private edge(w: number, h: number): string {
    const key = `${w}x${h}`, known = this.maps.get(key);
    if (known) return known;
    const canvas = document.createElement("canvas"), context = canvas.getContext("2d")!;
    canvas.width = w; canvas.height = h;
    const image = context.createImageData(w, h), radius = Math.min(34, h / 2), bezel = Math.min(24, h * 0.4);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const px = i + 0.5 - w / 2, py = j + 0.5 - h / 2;
      const qx = Math.max(Math.abs(px) - (w / 2 - radius), 0), qy = Math.max(Math.abs(py) - (h / 2 - radius), 0), far = Math.hypot(qx, qy) || 1;
      const bend = clamp(1 - (radius - far) / bezel, 0, 1) ** 2.2, at = (j * w + i) * 4;
      image.data[at] = 128 - Math.sign(px) * qx / far * bend * 127;
      image.data[at + 1] = 128 - Math.sign(py) * qy / far * bend * 127;
      image.data[at + 2] = 128; image.data[at + 3] = 255;
    }
    context.putImageData(image, 0, 0);
    const id = `liquid-edge-${key}`, svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", "0"); svg.setAttribute("height", "0"); svg.setAttribute("aria-hidden", "true"); svg.style.position = "absolute";
    svg.innerHTML = `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${canvas.toDataURL()}" x="0" y="0" width="${w}" height="${h}" result="m" preserveAspectRatio="none"/><feDisplacementMap in="SourceGraphic" in2="m" scale="64" xChannelSelector="R" yChannelSelector="G"/></filter>`;
    document.body.appendChild(svg);
    this.filters.push(svg); this.maps.set(key, id);
    return id;
  }

  dispose() {
    this.off.abort(); this.release();
    this.filters.forEach((svg) => svg.remove());
    document.querySelectorAll<HTMLElement>(EDGE).forEach((el) => { el.style.backdropFilter = ""; delete el.dataset.edge; });
    document.querySelectorAll<HTMLElement>("[data-seg][data-live]").forEach((el) => { delete el.dataset.live; });
    delete document.documentElement.dataset.scrolled;
  }
}
