/** Smallest size at which the mark stays legible. */
export const LOGO_MIN_SIZE = 24;

/** Brand amber. The mark is a fixed brand asset: it does not follow the saved accent. */
export const LOGO_COLOR = "#F5A83C";

/**
 * The Focusly logo: an amber ring with a gap (a focus dial) and a centre dot.
 * The markup below is the same drawing as src/components/brand/logo.svg (the static
 * source file); tests/brand-logo.test.ts keeps the two identical.
 *
 * `wordmark` adds "Focusly" in Readex Pro 700, in the text colour of the active theme.
 * The mark is decorative unless it stands alone: then it needs `title`.
 */
export function Logo({ size = 32, wordmark = false, title }: { size?: number; wordmark?: boolean; title?: string | undefined }) {
  const px = Math.max(LOGO_MIN_SIZE, size);
  const labelled = !wordmark && !!title;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }} dir="ltr">
      <svg
        viewBox="0 0 48 48"
        xmlns="http://www.w3.org/2000/svg"
        width={px}
        height={px}
        role={labelled ? "img" : undefined}
        aria-label={labelled ? title : undefined}
        aria-hidden={labelled ? undefined : true}
        focusable="false"
      >
        <circle cx="24" cy="24" r="17" fill="none" stroke={LOGO_COLOR} strokeWidth="6.5" strokeLinecap="round" strokeDasharray="84 23" transform="rotate(-50 24 24)" />
        <circle cx="24" cy="24" r="5" fill={LOGO_COLOR} />
      </svg>
      {wordmark && (
        <span
          style={{
            fontFamily: "var(--font-fx-body), 'Readex Pro', system-ui, sans-serif",
            fontWeight: 700,
            fontSize: px * 0.7,
            lineHeight: 1,
            color: "var(--fx-ink)",
          }}
        >
          Focusly
        </span>
      )}
    </span>
  );
}
