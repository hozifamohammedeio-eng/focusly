import type { Accent } from "@/features/theme/theme-types";
import { DEFAULT_LIGHT, isLight, type Light } from "@/features/theme/light";

export type Vec3 = [number, number, number];
export type LightValues = { N: number; BG: Vec3; KEY: Vec3 };
export type LiquidValues = { A1: Vec3; A2: Vec3; AB: Vec3 };
export type Liquid = "emerald" | "blue" | "amber";
/** Subjects and badges may also be violet or rose; the app-wide liquid may not. */
export type Tint = Liquid | "rose" | "violet";

export const LIGHTS: Record<Light, LightValues> = {
  day: { N: 0, BG: [0.925, 0.941, 0.937], KEY: [1, 0.99, 0.96] },
  dusk: { N: 1, BG: [0.051, 0.035, 0.039], KEY: [1, 0.72, 0.5] },
  night: { N: 1, BG: [0.0235, 0.0314, 0.0353], KEY: [0.86, 0.95, 1] },
};

export const TINTS: Record<Tint, LiquidValues> = {
  emerald: { A1: [0.18, 0.74, 0.63], A2: [0, 0.2, 0.22], AB: [1.75, 0.4, 0.56] },
  blue: { A1: [0.3, 0.62, 0.98], A2: [0.02, 0.12, 0.34], AB: [1.7, 0.75, 0.25] },
  amber: { A1: [1, 0.7, 0.26], A2: [0.4, 0.15, 0], AB: [0.25, 0.75, 1.9] },
  rose: { A1: [1, 0.48, 0.62], A2: [0.36, 0.02, 0.13], AB: [0.3, 1.6, 0.9] },
  violet: { A1: [0.62, 0.52, 1], A2: [0.14, 0.06, 0.38], AB: [1, 1.3, 0.35] },
};

/** The stored accent names are older than the three liquids: violet (the stored default) and green are both emerald. */
export const LIQUID_OF: Record<Accent, Liquid> = { violet: "emerald", green: "emerald", blue: "blue", orange: "amber" };

/** The light and liquid in use now, read from <html>. */
export function currentLook(): { light: Light; liquid: Liquid } {
  const { light, accent } = document.documentElement.dataset;
  return { light: isLight(light) ? light : DEFAULT_LIGHT, liquid: LIQUID_OF[accent as Accent] ?? "emerald" };
}
