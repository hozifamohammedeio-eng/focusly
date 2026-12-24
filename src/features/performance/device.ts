/**
 * The lighter mode for weak devices: same design, fewer pixels and calmer frame rates. Chosen automatically,
 * from the graphics card's name (built-in laptop graphics, older phones) or from real frame times measured on
 * this device. A value the browser does not report is unknown, never "weak". Nothing is sent to the server.
 */
const SLOW_KEY = "focusly-light-mode", SLOW_DAYS = 7;

const WEAK_GPU = [
  /\bvega (?:3|6|7|8|9|10|11)\b|radeon(?:\(tm\))? (?:r[2-7] )?graphics/i, // AMD, built in. Not "RX Vega 56" or "780M".
  /intel.*\b(?:u?hd graphics|iris(?:\(r\))? (?:plus|pro))/i,
  /mali-(?:t\d|4\d|g3\d|g5[0-2]|g7[12]\b)|adreno.* (?:[3-5]\d\d|61\d)\b|powervr/i,
];

export function weakDevice(from: { gpu: string | null; memory: number | null; cores: number | null }): boolean {
  if (from.gpu && WEAK_GPU.some((name) => name.test(from.gpu!))) return true;
  return from.memory !== null && from.cores !== null && from.memory <= 4 && from.cores <= 4;
}

/** Calls back once when the page stays under 45 frames a second for two 4-second windows in a row. */
export function createLagWatch(onLag: () => void) {
  let warmUp = 5, time = 0, frames = 0, strikes = 0, done = false;
  return {
    frame(seconds: number) {
      if (done || !(seconds > 0) || seconds > 0.25) return; // a single long pause is loading, not a weak device
      if (warmUp > 0) { warmUp -= seconds; return; }
      time += seconds; frames++;
      if (time < 4) return;
      strikes = frames / time < 45 ? strikes + 1 : 0; time = frames = 0;
      if (strikes >= 2) { done = true; onLag(); }
    },
    /** After the tab was hidden: start counting again. */
    reset() { warmUp = 5; time = frames = strikes = 0; },
  };
}

let gpu: string | null = null, measured: boolean | null = null, light: boolean | null = null;

/** Reads the name from a WebGL context that is open anyway: a new one only for this would cost time. */
export function noteGpu(gl: WebGLRenderingContext | WebGL2RenderingContext) {
  if (gpu) return;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const name: unknown = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  if (typeof name === "string" && name) { gpu = name; light = null; }
}

export function noteLag() {
  measured = true; light = null;
  try { localStorage.setItem(SLOW_KEY, String(Date.now())); } catch { /* Storage is optional: it still holds for this visit. */ }
}

export function lightMode(): boolean {
  if (light !== null) return light;
  if (measured === null) {
    try { const at = Number(localStorage.getItem(SLOW_KEY)); measured = at > 0 && Date.now() - at < SLOW_DAYS * 864e5; } catch { measured = false; }
  }
  const { deviceMemory: memory, hardwareConcurrency: cores } = navigator as Navigator & { deviceMemory?: number };
  return light = measured || weakDevice({ gpu, memory: memory ?? null, cores: cores || null });
}
