import type { CompanionState } from "@/features/study-companion/state";
import { LIGHTS, TINTS, type Liquid } from "./palette";
import type { Colours, DropRenderer, DropState } from "./renderer";
import type { StageValues } from "./state";
import type { Light } from "@/features/theme/light";

/* The numbers in this file are the approved feel of the liquid. Keep them. */

export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** [eyes open, smile, focus] for each of the companion's five moods. */
const MOODS: Record<CompanionState, readonly [number, number, number]> = {
  happy: [1, 0, 0], celebrate: [1, 1, 0], focus: [0.75, 0, 1], sleepy: [0, -1, 0], thinking: [0.55, 0, 0],
};

/** The CSS size of the canvas element; the real size comes from the transform. */
export const CANVAS_SIZE = 400;
const MIN_QUALITY = 0.8;
/** A drop this full may soon be a crystal. */
const CRYSTAL_NEAR = 0.7;
/** Lighter mode: a calm drop is painted 30 times a second and with fewer pixels. Its movement stays the same. */
const SAVING_GAP = 30, SAVING_DPR = 1.15;

export type Pull = { ox: number; oy: number; dx: number; dy: number };
export type Frame = {
  dt: number; raw: number; still: boolean; /** The screen changed its size: be at the new place at once. */ jump?: boolean; /** Weak device: paint less often and smaller. */ saving?: boolean; light: Light; liquid: Liquid; mood: CompanionState;
  /** Pointer in viewport coordinates. */
  pointer: { x: number; y: number }; pull: Pull | null;
  target: HTMLElement | null; values: StageValues | null;
  /** Where the drop goes to disappear when the page has no stage. */
  exit: HTMLElement | null;
};
type Axis = "x" | "y" | "s";
type Sprung = "L" | "vx" | "vy" | "kx" | "ky";

/** One liquid-glass body. It glides to its target, wherever the page puts it, and moves like a heavy liquid. */
export class Body {
  readonly u: DropState = { L: 0.5, C: 0, W: 0.8, S: 0, N: 0, vx: 0, vy: 0, kx: 0, ky: 0, yaw: 0, pit: 0.06, o: 1, m: 0, q: 0, ex: 0, ey: 0 };
  private readonly speed: Record<Sprung, number> = { L: 0, vx: 0, vy: 0, kx: 0, ky: 0 };
  private place: Record<Axis, number> = { x: 0, y: 0, s: 0 };
  private velocity: Record<Axis, number> = { x: 0, y: 0, s: 0 };
  private colours: Colours | null = null;
  private time: number;
  private frames = 0;
  private quality = 1;
  private skip = 0;
  private slow = 16;
  private seen = false;
  private pinned = false;
  /** The face glides from one place to another (button, panel), then holds on to that place instead of trailing behind it. */
  private held: HTMLElement | null = null;
  private signature = "";
  private unpainted = 0;
  private blink = 3;

  constructor(private readonly layer: HTMLElement, private readonly renderer: DropRenderer, private readonly face: boolean) {
    this.time = face ? 7 : 2;
  }

  get canvas() { return this.renderer.canvas; }
  poke(energy: number) { this.u.W = Math.min(2.4, this.u.W + energy); this.speed.kx += energy * (Math.random() > 0.5 ? 3 : -3); this.speed.L += 0.1 * energy; }
  /** Forces the next still frame to be painted again. */
  refresh() { this.signature = ""; }

  /** Moves the layer between the page and the screen without moving the drop. */
  pin(on: boolean) {
    if (on === this.pinned) return;
    this.pinned = on;
    this.place.y += (on ? 1 : -1) * document.body.getBoundingClientRect().top;
    this.layer.style.position = on ? "fixed" : "";
  }

