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

const day = block(/(?:^|\n):root\s*\{([\s\S]*?)\n\}/);
const dusk = { ...day, ...block(/\nhtml\[data-light="dusk"\]\s*\{([\s\S]*?)\n\}/) };
const night = { ...day, ...block(/\nhtml\[data-light="night"\]\s*\{([\s\S]*?)\n\}/) };
const lights = { day, dusk, night };

const hex = (value: string) => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16));
const over = (fg: number[], alpha: number, bg: number[]) => fg.map((c, i) => c * alpha + bg[i]! * (1 - alpha));
const linear = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (rgb: number[]) => 0.2126 * linear(rgb[0]!) + 0.7152 * linear(rgb[1]!) + 0.0722 * linear(rgb[2]!);
const contrast = (a: number[], b: number[]) => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/** A token as an opaque colour: a hex value, or a translucent one laid over `back`. */
const solid = (value: string, back: number[]) => {
  const parts = /rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/.exec(value);
  return parts ? over(parts.slice(1, 4).map(Number), Number(parts[4]), back) : hex(value);
};
// Every colour a text colour can sit on: the page, a card, a field, a well inside a card, and a segmented group on the page or on a card.
const surfaces = (theme: Record<string, string>) => {
  const page = hex(theme["--fx-bg"]!), card = hex(theme["--fx-raised"]!), lens = theme["--fx-lens"]!;
  return { page, card, field: hex(theme["--fx-field-bg"]!), well: hex(theme["--fx-inset-bg"]!), "a group on the page": solid(lens, page), "a group on a card": solid(lens, card) };
};

const accents: Record<string, { light: string; dark: string; onDark: string; liq: string; liq2: string; glow: string; drop: string }> = {};
for (const [, names, body] of css.matchAll(/((?::root\[data-accent="[a-z]+"\](?:, )?)+) \{([^}]*)\}/g)) {
  const get = (key: string) => new RegExp(`--fx-${key}:\\s*(#[0-9a-f]{6})`, "i").exec(body!)![1]!;
  for (const [, name] of names!.matchAll(/data-accent="([a-z]+)"/g)) accents[name!] = { light: get("at-light"), dark: get("at-dark"), onDark: get("on-dark"), liq: get("liq"), liq2: get("liq2"), glow: get("glow"), drop: get("drop") };
}

test("dusk and night redefine the same tokens, so no day value leaks into a dark light", () => {
  const names = (light: string) => Object.keys(block(new RegExp(`\\nhtml\\[data-light="${light}"\\]\\s*\\{([\\s\\S]*?)\\n\\}`))).sort();
  assert.deepEqual(names("dusk"), names("night"));
  assert.ok(names("night").length >= 20);
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ""), /prefers-color-scheme|data-theme/, "the light comes from data-light only");
});

test("approved Liquid palette is present (day, dusk and night)", () => {
  const expected = {
    day: ["#ecf0ef", "#0d1514", "#4b5b58", "rgb(13 30 27 / 0.12)", "rgb(255 255 255 / 0.62)", "rgb(255 255 255 / 0.26)", "rgb(255 255 255 / 0.98)", "rgb(13 40 36 / 0.15)", "rgb(13 60 52 / 0.1)", "rgb(16 48 43 / 0.2)"],
    dusk: ["#0d090a", "#faf3ef", "#b9a59e", "rgb(255 232 220 / 0.13)", "rgb(98 72 66 / 0.44)", "rgb(38 27 25 / 0.44)", "rgb(255 226 206 / 0.66)", "rgb(255 222 200 / 0.1)", "rgb(255 226 208 / 0.15)", "rgb(0 0 0 / 0.6)"],
    night: ["#060809", "#f1f6f5", "#9caeaa", "rgb(225 245 240 / 0.12)", "rgb(70 88 85 / 0.42)", "rgb(24 33 32 / 0.42)", "rgb(225 255 247 / 0.62)", "rgb(225 255 247 / 0.09)", "rgb(200 255 240 / 0.15)", "rgb(0 0 0 / 0.6)"],
  };
  for (const [name, values] of Object.entries(expected))
    assert.deepEqual(["bg", "ink", "muted", "edge", "g1", "g2", "rim", "rim2", "lens", "shade"].map((key) => lights[name as keyof typeof lights][`--fx-${key}`]), values, name);
});

test("a card is the design's translucent tint laid over the page colour", () => {
  const tints = { day: [[255, 255, 255], 0.62], dusk: [[255, 232, 220], 0.055], night: [[225, 245, 240], 0.055] } as const;
  for (const [name, [rgb, alpha]] of Object.entries(tints)) {
    const theme = lights[name as keyof typeof lights];
    over([...rgb], alpha, hex(theme["--fx-bg"]!)).forEach((c, i) => assert.ok(Math.abs(c - hex(theme["--fx-raised"]!)[i]!) <= 1, `${name} card channel ${i}`));
  }
});

