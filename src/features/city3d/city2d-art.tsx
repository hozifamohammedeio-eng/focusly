import { BUILDINGS, type BuildingId } from "./model";
import styles from "./city2d.module.css";

/** One silhouette per landmark, 100 wide with the ground at y = 100 (the main tower: 220). Drawn for Focusly; no images are loaded. */
type Art = { d: string; top: number; colour: string; lines?: string; gardens: [number, number][]; tip: [number, number]; ground?: number };
const box = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`;
const ART: Record<BuildingId, Art> = {
  hero: { ground: 220, top: 6, colour: "#d9b98a", d: "M20 220C27 170 31 110 36 64C38 40 39 24 40 6L49 34V220zM80 220C73 170 69 110 64 64C62 40 61 24 60 6L51 34V220z", lines: "M27 168h46M32 116h36M36 70h28", gardens: [[31, 166], [69, 166], [38, 114], [62, 114]], tip: [50, 8] },
  lib: { top: 28, colour: "#cfae84", d: box(26, 76, 50, 24) + box(20, 52, 50, 23) + box(30, 28, 50, 23), lines: "M20 75.5h56M20 51.5h60", gardens: [[72, 74], [24, 50], [74, 26]], tip: [55, 28] },
  arch: { top: 12, colour: "#c3a47e", d: "M20 100L33 26Q36 12 50 12Q64 12 67 26L80 100H63L56 44Q50 34 44 44L37 100z", lines: "M30 48h11M59 48h11M27 70h13M60 70h13", gardens: [[31, 98], [69, 98], [50, 34]], tip: [50, 12] },
  wave: { top: 8, colour: "#d8cfc4", d: "M30 100Q22 88 30 76T30 53T30 30Q26 18 34 8H68Q76 18 70 30T70 53T70 76Q78 88 70 100z", lines: "M27 88q23 7 46 0M29 65q21 7 42 0M29 42q21 7 42 0M29 20q21 7 44 0", gardens: [[31, 76], [69, 53], [31, 30]], tip: [51, 8] },
  needle: { top: 4, colour: "#ded3bd", d: "M30 100Q43 78 43 50L22 40Q18 34 24 29H32Q34 15 49 13V4H51V13Q66 15 68 29H76Q82 34 78 40L57 50Q57 78 70 100z", lines: "M22 40H78M32 29H68M43 50H57M41 72H59", gardens: [[28, 28], [72, 28], [33, 99], [67, 99]], tip: [50, 7] },
  deco: { top: 6, colour: "#c79d68", d: "M22 100V62H31V38H39V20H46L50 6L54 20H61V38H69V62H78V100z", lines: "M36 100V62M50 100V20M64 100V62", gardens: [[26, 61], [74, 61], [35, 37], [65, 37]], tip: [50, 6] },
  hex: { top: 10, colour: "#94a5cc", d: "M28 100L22 60L34 22L52 10L70 22L78 60L72 100z", lines: "M34 22L42 58L34 100M52 10L50 56L52 100M70 22L62 58L70 100M22 60L42 58L50 56L62 58L78 60", gardens: [[33, 98], [67, 98], [42, 58]], tip: [52, 10] },
  park: { top: 50, colour: "#93c7bd", d: "M10 100Q12 52 50 50Q88 52 90 100z", lines: "M30 100Q32 60 50 50Q68 60 70 100M50 50V100M14 80h72M24 64h52", gardens: [[16, 97], [84, 97], [38, 96], [62, 96]], tip: [50, 50] },
  sail: { top: 4, colour: "#8dbfd2", d: "M30 100Q28 34 70 4Q84 52 74 100z", lines: "M70 4Q54 50 56 100M33 70h45M43 40h36", gardens: [[36, 98], [68, 98], [60, 40]], tip: [70, 4] },
  twin: { top: 10, colour: "#97a4be", d: box(20, 18, 24, 82) + box(56, 10, 24, 90) + box(44, 40, 12, 6) + box(44, 66, 12, 6), lines: "M32 18V100M68 10V100", gardens: [[50, 39], [50, 65], [26, 17]], tip: [68, 10] },
  gem: { top: 12, colour: "#7da5c6", d: "M34 100Q16 58 38 22Q50 6 62 22Q84 58 66 100z", lines: "M38 22L70 78M62 22L30 78M29 42L62 100M71 42L38 100M25 62L44 100M75 62L56 100", gardens: [[38, 98], [62, 98], [50, 60]], tip: [50, 14] },
  arena: { top: 60, colour: "#d6cfc0", d: "M6 100V80Q8 62 50 60Q92 62 94 80V100z", lines: "M6 80Q50 94 94 80M20 100V84M36 100V88M50 100V89M64 100V88M80 100V84", gardens: [[12, 98], [88, 98], [50, 98]], tip: [50, 60] },
};

/** Built floors are lit from the ground up; the rest is a drawn plan, as in the 3D city. */
export function BuildingArt({ k, floors, upgrades }: { k: number; floors: number; upgrades: number }) {
  const b = BUILDINGS[k]!, a = ART[b.id], ground = a.ground ?? 100, id = "city2d-" + b.id;
  const cut = ground - (ground - a.top) * Math.min(1, floors / b.need), step = (ground - a.top) / b.need;
  // The lines between floors, only where they can be told apart (the main tower shows every fifth).
  const every = step < 5 ? 5 : 1, levels = Array.from({ length: Math.ceil(b.need / every) - 1 }, (_, i) => ground - (i + 1) * every * step);
  return (
    <svg className={styles.art} viewBox={`0 -14 100 ${ground + 14}`} preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={id + "-shape"}><path d={a.d} /></clipPath>
        <clipPath id={id + "-built"}><rect x="0" y={cut} width="100" height={ground - cut} /></clipPath>
        <pattern id={id + "-win"} width="7" height="7" patternUnits="userSpaceOnUse"><rect x="1.5" y="1.5" width="3.6" height="3.6" rx=".6" className={styles.window} /></pattern>
      </defs>
      <ellipse cx="50" cy={ground} rx="46" ry="4" className={styles.plot} />
      <path d={a.d} className={styles.plan} />
      <g clipPath={`url(#${id}-shape)`}>
        {levels.map(y => <path key={y} d={`M0 ${y}H100`} className={styles.level} />)}
        <g clipPath={`url(#${id}-built)`}>
          <rect y="-14" width="100" height={ground + 14} fill={a.colour} />
          <rect x="50" y="-14" width="50" height={ground + 14} className={styles.shade} />
          <rect y="-14" width="100" height={ground + 14} fill={`url(#${id}-win)`} />
          {a.lines && <path d={a.lines} className={styles.detail} />}
        </g>
        {floors > 0 && floors < b.need && <path d={`M0 ${cut}H100`} className={styles.edge} />}
      </g>
      {upgrades > 0 && <path d={a.d} className={styles.lights} />}
      {upgrades > 1 && a.gardens.map(([x, y]) => <g key={`${x}.${y}`} className={styles.garden}><circle cx={x - 3.5} cy={y - 1} r="3" /><circle cx={x + 3.5} cy={y - 1} r="3" /><circle cx={x} cy={y - 3} r="3.6" /></g>)}
      {upgrades > 2 && <g transform={`translate(${a.tip[0]} ${a.tip[1]})`} className={styles.crown}><path d="M-9 0L-11 -10L-5 -5L0 -13L5 -5L11 -10L9 0z" /></g>}
    </svg>
  );
}
