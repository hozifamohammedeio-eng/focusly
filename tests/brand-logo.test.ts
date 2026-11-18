import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import sharp from "sharp";
import manifest from "../src/app/manifest";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const publicPath = (name: string) => join(process.cwd(), "public", name);

test("the static logo file and the Logo component draw the same amber ring with a gap and a centre dot", () => {
  const svg = read("../src/components/brand/logo.svg");
  const component = read("../src/components/brand/logo.tsx");
  assert.match(svg, /<circle cx="24" cy="24" r="17" fill="none" stroke="#F5A83C" stroke-width="6.5" stroke-linecap="round" stroke-dasharray="84 23" transform="rotate\(-50 24 24\)"\/>/);
  assert.match(svg, /<circle cx="24" cy="24" r="5" fill="#F5A83C"\/>/);
  assert.match(component, /LOGO_COLOR = "#F5A83C"/);
  assert.match(component, /cx="24" cy="24" r="17" fill="none" stroke=\{LOGO_COLOR\} strokeWidth="6\.5" strokeLinecap="round" strokeDasharray="84 23" transform="rotate\(-50 24 24\)"/);
  assert.match(component, /<circle cx="24" cy="24" r="5" fill=\{LOGO_COLOR\} \/>/);
  assert.match(component, /fontWeight: 700/);
  assert.match(component, /Readex Pro/);
  assert.match(component, /color: "var\(--fx-ink\)"/, "the wordmark uses the theme text colour, not a gradient");
});

test("the old logo is gone: no mint/sky gradient mark, no 'f.' badge, no text wordmark with a dot, no old exports or files", () => {
  const offenders: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) { walk(path); continue; }
      if (!/\.(tsx?|css)$/.test(name)) continue;
      const text = readFileSync(path, "utf8");
      if (/FocuslyLogo|FocuslyMark|auth-mark|focusly<span|86E8D9|8FD3FF/.test(text)) offenders.push(path);
    }
  };
  walk(join(process.cwd(), "src"));
  assert.deepEqual(offenders, []);
  for (const gone of ["focusly-icon.svg", "focusly-maskable.svg"]) assert.ok(!existsSync(publicPath(gone)), gone);
});

test("the app icons are the new mark on #171a20 and the maskable icon keeps the mark inside the 60% safe zone", async () => {
  for (const [file, size] of [["icon-192.png", 192], ["icon-512.png", 512], ["icon-maskable-192.png", 192], ["icon-maskable-512.png", 512], ["apple-touch-icon.png", 180]] as const) {
    const meta = await sharp(publicPath(file)).metadata();
    assert.equal(meta.width, size, file); assert.equal(meta.height, size, file);
  }
  const { data, info } = await sharp(publicPath("icon-maskable-512.png")).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = (x: number, y: number) => [data[(y * info.width + x) * 3]!, data[(y * info.width + x) * 3 + 1]!, data[(y * info.width + x) * 3 + 2]!];
  assert.deepEqual(px(2, 2), [0x17, 0x1a, 0x20], "solid #171a20 background, full bleed");
  let minX = info.width, maxX = 0, minY = info.height, maxY = 0;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) { const [r, g] = px(x, y); if (r! > 200 && g! > 130) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); } }
  const margin = info.width * 0.2;
  assert.ok(minX >= margin && maxX <= info.width - margin && minY >= margin && maxY <= info.height - margin, `mark box ${minX},${minY}-${maxX},${maxY} must sit inside the central 60%`);
});

test("favicon.ico holds 16, 32 and 48 pixel images", () => {
  const ico = readFileSync(join(process.cwd(), "src/app/favicon.ico"));
  assert.equal(ico.readUInt16LE(2), 1);
  const count = ico.readUInt16LE(4);
  assert.deepEqual(Array.from({ length: count }, (_, i) => ico[6 + i * 16]), [16, 32, 48]);
});

test("manifest, meta colours and the social card use the Tactile dark background", () => {
  const app = manifest();
  assert.equal(app.theme_color, "#171a20");
  assert.equal(app.background_color, "#171a20");
  const layout = read("../src/app/layout.tsx");
  assert.match(layout, /\(prefers-color-scheme: light\)",\s*color:\s*"#e6e1d8"/);
  assert.match(layout, /\(prefers-color-scheme: dark\)",\s*color:\s*"#171a20"/);
  const og = read("../src/app/opengraph-image.tsx");
  assert.ok(og.includes("#171a20") && og.includes("#F5A83C") && !/f5f4f0|7770a2|bbb9c6/i.test(og));
});