test("radii: cards 28, sheets 36, tiles 26, fields 20, pills fully round", () => {
  assert.equal(day["--fx-radius-xl"], "28px");
  assert.equal(day["--fx-radius-sheet"], "36px");
  assert.equal(day["--fx-radius-lg"], "26px");
  assert.equal(day["--fx-radius-md"], "20px");
  assert.equal(day["--fx-radius-pill"], "999px");
});

test("emerald is the default liquid and every stored accent has its liquid (violet and green are emerald, orange is amber)", () => {
  const emerald = { light: "#077260", dark: "#84e6cb", onDark: "#03211b", liq: "#1aa584", liq2: "#0b5f52", glow: "#25c49d", drop: "#1aa584" };
  assert.deepEqual(accents, {
    violet: emerald, green: emerald,
    blue: { light: "#0b5296", dark: "#9accff", onDark: "#03192e", liq: "#2f8fe0", liq2: "#0d4c8c", glow: "#52acff", drop: "#2f8fe0" },
    orange: { light: "#8a4b00", dark: "#ffc969", onDark: "#2a1700", liq: "#e79a1f", liq2: "#9a5503", glow: "#ffb63d", drop: "#e08f10" },
  });
  assert.deepEqual(["at-light", "at-dark", "on-dark", "liq", "liq2", "glow", "drop"].map((key) => day[`--fx-${key}`]), Object.values(emerald), "no accent attribute means emerald");
  assert.equal(day["--fx-accent-text"], "var(--fx-at-light)");
  for (const theme of [dusk, night]) { assert.equal(theme["--fx-accent-text"], "var(--fx-at-dark)"); assert.equal(theme["--fx-accent-ink"], "var(--fx-on-dark)"); }
});

test("text on every surface meets WCAG AA (4.5:1) in the three lights, for ink, muted and each accent text", () => {
  for (const [name, theme] of Object.entries(lights)) for (const [where, back] of Object.entries(surfaces(theme))) {
    const check = (label: string, value: string) => { const ratio = contrast(hex(value), back); assert.ok(ratio >= 4.5, `${name} ${label} on ${where} ${ratio.toFixed(2)}:1`); };
    check("ink", theme["--fx-ink"]!);
    check("muted", theme["--fx-muted"]!);
    // Inside a segmented group the text is ink or muted; accent text sits on everything else.
    if (!where.startsWith("a group")) for (const [accent, values] of Object.entries(accents)) check(`accent text (${accent})`, name === "day" ? values.light : values.dark);
  }
});

test("button text meets 4.5:1 on the accent button where the text sits, in the three lights and every colour", () => {
  assert.match(day["--fx-accent-fill"]!, /^linear-gradient\(180deg, color-mix\(in srgb, var\(--fx-accent-text\) 62%, var\(--fx-glow\)\), var\(--fx-accent-text\) 46%\)$/);
  for (const [accent, values] of Object.entries(accents)) for (const [name, text, fill] of [["day", "#ffffff", values.light], ["dark", values.onDark, values.dark]] as const) {
    // The gradient ends at 46% of the height. A 17px line in a 58px button starts at 35%: check there and at the solid part.
    const at = (y: number) => over(hex(fill), 0.62 + 0.38 * Math.min(1, y / 0.46), hex(values.glow));
    for (const y of [0.35, 0.46, 1]) { const ratio = contrast(hex(text), at(y)); assert.ok(ratio >= 4.5, `${accent} ${name} at ${y} ${ratio.toFixed(2)}:1`); }
  }
});

test("--fx-control-edge exists in the three lights and reaches 3:1 against the surfaces it borders", () => {
  for (const [name, theme] of Object.entries(lights)) for (const [where, back] of Object.entries(surfaces(theme))) {
    const ratio = contrast(solid(theme["--fx-control-edge"]!, back), back);
    assert.ok(ratio >= 3, `${name} control edge on ${where} ${ratio.toFixed(2)}:1`);
  }
});

test("reduced motion has token-level switches and the pressed transition is at most 150ms", () => {
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /html\[data-motion="reduce"\]/);
  assert.ok(parseFloat(day["--fx-dur"]!) <= 0.15);
});

test("only floating glass blurs what is behind it: the bar, sheets, notices and the assistant button", () => {
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) { walk(path); continue; }
      if (!name.endsWith(".css")) continue;
      const text = readFileSync(path, "utf8").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "");
      assert.doesNotMatch(text, /(^|[^-])filter\s*:\s*blur/m, path);
      for (const [, selector, body] of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (/(?<!-webkit-)backdrop-filter\s*:(?!\s*none)/.test(body!)) found.push(`${name}: ${selector!.trim().replace(/\s+/g, " ")}`);
    }
  };
  walk(new URL("../src", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
  assert.deepEqual(found, ["liquid.css: .lq-glass", "liquid.css: [data-fx-shell] .focusly-dialog, .lq-sheet", "liquid.css: [data-fx-shell] .study-toast"]);
  const liquid = readFileSync(new URL("../src/styles/liquid.css", import.meta.url), "utf8");
  assert.match(liquid, /@media \(prefers-reduced-transparency: reduce\), \(forced-colors: active\)[\s\S]*?background: var\(--fx-bg\) !important;[\s\S]*?backdrop-filter: none !important;/, "and becomes solid on request");
});
