import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import config from "../next.config";

test("/app/more permanently redirects to the Me hub, which exists", async () => {
  const redirects = await config.redirects!();
  const more = redirects.find((rule) => rule.source === "/app/more");
  assert.ok(more, "a redirect for /app/more exists");
  assert.equal(more.permanent, true, "308 permanent redirect");
  assert.equal(more.destination, "/app/statistics");
  assert.ok(existsSync(new URL("../src/app/app/statistics/page.tsx", import.meta.url)), "destination route exists");
  assert.ok(!existsSync(new URL("../src/app/app/more/page.tsx", import.meta.url)), "the old page stays removed");
});

test("the redirect has no loop and does not shadow another route", async () => {
  const redirects = await config.redirects!();
  for (const rule of redirects) {
    assert.notEqual(rule.source, rule.destination);
    assert.ok(!redirects.some((other) => other !== rule && other.source === rule.destination), `${rule.source} does not chain`);
    assert.ok(!rule.source.includes(":") && !rule.source.includes("*"), "exact path only");
  }
});

test("existing security headers are still configured", async () => {
  const headers = await config.headers!();
  assert.ok(headers.some((rule) => rule.source === "/:path*" && rule.headers.some((h) => h.key === "X-Frame-Options")));
  assert.ok(headers.some((rule) => rule.source === "/sw.js"));
});
