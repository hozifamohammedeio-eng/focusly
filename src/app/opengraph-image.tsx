import { ImageResponse } from "next/og";

export const alt = "Focusly — Study, progress, and build your city";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/*
 * Social card in the Tactile identity. ImageResponse cannot read CSS variables, so the
 * values below repeat the dark Tactile tokens (--fx-bg, --fx-ink, --fx-muted) and the
 * brand amber of the logo; keep them in sync with src/styles/tokens.css.
 */
const BG = "#171a20";
const INK = "#f3eee6";
const MUTED = "#bdb8ae";
const AMBER = "#F5A83C";

export default function Image() {
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: BG, color: INK, padding: 72, alignItems: "center", justifyContent: "space-between" }}>
      <div style={{ display: "flex", flexDirection: "column", width: 700 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 56 }}>
          <svg width="84" height="84" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
            <circle cx="24" cy="24" r="17" fill="none" stroke={AMBER} strokeWidth="6.5" strokeLinecap="round" strokeDasharray="84 23" transform="rotate(-50 24 24)" />
            <circle cx="24" cy="24" r="5" fill={AMBER} />
          </svg>
          <div style={{ fontSize: 56, fontWeight: 700 }}>Focusly</div>
        </div>
        <div style={{ fontSize: 72, lineHeight: 1.1, fontWeight: 700 }}>Your study life.</div>
        <div style={{ fontSize: 72, lineHeight: 1.1, fontWeight: 700, color: AMBER }}>Beautifully organized.</div>
        <div style={{ fontSize: 28, marginTop: 44, color: MUTED }}>Study → Progress → Build your city</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 330, height: 330, borderRadius: 165, background: "#1a1d24", border: "2px solid #2c313c" }}>
        <svg width="220" height="220" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <circle cx="24" cy="24" r="17" fill="none" stroke={AMBER} strokeWidth="6.5" strokeLinecap="round" strokeDasharray="84 23" transform="rotate(-50 24 24)" />
          <circle cx="24" cy="24" r="5" fill={AMBER} />
        </svg>
      </div>
    </div>, size,
  );
}