  frame({ dt, raw, still, jump, saving = false, light, liquid, mood, pointer, pull: anyPull, target, values, exit }: Frame) {
    const { u, face, layer } = this, bounds = layer.getBoundingClientRect(), s = values;
    const goal = this.goal(target, exit, bounds);
    const first = !this.seen;
    if (first || still || jump || (face && target && target === this.held)) { this.place = { ...goal }; this.velocity = { x: 0, y: 0, s: 0 }; this.seen = !!target; }
    // A drop that has vanished comes back where it is wanted; it does not fly in from far away.
    if (target && this.place.s < 14 && Math.hypot(goal.x - this.place.x, goal.y - this.place.y) > innerHeight) { this.place = { ...goal, s: 0 }; this.velocity = { x: 0, y: 0, s: 0 }; }
    const before = this.velocity.x;
    for (const axis of ["x", "y", "s"] as const) {
      this.velocity[axis] += ((goal[axis] - this.place[axis]) * (target ? 95 : 130) - this.velocity[axis] * (target ? 14.5 : 21)) * dt;
      this.place[axis] += this.velocity[axis] * dt;
    }
    if (face) this.held = target && Math.hypot(goal.x - this.place.x, goal.y - this.place.y, goal.s - this.place.s) < 0.5 && Math.hypot(this.velocity.x, this.velocity.y, this.velocity.s) < 8 ? target : null;
    const gone = this.place.s < 14;
    this.canvas.style.opacity = gone ? "0" : "1";
    if (gone) { this.place.s = Math.max(this.place.s, 0); return; }

    const size = Math.max(this.place.s, 120), snapTo = still || first;
    const ease = (key: keyof DropState, to: number, rate: number) => { u[key] += (to - u[key]) * (snapTo ? 1 : 1 - Math.exp(-rate * dt)); };
    const spring = (key: Sprung, to: number, stiffness: number, damping: number) => {
      if (snapTo) { u[key] = to; this.speed[key] = 0; return; }
      this.speed[key] += ((to - u[key]) * stiffness - this.speed[key] * damping) * dt;
      u[key] += this.speed[key] * dt;
    };
    const crystal = !face && !!s?.crystal, running = !face && !!s?.running;
    spring("L", face ? 1.12 : s?.level ?? u.L, 34, 6.5); u.L = clamp(u.L, 0, 1.14);
    ease("C", crystal ? 1 : 0, 5); if (u.C < 0.002) u.C = 0;
    ease("S", !face && s?.satellites ? 1 : 0, 2.6);
    ease("W", crystal ? 0 : face ? 0.8 : running ? 0.45 : 0.8, 1.5);
    this.mixColours(light, liquid, still ? 1 : 1 - Math.exp(-4 * dt));
    ease("N", LIGHTS[light].N, 4);

    const pull = face ? null : anyPull;
    let px = this.velocity.x / size * 0.09, py = -this.velocity.y / size * 0.09;
    if (pull) { px += pull.dx / size * 0.9; py -= pull.dy / size * 0.9; }
    const strength = Math.hypot(px, py), most = face ? 0.16 : 0.42, limit = strength > most ? most / strength : 1;
    spring("vx", px * limit, 210, 11); spring("vy", py * limit, 210, 11);
    if (dt > 0 && !still) this.speed.kx += clamp((this.velocity.x - before) / dt / size * 0.05, -9, 9) * dt;
    spring("kx", pull ? clamp(pull.dx / size, -0.4, 0.4) : 0, 46, 2.6); spring("ky", 0.04, 40, 3); u.kx = clamp(u.kx, -0.5, 0.5);
    if (!still) this.time += dt * (running ? 0.7 : 1);

    if (face) this.look(mood, still, dt, ease, pointer.x - bounds.left, pointer.y - bounds.top);
    else {
      ease("yaw", (still ? 0.1 : 0.25 * Math.sin(this.time * 0.23)) + (pointer.x / innerWidth - 0.5) * 0.44, 5);
      ease("pit", 0.16 + (pointer.y / innerHeight - 0.5) * 0.14, 5);
    }

    const { x, y, s: across } = this.place;
    this.canvas.style.transform = `translate(${(x - across / 2).toFixed(2)}px,${(y - across / 2).toFixed(2)}px) scale(${(across / CANVAS_SIZE).toFixed(4)})`;
    if (!face && target) this.cutClock(target, bounds.top);

    // Off the screen: keep moving, paint nothing.
    const top = bounds.top + y - across / 2;
    if (top > innerHeight || top + across < 0) return;
    // The crystal takes the graphics card seconds to build, and holds up a page opened meanwhile: only when one is near.
    if (!face && this.time > 3.2 && (crystal || running || (s?.level ?? 0) >= CRYSTAL_NEAR)) this.renderer.prepareCrystal();
    this.paint(raw, still, saving, goal.s, strength, running, [s?.level, light, liquid, crystal, mood, x, y].join());
  }

