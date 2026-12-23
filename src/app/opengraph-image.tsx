import { ImageResponse } from "next/og";

export const alt = "Focusly — Study, progress, and build your city";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/*
 * Social card in the Liquid identity. ImageResponse cannot read CSS variables, so the values
 * below repeat the night tokens (--fx-bg, --fx-ink, --fx-muted, --fx-at-dark) and the liquid;
 * keep them in sync with src/styles/tokens.css. The mark is src/components/brand/logo.svg.
 */
const BG = "#060809";
const INK = "#f1f6f5";
const MUTED = "#9caeaa";
const ACCENT = "#84e6cb";
const POINT = "#2cc7a0";

function Mark({ size: px }: { size: number }) {
  return <svg width={px} height={px} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <path d="M27 90V38A25 25 0 0 1 52 13H80" fill="none" stroke={INK} strokeWidth="15" strokeLinecap="round" />
    <circle cx="57.5" cy="52" r="12.8" fill={POINT} />
  </svg>;
}

export default function Image() {
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: BG, color: INK, padding: 72, alignItems: "center", justifyContent: "space-between" }}>
      <div style={{ display: "flex", flexDirection: "column", width: 700 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 56 }}>
          <Mark size={84} />
          <div style={{ fontSize: 56, fontWeight: 700 }}>Focusly</div>
        </div>
        <div style={{ fontSize: 72, lineHeight: 1.1, fontWeight: 700 }}>Your study life.</div>
        <div style={{ fontSize: 72, lineHeight: 1.1, fontWeight: 700, color: ACCENT }}>Beautifully organized.</div>
        <div style={{ fontSize: 28, marginTop: 44, color: MUTED }}>Study → Progress → Build your city</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 330, height: 330, borderRadius: 165, background: "linear-gradient(180deg, #16201f 42%, #1aa584 42.5%, #0b5f52)", border: "2px solid #3d4b48" }}>
        <Mark size={190} />
      </div>
    </div>, size,
  );
}
