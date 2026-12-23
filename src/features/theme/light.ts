/** The light on the page. It is never stored: `light` is day, `dark` is night, and `system` follows the visitor's own clock. */
export const LIGHT_NAMES = ["day", "dusk", "night"] as const;
export type Light = (typeof LIGHT_NAMES)[number];
export const DEFAULT_LIGHT: Light = "day";
export const isLight = (value: unknown): value is Light => LIGHT_NAMES.includes(value as Light);

/** Minutes after local midnight. Day from 06:00, dusk from 16:45, night from 18:45. */
export const DAY_START = 6 * 60, DUSK_START = 16 * 60 + 45, NIGHT_START = 18 * 60 + 45;

export function lightAt(minutes: number): Light {
  return minutes >= DAY_START && minutes < DUSK_START ? "day" : minutes >= DUSK_START && minutes < NIGHT_START ? "dusk" : "night";
}
export function lightFor(theme: string | undefined, now: Date): Light {
  return theme === "light" ? "day" : theme === "dark" ? "night" : lightAt(now.getHours() * 60 + now.getMinutes());
}

/**
 * The same rule for the browser before the first paint: the server cannot know the visitor's clock.
 * It reads the theme the server wrote on <html>, sets one attribute and touches nothing else.
 */
export const LIGHT_SCRIPT = `(function(){var e=document.documentElement,t=e.dataset.theme,d=new Date(),m=d.getHours()*60+d.getMinutes();e.dataset.light=t==="light"?"day":t==="dark"?"night":m>=${DAY_START}&&m<${DUSK_START}?"day":m>=${DUSK_START}&&m<${NIGHT_START}?"dusk":"night"})()`;
