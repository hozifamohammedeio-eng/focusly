import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");

function block(selectorPattern: RegExp): Record<string, string> {
  const match = selectorPattern.exec(css);
  assert.ok(match, `block not found: ${selectorPattern}`);
  const body = match[1]!;
  const vars: Record<string, string> = {};
  for (const [, name, value] of body.matchAll(/(--fx-[a-z0-9-]+):\s*([^;]+);/g)) vars[name!] = value!.trim();
  return vars;
}

const light = block(/(?:^|\n):root\s*\{([\s\S]*?)\n\}/);
const dark = block(/\nhtml\[data-theme="dark"\]\s*\{([\s\S]*?)\n\}/);
const systemDark = block(/@media \(prefers-color-scheme: dark\)\s*\{\s*html\[data-theme="system"\]\s*\{([\s\S]*?)\n  \}/);

const hex = (value: string) => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16));
const over = (fg: number[], alpha: number, bg: number[]) => fg.map((c, i) => c * alpha + bg[i]! * (1 - alpha));
const linear = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (rgb: number[]) => 0.2126 * linear(rgb[0]!) + 0.7152 * linear(rgb[1]!) + 0.0722 * linear(rgb[2]!);
const contrast = (a: number[], b: number[]) => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

// Ambient blobs that can sit behind glass (colour, alpha); see components/shell/app-shell.module.css.
const blobs: Array<[number[], number]> = [[[0, 0, 0], 0], [[45, 212, 191], 0.42], [[183, 166, 255], 0.5], [[255, 200, 61], 0.34], [[143, 211, 255], 0.5]];

function worstContrast(theme: Record<string, string>, textVar: string, glass: [number, number], blobOpacity: number) {
  let worst = Infinity;
  for (const stop of ["--fx-bg-a", "--fx-bg-b", "--fx-bg-c"]) {
    for (const [colour, alpha] of blobs) {
      const base = alpha ? over(colour, alpha * blobOpacity, hex(theme[stop]!)) : hex(theme[stop]!);
      for (const opacity of glass) worst = Math.min(worst, contrast(hex(theme[textVar]!), over([255, 255, 255], opacity, base)));
    }
  }
  return worst;
}

test("dark theme tokens are identical for data-theme=dark and system+prefers-dark", () => {
  assert.deepEqual(systemDark, dark);
});

test("spec palette and glass recipe are present", () => {
  assert.equal(light["--fx-bg-a"], "#f1eef8");
  assert.equal(light["--fx-ink"], "#1e1c3f");
  assert.equal(dark["--fx-bg-a"], "#12142a");
  assert.equal(dark["--fx-ink"], "#efedf8");
  assert.equal(light["--fx-blur"], "26px");
  assert.equal(light["--fx-saturate"], "1.7");
  assert.equal(light["--fx-mint-a"], "#86e8d9");
  assert.equal(light["--fx-mint-b"], "#3dc4b2");
  assert.equal(light["--fx-sun-b"], "#f5b93a");
});

test("body text on glass meets WCAG AA (4.5:1) in the worst glass/blob composite, light and dark", () => {
  for (const name of ["--fx-ink", "--fx-muted", "--fx-link"]) {
    const l = worstContrast({ ...light }, name, [0.34, 0.64], 0.7);
    const d = worstContrast({ ...light, ...dark }, name, [0.05, 0.15], 0.3);
    assert.ok(l >= 4.5, `light ${name} ${l.toFixed(2)}:1`);
    assert.ok(d >= 4.5, `dark ${name} ${d.toFixed(2)}:1`);
  }
});

test("dark ink on bright brand fills (buttons, chips) meets 4.5:1", () => {
  const ink = hex(light["--fx-on-bright"]!);
  for (const fill of ["--fx-mint-a", "--fx-mint-b", "--fx-sun-a", "--fx-sun-b", "--fx-coral", "--fx-lavender", "--fx-sky"]) {
    const ratio = contrast(ink, hex(light[fill]!));
    assert.ok(ratio >= 4.5, `${fill} ${ratio.toFixed(2)}:1`);
  }
});

test("reduced motion and light quality have token-level switches", () => {
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /html\[data-motion="reduce"\]/);
  assert.match(css, /html\[data-quality="light"\]/);
});

// Contrast pass (frozen City release). Estimates, same style as the helpers above.
const alphaOf = (value: string) => Number(/rgb\(255 255 255 \/ ([\d.]+)\)/.exec(value)![1]);

test("dark sheen is 0.10 (was 0.22), light sheen is unchanged, in both dark blocks", () => {
  assert.equal(alphaOf(dark["--fx-sheen"]!), 0.1);
  assert.equal(alphaOf(systemDark["--fx-sheen"]!), 0.1);
  assert.equal(alphaOf(light["--fx-sheen"]!), 0.55);
});

test("dark body text on glass with the sheen stacked on the fill meets 4.5:1 when no ambient blob is behind it", () => {
  const fill = alphaOf(dark["--fx-glass-fill"]!), sheen = alphaOf(dark["--fx-sheen"]!);
  const stacked = 1 - (1 - fill) * (1 - sheen);
  for (const name of ["--fx-ink", "--fx-muted", "--fx-link"]) {
    let worst = Infinity;
    for (const stop of ["--fx-bg-a", "--fx-bg-b", "--fx-bg-c"]) worst = Math.min(worst, contrast(hex({ ...light, ...dark }[name]!), over([255, 255, 255], stacked, hex(dark[stop]!))));
    assert.ok(worst >= 4.5, `dark ${name} ${worst.toFixed(2)}:1 at stacked alpha ${stacked.toFixed(3)}`);
  }
  // The previous sheen (0.22) would have failed for the muted text; this guards against restoring it.
  const old = 1 - (1 - fill) * (1 - 0.22);
  let before = Infinity;
  for (const stop of ["--fx-bg-a", "--fx-bg-b", "--fx-bg-c"]) before = Math.min(before, contrast(hex(dark["--fx-muted"]!), over([255, 255, 255], old, hex(dark[stop]!))));
  assert.ok(before < 4.5, `sanity: the old sheen gave ${before.toFixed(2)}:1`);
});

test("--fx-control-edge exists in light, dark and system dark, and reaches 3:1 against the glass it borders", () => {
  assert.equal(light["--fx-control-edge"], "rgb(23 20 58 / 0.55)");
  assert.equal(dark["--fx-control-edge"], "rgb(255 255 255 / 0.55)");
  assert.equal(systemDark["--fx-control-edge"], "rgb(255 255 255 / 0.55)");
  const lightEdge = [23, 20, 58], darkEdge = [255, 255, 255];
  let worstLight = Infinity, worstDark = Infinity;
  for (const stop of ["--fx-bg-a", "--fx-bg-b", "--fx-bg-c"]) {
    for (const glass of [0.34, 0.64]) { const back = over([255, 255, 255], glass, hex(light[stop]!)); worstLight = Math.min(worstLight, contrast(over(lightEdge, 0.55, back), back)); }
    for (const glass of [0.05, 0.235]) { const back = over([255, 255, 255], glass, hex(dark[stop]!)); worstDark = Math.min(worstDark, contrast(over(darkEdge, 0.55, back), back)); }
  }
  assert.ok(worstLight >= 3, `light control edge ${worstLight.toFixed(2)}:1`);
  assert.ok(worstDark >= 3, `dark control edge ${worstDark.toFixed(2)}:1`);
});