  private goal(target: HTMLElement | null, exit: HTMLElement | null, bounds: DOMRect): Record<Axis, number> {
    const centre = (element: HTMLElement) => {
      const r = element.getBoundingClientRect();
      return { x: r.left - bounds.left + r.width / 2, y: r.top - bounds.top + r.height / 2, w: r.width, h: r.height };
    };
    if (target) {
      const { x, y, w, h } = centre(target), side = Math.min(w, h);
      return { x, y: y - (this.face ? 0 : h * 0.02), s: this.face ? side * 1.36 : Math.min(side * 1.3, bounds.width * 1.1) };
    }
    if (!this.face && exit?.offsetWidth) { const { x, y } = centre(exit); return { x, y, s: 0 }; }
    return { x: this.place.x, y: this.place.y, s: 0 };
  }

  private mixColours(light: Light, liquid: Liquid, amount: number) {
    const to = LIGHTS[light], tint = TINTS[liquid];
    this.colours ??= { bg: [...to.BG], key: [...to.KEY], liquid: { A1: [...tint.A1], A2: [...tint.A2], AB: [...tint.AB] } };
    const { bg, key, liquid: now } = this.colours;
    for (const i of [0, 1, 2] as const) {
      bg[i] += (to.BG[i] - bg[i]) * amount;
      key[i] += (to.KEY[i] - key[i]) * amount;
      for (const name of ["A1", "A2", "AB"] as const) now[name][i] += (tint[name][i] - now[name][i]) * amount;
    }
  }

  /** The companion's face: it blinks, breathes and looks at the pointer. */
  private look(mood: CompanionState, still: boolean, dt: number, ease: (key: keyof DropState, to: number, rate: number) => void, x: number, y: number) {
    const [open, smile, focus] = MOODS[mood], { u } = this, t = this.time, thinking = mood === "thinking", sleepy = mood === "sleepy";
    const dx = clamp((x - this.place.x) / 420, -1, 1), dy = clamp((this.place.y - y) / 420, -1, 1);
    this.blink -= dt; if (this.blink < -0.13) this.blink = 2.2 + Math.random() * 3.4;
    ease("o", open * (this.blink < 0 && !still ? 0.06 : 1), this.blink < 0 ? 40 : 16);
    ease("m", smile, 12); ease("q", focus, 60);
    ease("ex", thinking ? -0.8 : sleepy ? 0 : dx, 6);
    ease("ey", thinking ? 1 + (still ? 0 : 0.25 * Math.sin(t * 3)) : sleepy ? -0.6 : dy, 6);
    ease("yaw", (still ? 0 : 0.12 * Math.sin(t * 0.7)) - u.ex * 0.32, 5);
    ease("pit", 0.04 - u.ey * 0.12, 5);
  }

  /** Digits inside the drop change colour exactly at the liquid's surface. */
  private cutClock(target: HTMLElement, top: number) {
    const clock = target.querySelector<HTMLElement>("[data-liquid-clock]");
    if (!clock) return;
    const r = clock.getBoundingClientRect(), surface = this.place.y - (this.u.L * 2 - 1) * this.place.s / 3;
    clock.style.setProperty("--wl", `${clamp((surface - (r.top - top)) / r.height * 100, 0, 100).toFixed(1)}%`);
  }

  /** Cost control: a calm frame rate while focusing, then fewer frames, then (last) slightly softer pictures. */
  private paint(raw: number, still: boolean, saving: boolean, wanted: number, strength: number, running: boolean, signature: string) {
    const { face } = this;
    this.frames++;
    if (!still) {
      this.unpainted += raw;
      // Dragged or gliding: every frame. Calm: 30 a second.
      if (saving && strength < 0.02 && this.unpainted < SAVING_GAP) return;
      if (!saving && (running || (face && this.place.s < 160)) && this.frames % 2 && strength < 0.02) return;
      if (this.skip && this.frames % this.skip) return;
      this.slow = this.slow * 0.95 + Math.min(raw, 160) * 0.05;
      if (this.slow > 27 && this.frames > 60) {
        if (!this.skip) this.skip = 2;
        else if (this.quality > MIN_QUALITY) this.quality = Math.max(MIN_QUALITY, this.quality - 0.1);
        else this.skip = Math.min(3, this.skip + 1);
        this.frames = 0; this.slow = 16;
      }
      this.unpainted = 0;
    }
    const pixels = Math.max(wanted, face ? 90 : 160) * Math.min(devicePixelRatio || 1, saving ? SAVING_DPR : 2) * this.quality;
    const size = clamp(Math.round(pixels / 16) * 16, face ? 176 : 320, 1280);
    if (still) { const key = `${size},${signature}`; if (key === this.signature) return; this.signature = key; }
    if (this.colours) this.renderer.paint(size, this.time, this.u, this.colours);
  }
}
