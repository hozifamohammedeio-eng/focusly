/**
 * Decides between the 3D and the 2D city BEFORE anything 3D is requested. No three.js here.
 * A value the browser does not report (Safari and Firefox have no deviceMemory) is unknown, never "weak".
 */
import { noteGpu } from "@/features/performance/device";

export type CityView = "2d" | "3d";
export type DeviceProbe = {
  webgl: "ok" | "software" | "none";
  /** null = the browser does not say. */
  maxTexture: number | null; memory: number | null; cores: number | null;
};
export type DeviceLimit = "no_webgl" | "software" | "weak";
export type ViewReason = DeviceLimit | "failed" | "slow" | "choice" | "forced" | null;

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;
const known = (v: unknown): number | null => typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null;

export function deviceLimit(p: DeviceProbe): DeviceLimit | null {
  if (p.webgl === "none") return "no_webgl";
  if (p.webgl === "software") return "software";
  if (p.memory !== null && (p.memory <= 1 || (p.memory <= 2 && p.cores !== null && p.cores <= 4))) return "weak";
  if (p.maxTexture !== null && p.maxTexture < 4096) return "weak";
  return null;
}

type Source = { canvas: () => HTMLCanvasElement; memory: unknown; cores: unknown };
/** Opens a tiny WebGL2 context (what the 3D city needs), reads its limits and releases it at once. */
export function probeDevice(from: Source): DeviceProbe {
  const probe: DeviceProbe = { webgl: "none", maxTexture: null, memory: known(from.memory), cores: known(from.cores) };
  let gl: WebGL2RenderingContext | null = null;
  try {
    gl = from.canvas().getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    // Refused only because it would be slow: WebGL exists, but without a real graphics card behind it.
    if (!gl) { gl = from.canvas().getContext("webgl2"); if (gl) probe.webgl = "software"; }
    else probe.webgl = "ok";
    if (!gl) return probe;
    noteGpu(gl);
    probe.maxTexture = known(gl.getParameter(gl.MAX_TEXTURE_SIZE));
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name: unknown = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    if (typeof name === "string" && SOFTWARE.test(name)) probe.webgl = "software";
  } catch { if (!gl) probe.webgl = "none"; }
  try { gl?.getExtension("WEBGL_lose_context")?.loseContext(); } catch { /* Released with the canvas anyway. */ }
  return probe;
}

export type ViewInput = {
  limit: DeviceLimit | null; choice: CityView | null;
  /** 3D broke or was too slow during this visit. */
  problem: "failed" | "slow" | null;
  /** 3D was too slow on this device recently. */
  slowBefore: boolean; forced: boolean;
};
export type ViewDecision = { view: CityView; reason: ViewReason; can3D: boolean };

export function decideView(i: ViewInput): ViewDecision {
  const can3D = i.limit !== "no_webgl", two = (reason: ViewReason): ViewDecision => ({ view: "2d", reason, can3D });
  if (i.forced) return two("forced");
  if (!can3D) return two("no_webgl");
  if (i.problem) return two(i.problem);
  if (i.choice) return { view: i.choice, reason: "choice", can3D };
  if (i.slowBefore) return two("slow");
  return i.limit ? two(i.limit) : { view: "3d", reason: null, can3D };
}

/**
 * Watches the real frame times. The scene first lowers its own resolution; this reports when that is not enough:
 * under 20 fps at the lowest resolution, or under 12 fps at any, for two 3-second windows in a row.
 */
export function createSlowWatch(onSlow: () => void) {
  let warmUp = 2, time = 0, frames = 0, strikes = 0, done = false;
  return {
    frame(seconds: number, lowest: boolean) {
      if (done || !(seconds > 0) || seconds > 5) return; // over 5 s: the computer slept, not a slow frame
      if (warmUp > 0) { warmUp -= seconds; return; }
      time += seconds; frames++;
      if (time < 3) return;
      strikes = frames / time < (lowest ? 20 : 12) ? strikes + 1 : 0; time = frames = 0;
      if (strikes >= 2) { done = true; onSlow(); }
    },
    /** After the tab was hidden: start counting again. */
    reset() { warmUp = 2; time = frames = strikes = 0; },
  };
}
