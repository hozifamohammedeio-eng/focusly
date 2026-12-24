/** Where an element sits inside the city box (its offset* values). */
export type Box = { offsetLeft: number; offsetTop: number; offsetWidth: number; offsetHeight: number };

/** The label's top: unchanged, unless it would sit on the time-of-day pill, then just under it. */
export function clearOfPill(left: number, top: number, width: number, height: number, pill: Box | null) {
  if (!pill) return top;
  const bottom = pill.offsetTop + pill.offsetHeight + 8;
  const across = left < pill.offsetLeft + pill.offsetWidth && left + width > pill.offsetLeft;
  return across && top < bottom && top + height > pill.offsetTop ? bottom : top;
}
