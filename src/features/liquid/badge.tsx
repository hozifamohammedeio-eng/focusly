import type { CSSProperties } from "react";

import type { Tint } from "./palette";

/** A small still drop: filled to `percent`, or the crystal at 100. Decorative; the text beside it carries the meaning. */
export function LiquidBadge({ percent, tint, size = 64 }: { percent: number; tint?: Tint; size?: number }) {
  const value = Math.round(Math.min(100, Math.max(0, percent)));
  return <span className="liquid-badge" data-liquid-badge={value} data-tint={tint} aria-hidden="true"
    style={{ "--lv": value, inlineSize: size, blockSize: size } as CSSProperties} />;
}
