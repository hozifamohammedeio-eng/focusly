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
