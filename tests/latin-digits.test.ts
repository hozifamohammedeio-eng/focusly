import assert from "node:assert/strict";
import { test } from "node:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { formatNumber, latinDigits } from "../src/lib/format/latin";

const arabicIndic = /[٠-٩۰-۹]/;

test("Arabic locale formats numbers and dates with Latin digits", () => {
  assert.equal(formatNumber("ar", 1234567), "1,234,567");
  assert.equal(formatNumber("ar-EG", 45), "45");
  assert.equal(formatNumber("en", 45), "45");
  const date = new Intl.DateTimeFormat(latinDigits("ar-EG"), { dateStyle: "medium", timeZone: "UTC" }).format(new Date("2026-03-09T00:00:00Z"));
  assert.ok(!arabicIndic.test(date), date);
  assert.ok(/9/.test(date), date);
  assert.equal(latinDigits("ar-u-nu-arab"), "ar-u-nu-arab", "an explicit extension is respected");
});

function walk(dir: string, out: string[] = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, out);
    else if (/\.(ts|tsx)$/.test(entry.name) && !/\.bak|before-/.test(entry.name)) out.push(path);
  }
  return out;
}

test("no UI file formats with a bare locale or ships Arabic-Indic digits (input parsers excepted)", () => {
  const parsers = ["tools/fast-path.ts", "tools/registry.ts"]; // they must RECOGNISE Arabic digits typed by users
  for (const file of walk("src")) {
    const norm = file.split("\\").join("/");
    if (norm.includes("src/lib/format/")) continue;
    const text = readFileSync(file, "utf8");
    assert.ok(!/Intl\.(NumberFormat|DateTimeFormat)\(locale\b/.test(text), `${norm} formats with a bare locale`);
    assert.ok(!/"ar-EG"/.test(text), `${norm} uses ar-EG without nu-latn`);
    if (!parsers.some((p) => norm.endsWith(p))) assert.ok(!arabicIndic.test(text), `${norm} contains Arabic-Indic digits`);
  }
});
