import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const css = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");

function block(selectorPattern: RegExp): Record<string, string> {
  const match = selectorPattern.exec(css);
  assert.ok(match, `block not found: ${selectorPattern}`);
  const vars: Record<string, string> = {};
  for (const [, name, value] of match[1]!.matchAll(/(--fx-[a-z0-9-]+):\s*([^;]+);/g)) vars[name!] = value!.trim();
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

// Every solid colour a text colour can sit on: the two stops of the raised gradient, the page, and the inset well.
const stops = (theme: Record<string, string>) => [
  ...[...theme["--fx-glass-fill"]!.matchAll(/#[0-9a-f]{6}/gi)].map((m) => m[0]),
  theme["--fx-bg"]!,
  theme["--fx-inset-bg"]!,
];

const accents: Record<string, { a: string; b: string; ink: string; light: string; dark: string }> = {};
for (const [, name, body] of css.matchAll(/:root\[data-accent="([a-z]+)"\]\s*\{([^}]*)\}/g)) {
  const get = (key: string) => new RegExp(`--fx-${key}:\\s*(#[0-9a-f]{6})`, "i").exec(body!)![1]!;
  accents[name!] = { a: get("accent-a"), b: get("accent-b"), ink: get("accent-ink"), light: get("at-light"), dark: get("at-dark") };
}

test("dark theme tokens are identical for data-theme=dark and system+prefers-dark", () => {
  assert.deepEqual(systemDark, dark);
});

test("approved Tactile palette and elevation tokens are present (light and dark)", () => {
  assert.equal(light["--fx-bg"], "#e6e1d8");
  assert.equal(light["--fx-glass-fill"], "linear-gradient(145deg, #f7f3eb, #ebe6dc)");
  assert.equal(light["--fx-inset-bg"], "#dcd6cb");
  assert.equal(light["--fx-shadow"], "10px 12px 24px rgb(120 105 80 / 0.3), -8px -8px 18px rgb(255 255 255 / 0.9)");
  assert.equal(light["--fx-shadow-in"], "inset 4px 4px 9px rgb(120 105 80 / 0.38), inset -4px -4px 8px rgb(255 255 255 / 0.85)");
  assert.equal(light["--fx-ink"], "#2a2620");
  assert.equal(light["--fx-muted"], "#625b4f");
  assert.equal(dark["--fx-bg"], "#171a20");
  assert.equal(dark["--fx-glass-fill"], "linear-gradient(145deg, #2c313c, #22262f)");
  assert.equal(dark["--fx-inset-bg"], "#1a1d24");
  assert.equal(dark["--fx-shadow"], "12px 14px 28px rgb(0 0 0 / 0.55), -8px -8px 20px rgb(255 255 255 / 0.035)");
  assert.equal(dark["--fx-shadow-in"], "inset 5px 5px 11px rgb(0 0 0 / 0.6), inset -4px -4px 9px rgb(255 255 255 / 0.045)");
  assert.equal(dark["--fx-ink"], "#f3eee6");
  assert.equal(dark["--fx-muted"], "#bdb8ae");
  assert.equal(light["--fx-edge"], "rgb(110 95 70 / 0.16)");
  assert.equal(dark["--fx-edge"], "rgb(255 255 255 / 0.08)");
});

test("radii: cards 30 (28 on phones), tiles 24, insets 20, pills fully round", () => {
  assert.equal(light["--fx-radius-xl"], "30px");
  assert.equal(light["--fx-radius-lg"], "24px");
  assert.equal(light["--fx-radius-md"], "20px");
  assert.equal(light["--fx-radius-pill"], "999px");
  assert.match(css, /@media \(max-width: 560px\)\s*\{\s*:root\s*\{\s*--fx-radius-xl: 28px;/);
});

test("amber is the default accent and the accent setting derives the gradient (violet is the stored default and renders as amber)", () => {
  assert.equal(light["--fx-accent-a"], "#ffc25f");
  assert.equal(light["--fx-accent-b"], "#ee9627");
  assert.equal(light["--fx-accent-ink"], "#2a1804");
  assert.deepEqual(Object.keys(accents).sort(), ["blue", "green", "orange", "violet"]);
  assert.deepEqual(accents.violet, { a: "#ffc25f", b: "#ee9627", ink: "#2a1804", light: "#8f4c00", dark: "#f5a83c" });
  assert.match(light["--fx-mint-fill"]!, /linear-gradient\(145deg, var\(--fx-accent-a\), var\(--fx-accent-b\)\)/);
});

test("text on every Tactile surface meets WCAG AA (4.5:1) in light and dark, for ink, muted and each accent text", () => {
  for (const [name, theme] of [["light", light], ["dark", { ...light, ...dark }]] as const) {
    for (const token of ["--fx-ink", "--fx-muted"]) {
      for (const stop of stops(theme)) {
        const ratio = contrast(hex(theme[token]!), hex(stop));
        assert.ok(ratio >= 4.5, `${name} ${token} on ${stop} ${ratio.toFixed(2)}:1`);
      }
    }
    for (const [accent, values] of Object.entries(accents)) {
      for (const stop of stops(theme)) {
        const ratio = contrast(hex(name === "light" ? values.light : values.dark), hex(stop));
        assert.ok(ratio >= 4.5, `${name} accent text (${accent}) on ${stop} ${ratio.toFixed(2)}:1`);
      }
    }
  }
});

test("button text on both stops of every accent gradient meets 4.5:1", () => {
  for (const [accent, values] of Object.entries(accents)) {
    for (const stop of [values.a, values.b]) {
      const ratio = contrast(hex(values.ink), hex(stop));
      assert.ok(ratio >= 4.5, `${accent} ${stop} ${ratio.toFixed(2)}:1`);
    }
  }
});

test("--fx-control-edge exists in light and both dark blocks and reaches 3:1 against the surfaces it borders", () => {
  assert.equal(systemDark["--fx-control-edge"], dark["--fx-control-edge"]);
  const parse = (value: string) => {
    const [r, g, b, a] = /rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/.exec(value)!.slice(1).map(Number);
    return { rgb: [r!, g!, b!], alpha: a! };
  };
  for (const [name, theme] of [["light", light], ["dark", { ...light, ...dark }]] as const) {
    const edge = parse(theme["--fx-control-edge"]!);
    for (const stop of stops(theme)) {
      const back = hex(stop);
      const ratio = contrast(over(edge.rgb, edge.alpha, back), back);
      assert.ok(ratio >= 3, `${name} control edge on ${stop} ${ratio.toFixed(2)}:1`);
    }
  }
});

test("reduced motion has token-level switches and the pressed transition is at most 150ms", () => {
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /html\[data-motion="reduce"\]/);
  assert.ok(parseFloat(light["--fx-dur"]!) <= 0.15);
});

test("no stylesheet uses backdrop-filter or a blur filter any more", () => {
  const offenders: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name.endsWith(".css") && /backdrop-filter\s*:|filter\s*:\s*blur/.test(readFileSync(path, "utf8"))) offenders.push(path);
    }
  };
  walk(new URL("../src", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
  assert.deepEqual(offenders, []);
});
