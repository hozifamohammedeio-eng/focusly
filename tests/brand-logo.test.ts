import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import sharp from "sharp";
import manifest from "../src/app/manifest";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const publicPath = (name: string) => join(process.cwd(), "public", name);

test("the static logo file and the Logo component draw the same F with a round focus point", () => {
  const svg = read("../src/components/brand/logo.svg");
  const component = read("../src/components/brand/logo.tsx");
  assert.match(svg, /viewBox="0 0 100 100"/);
  assert.match(svg, /<path d="M27 90V38A25 25 0 0 1 52 13H80" fill="none" stroke="#[0-9a-f]{6}" stroke-width="15" stroke-linecap="round"\/>/i);
  assert.match(svg, /<circle cx="57\.5" cy="52" r="12\.8" fill="#1aa584"\/>/i);
  assert.match(component, /viewBox="0 0 100 100"/);
  assert.match(component, /<path d="M27 90V38A25 25 0 0 1 52 13H80" fill="none" stroke="currentColor" strokeWidth="15" strokeLinecap="round" \/>/);
  assert.match(component, /cx="57\.5" cy="52" r="12\.8" fill="var\(--fx-drop\)"/, "the point is the liquid colour");
  assert.match(component, /LOGO_MIN_SIZE = 20;/);
  assert.match(component, /fontWeight: 500/);
  assert.match(component, /letterSpacing: "-0\.03em"/);
  assert.match(component, /fontFamily: "var\(--fx-font-display\)"/);
  assert.match(read("../src/styles/tokens.css"), /--fx-font-display: var\(--font-fx-body\), "Alexandria"/);
  assert.match(component, /color: "var\(--fx-ink\)"/, "the letter and the wordmark use the theme text colour, not a gradient");
});

test("the old logo is gone: no mint/sky gradient mark, no 'f.' badge, no text wordmark with a dot, no amber ring, no old fonts, exports or files", () => {
  const offenders: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) { walk(path); continue; }
      if (!/\.(tsx?|css)$/.test(name)) continue;
      const text = readFileSync(path, "utf8");
      if (/FocuslyLogo|FocuslyMark|auth-mark|focusly<span|86E8D9|8FD3FF|Marhey|Readex/i.test(text)) offenders.push(path);
    }
  };
  walk(join(process.cwd(), "src"));
  assert.deepEqual(offenders, []);
  for (const gone of ["focusly-icon.svg", "focusly-maskable.svg"]) assert.ok(!existsSync(publicPath(gone)), gone);
});

test("the app icons are the white F on emerald and the maskable icon keeps the mark inside the 60% safe zone", async () => {
  for (const [file, size] of [["icon-192.png", 192], ["icon-512.png", 512], ["icon-maskable-192.png", 192], ["icon-maskable-512.png", 512], ["apple-touch-icon.png", 180]] as const) {
    const meta = await sharp(publicPath(file)).metadata();
    assert.equal(meta.width, size, file); assert.equal(meta.height, size, file);
  }
  const { data, info } = await sharp(publicPath("icon-maskable-512.png")).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = (x: number, y: number) => [data[(y * info.width + x) * 3]!, data[(y * info.width + x) * 3 + 1]!, data[(y * info.width + x) * 3 + 2]!];
  // The emerald gradient (#129077 at the top) bleeds to every corner: no transparent or white edge.
  assert.ok(px(2, 2).every((c, i) => Math.abs(c - [0x12, 0x90, 0x77][i]!) <= 3), "emerald at the top corner, full bleed");
  const alpha = await sharp(publicPath("icon-maskable-512.png")).ensureAlpha().extractChannel(3).raw().toBuffer();
  assert.ok(alpha.every((a) => a === 255), "the maskable icon is opaque everywhere");
  let minX = info.width, maxX = 0, minY = info.height, maxY = 0;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) { const [r, g] = px(x, y); if (r! > 200 && g! > 200) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); } }
  assert.ok(maxX - minX > info.width * 0.25 && maxY - minY > info.width * 0.35, "the white letter was found");
  const margin = info.width * 0.2;
  assert.ok(minX >= margin && maxX <= info.width - margin && minY >= margin && maxY <= info.height - margin, `mark box ${minX},${minY}-${maxX},${maxY} must sit inside the central 60%`);
});

test("favicon.ico holds 16, 32 and 48 pixel images", () => {
  const ico = readFileSync(join(process.cwd(), "src/app/favicon.ico"));
  assert.equal(ico.readUInt16LE(2), 1);
  const count = ico.readUInt16LE(4);
  assert.deepEqual(Array.from({ length: count }, (_, i) => ico[6 + i * 16]), [16, 32, 48]);
});

test("manifest, meta colours and the social card use the day and night page colours", () => {
  const app = manifest();
  assert.equal(app.theme_color, "#060809");
  assert.equal(app.background_color, "#060809");
  const layout = read("../src/app/layout.tsx");
  assert.match(layout, /\(prefers-color-scheme: light\)",\s*color:\s*"#ecf0ef"/);
  assert.match(layout, /\(prefers-color-scheme: dark\)",\s*color:\s*"#060809"/);
  const og = read("../src/app/opengraph-image.tsx");
  assert.ok(og.includes("#060809") && og.includes("M27 90V38A25 25 0 0 1 52 13H80") && !/f5f4f0|7770a2|bbb9c6|171a20|F5A83C/i.test(og));
});
