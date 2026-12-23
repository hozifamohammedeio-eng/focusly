/*
 * One focus session as a function of the scroll: q goes from 0 (the headline) to 1 (the floor is built).
 * Pure numbers, no page. The ranges are the approved ones of the design; keep them.
 */
export type Screen = { /** The steady part of the screen (small viewport). */ width: number; height: number; /** The city picture's box. */ layerWidth: number; layerHeight: number; rtl: boolean };

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const smooth = (from: number, to: number, value: number) => { const k = clamp((value - from) / (to - from), 0, 1); return k * k * (3 - 2 * k); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** When each text is on the screen. */
const TEXTS = [[-1, 0.075], [0.12, 0.215], [0.235, 0.5], [0.57, 0.69], [0.8, 9]] as const;
export const SESSION_SECONDS = 25 * 60;
const LANDS = 0.885;

export function clockAt(q: number): string {
  const left = Math.round(SESSION_SECONDS * (1 - clamp((q - 0.215) / 0.315, 0, 1)));
  return `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
}

export function frameAt(q: number, { width: W, height: H, layerWidth: LW, layerHeight: LH, rtl }: Screen) {
  const wide = W >= 680 && W > H, fill = clamp((q - 0.215) / 0.315, 0, 1);
  const steps = TEXTS.map(([start, end]) => {
    const opacity = Math.min(smooth(start, start + 0.035, q), 1 - smooth(end - 0.035, end, q));
    return { opacity, shift: (q < (start + Math.min(end, 1)) / 2 ? 1 : -1) * (1 - opacity) * 34 };
  });

  // The top built floor of the central tower, in the picture as it is cropped now (object-fit: cover, object-position 50% 42% / 60%).
  const landscape = LW / LH > 0.95, iw = landscape ? 1500 : 700, ih = landscape ? 940 : 1240, oy = landscape ? 0.42 : 0.6;
  const zoom = 1.16 - 0.16 * smooth(0.7, 0.97, q), scale = Math.max(LW / iw, LH / ih) * zoom;
  const tower = { x: LW * 0.5 - 0.0005 * iw * scale, y: (landscape ? 0.468 : 0.479) * ih * scale - (ih * scale - LH) * oy };

  // The drop: beside the headline, then centre stage, then down to the tower.
  const centre = smooth(0.05, 0.15, q), down = smooth(0.73, LANDS, q);
  const hero = wide ? Math.min(H * 0.7, W * 0.42) : Math.min(W * 0.84, H * 0.42), base = wide ? H * 0.6 : Math.min(W * 0.86, H * 0.48);
  return {
    wide, steps, zoom, tower, base,
    size: mix(mix(hero, base, centre), 34, down),
    x: mix(mix(wide ? W * (rtl ? 0.27 : 0.73) : W * 0.5, W * 0.5, centre), tower.x, down),
    y: mix(mix(wide ? H * 0.54 : H * 0.335, wide ? H * 0.43 : H * 0.4, centre), tower.y, down * down),
    level: q < 0.13 ? 0.56 * (1 - smooth(0.03, 0.12, q)) : fill * 1.04,
    crystal: q > 0.545, satellites: q < 0.05,
    clock: Math.min(smooth(0.1, 0.14, q), 1 - smooth(0.525, 0.55, q)), time: clockAt(q),
    hint: 1 - smooth(0, 0.03, q), night: smooth(0.68, 0.78, q), dark: q > 0.685, landed: q > LANDS,
  };
}
