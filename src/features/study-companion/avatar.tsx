import { useId } from "react";
import type { CompanionState } from "./state";
import styles from "./avatar.module.css";

export type { CompanionState } from "./state";

const INK = "#2A1804";
const AMBER = "#FFC25F";
const CREAM = "#FFEBC2";
const RING_DARK = "#B3640A";
const RING_BACK = "M14 120 A86 26 0 0 1 186 120";
const RING_FRONT = "M14 120 A86 26 0 0 0 186 120";
const stroke = { stroke: INK, strokeWidth: 4.5, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;

/** 4-point star with concave sides, centred on (cx, cy). */
function star(cx: number, cy: number, r: number): string {
  return `M${cx} ${cy - r} Q${cx} ${cy} ${cx + r} ${cy} Q${cx} ${cy} ${cx} ${cy + r} Q${cx} ${cy} ${cx - r} ${cy} Q${cx} ${cy} ${cx} ${cy - r} Z`;
}

function Eyes({ state }: { state: CompanionState }) {
  if (state === "celebrate") return <><path d="M72 97 Q80 83 88 97" {...stroke} /><path d="M112 97 Q120 83 128 97" {...stroke} /></>;
  if (state === "sleepy") return <><path d="M72 94 Q80 102 88 94" {...stroke} /><path d="M112 94 Q120 102 128 94" {...stroke} /></>;
  if (state === "focus") return <>
    <ellipse cx="80" cy="96" rx="8" ry="6.5" fill={INK} /><ellipse cx="120" cy="96" rx="8" ry="6.5" fill={INK} />
    <circle cx="83" cy="94" r="2.3" fill="#fff" /><circle cx="123" cy="94" r="2.3" fill="#fff" />
    <path d="M69 82 L91 85" {...stroke} /><path d="M109 85 L131 82" {...stroke} />
  </>;
  if (state === "thinking") return <>
    <ellipse cx="83" cy="90" rx="7.5" ry="10" fill={INK} /><ellipse cx="123" cy="90" rx="7.5" ry="10" fill={INK} />
    <circle cx="86" cy="86" r="2.8" fill="#fff" /><circle cx="126" cy="86" r="2.8" fill="#fff" />
  </>;
  return <>
    <ellipse cx="80" cy="94" rx="7.5" ry="10" fill={INK} /><ellipse cx="120" cy="94" rx="7.5" ry="10" fill={INK} />
    <circle cx="83" cy="90" r="2.8" fill="#fff" /><circle cx="123" cy="90" r="2.8" fill="#fff" />
  </>;
}

function Mouth({ state }: { state: CompanionState }) {
  if (state === "celebrate") return <><path d="M88 106 Q100 134 112 106 Z" fill={INK} /><ellipse cx="100" cy="120" rx="6" ry="3.5" fill="#FF8F7A" /></>;
  if (state === "sleepy") return <path d="M95 112 Q100 116 105 112" {...stroke} />;
  if (state === "focus") return <path d="M93 113 L107 113" {...stroke} />;
  if (state === "thinking") return <path d="M94 113 Q101 109 108 113" {...stroke} />;
  return <path d="M91 110 Q100 121 109 110" {...stroke} />;
}

function Extras({ state }: { state: CompanionState }) {
  if (state === "focus") return <g stroke={AMBER} strokeWidth="4" strokeLinecap="round" fill="none">
    <path d="M18 52 L30 58" /><path d="M14 72 L28 74" /><path d="M182 52 L170 58" /><path d="M186 72 L172 74" />
  </g>;
  if (state === "celebrate") return <>
    <path d={star(26, 42, 13)} fill={AMBER} /><path d={star(176, 52, 10)} fill={CREAM} />
    <path d={star(158, 16, 8)} fill={AMBER} /><path d={star(40, 18, 7)} fill={CREAM} />
  </>;
  if (state === "sleepy") return <g fill="#F5A83C" fontWeight="800" fontFamily="var(--fx-font-display, system-ui, sans-serif)">
    <text x="150" y="46" fontSize="26">z</text><text x="168" y="26" fontSize="18">z</text>
  </g>;
  if (state === "thinking") return <g fill={AMBER}>
    <circle cx="150" cy="40" r="4" /><circle cx="164" cy="27" r="5.5" /><circle cx="181" cy="12" r="7.5" />
  </g>;
  return null;
}

/**
 * The Focusly companion: a glossy amber sphere built from the logo, with a face, cheeks, feet and a ring that orbits it
 * (back arc behind the body, front arc in front). One SVG, no images.
 *
 * - `state` picks the face (see ./state.ts for how the app chooses it).
 * - Decorative by default (aria-hidden). Pass `label` (use companionCopy[locale].avatarLabel[state]) when it stands alone.
 * - Instances of 96px and larger get a slow idle bob, disabled under prefers-reduced-motion and the in-app reduce setting.
 */
export function CompanionAvatar({ state = "happy", size = 56, label }: { state?: CompanionState; size?: number; label?: string | undefined }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const shadow = `shadow${uid}`, body = `body${uid}`, shade = `shade${uid}`;
  const ringOpacity = state === "sleepy" ? 0.6 : 1;
  const labelled = typeof label === "string" && label.length > 0;
  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={size >= 96 ? styles.bob : undefined}
      data-state={state}
      focusable="false"
      {...(labelled ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <defs>
        <radialGradient id={shadow}><stop offset="0" stopColor="#000" stopOpacity="0.32" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
        <radialGradient id={body} cx="0.35" cy="0.28" r="0.8">
          <stop offset="0" stopColor="#FFE6A6" /><stop offset="0.45" stopColor="#F9B94C" /><stop offset="1" stopColor="#D9811A" />
        </radialGradient>
        <linearGradient id={shade} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.55" stopColor="#7A3A00" stopOpacity="0" /><stop offset="1" stopColor="#7A3A00" stopOpacity="0.38" />
        </linearGradient>
      </defs>
      <ellipse cx="100" cy="178" rx="62" ry="10" fill={`url(#${shadow})`} />
      <g transform="rotate(-12 100 120)" opacity={ringOpacity}>
        <path d={RING_BACK} fill="none" stroke={RING_DARK} strokeWidth="11" strokeLinecap="round" />
        <path d={RING_BACK} fill="none" stroke={CREAM} strokeWidth="6.5" strokeLinecap="round" />
      </g>
      <ellipse cx="78" cy="164" rx="15" ry="8" fill="#C2710F" />
      <ellipse cx="122" cy="164" rx="15" ry="8" fill="#C2710F" />
      <circle cx="100" cy="100" r="60" fill={`url(#${body})`} />
      <circle cx="100" cy="100" r="60" fill={`url(#${shade})`} />
      <ellipse cx="78" cy="62" rx="17" ry="10" fill="#fff" opacity="0.5" transform="rotate(-28 78 62)" />
      <ellipse cx="64" cy="108" rx="9" ry="5.5" fill="#FF6B4A" opacity="0.35" />
      <ellipse cx="136" cy="108" rx="9" ry="5.5" fill="#FF6B4A" opacity="0.35" />
      <Eyes state={state} />
      <Mouth state={state} />
      <g transform="rotate(-12 100 120)" opacity={ringOpacity}>
        <path d={RING_FRONT} fill="none" stroke={RING_DARK} strokeWidth="11" strokeLinecap="round" />
        <path d={RING_FRONT} fill="none" stroke={CREAM} strokeWidth="6.5" strokeLinecap="round" />
      </g>
      <Extras state={state} />
    </svg>
  );
}
