/** Smallest size at which the mark stays legible. */
export const LOGO_MIN_SIZE = 20;

/**
 * The Focusly logo: an "F" whose middle bar is a round focus point. The letter is the ink of the
 * current light and the point is the liquid colour, so the mark follows both. The drawing is the
 * same as src/components/brand/logo.svg (the static file); tests/brand-logo.test.ts keeps them
 * identical. The point drops into place once (.lq-mark-point in src/styles/liquid.css).
 *
 * `wordmark` adds "Focusly" in Alexandria 500, always left to right.
 * The mark is decorative unless it stands alone: then it needs `title`.
 */
export function Logo({ size = 32, wordmark = false, title }: { size?: number; wordmark?: boolean; title?: string | undefined }) {
  const px = Math.max(LOGO_MIN_SIZE, size);
  const labelled = !wordmark && !!title;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: px * 0.3, color: "var(--fx-ink)" }} dir="ltr">
      <svg
        viewBox="0 0 100 100"
        xmlns="http://www.w3.org/2000/svg"
        width={px}
        height={px}
        style={{ flex: "none", overflow: "visible" }}
        role={labelled ? "img" : undefined}
        aria-label={labelled ? title : undefined}
        aria-hidden={labelled ? undefined : true}
        focusable="false"
      >
        <path d="M27 90V38A25 25 0 0 1 52 13H80" fill="none" stroke="currentColor" strokeWidth="15" strokeLinecap="round" />
        <circle className="lq-mark-point" cx="57.5" cy="52" r="12.8" fill="var(--fx-drop)" />
      </svg>
      {wordmark && (
        <span data-wordmark="" style={{ fontFamily: "var(--fx-font-display)", fontWeight: 500, fontSize: px * 0.56, letterSpacing: "-0.03em", lineHeight: 1 }}>
          Focusly
        </span>
      )}
    </span>
  );
}
