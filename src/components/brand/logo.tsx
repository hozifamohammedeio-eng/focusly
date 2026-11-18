import { useId } from "react";

/** Smallest size at which the mark stays legible (spec: minimum 24px). */
export const LOGO_MIN_SIZE = 24;

/**
 * The Focusly mark: an open focus ring (accent gradient: amber by default, follows the saved accent; mint to sky outside the app, round caps,
 * dash 84/23 on a circumference of ~107) with a gold dot at its centre.
 * Decorative by default; pass `title` when the mark stands alone.
 */
export function FocuslyMark({ size = 32, title }: { size?: number; title?: string | undefined }) {
  const gradient = useId();
  const px = Math.max(LOGO_MIN_SIZE, size);
  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 48 48"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <defs>
        <linearGradient id={gradient} x1="6" y1="8" x2="42" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0" style={{ stopColor: "var(--fx-accent-a, #86E8D9)" }} />
          <stop offset="1" style={{ stopColor: "var(--fx-accent-b, #8FD3FF)" }} />
        </linearGradient>
      </defs>
      <circle
        cx="24"
        cy="24"
        r="17"
        fill="none"
        stroke={`url(#${gradient})`}
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeDasharray="84 23"
        transform="rotate(-50 24 24)"
      />
      <circle cx="24" cy="24" r="5" fill="#F5B93A" />
    </svg>
  );
}

/** Mark plus the lowercase "focusly" wordmark in the display font. */
export function FocuslyLogo({ size = 32, wordmark = true }: { size?: number; wordmark?: boolean }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }} dir="ltr">
      <FocuslyMark size={size} title={wordmark ? undefined : "Focusly"} />
      {wordmark && (
        <span
          style={{
            fontFamily: "var(--fx-font-display)",
            fontWeight: 700,
            fontSize: Math.max(LOGO_MIN_SIZE, size) * 0.72,
            letterSpacing: "-0.02em",
            lineHeight: 1,
            color: "var(--fx-ink)",
          }}
        >
          focusly
        </span>
      )}
    </span>
  );
}
