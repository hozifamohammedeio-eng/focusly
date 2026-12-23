import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { newId } from "../src/lib/new-id";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
test("request ids are valid and different, with and without randomUUID (plain http, old Safari)", () => {
  assert.match(newId(), UUID);
  const real = Object.getOwnPropertyDescriptor(crypto, "randomUUID");
  Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
  try { const ids = Array.from({ length: 500 }, newId); for (const id of ids) assert.match(id, UUID); assert.equal(new Set(ids).size, 500); }
  finally { if (real) Object.defineProperty(crypto, "randomUUID", real); else Reflect.deleteProperty(crypto, "randomUUID"); }
});
test("no browser code calls randomUUID directly", () => {
  const root = new URL("../src/", import.meta.url);
  const bad = (readdirSync(root, { recursive: true }) as string[]).map(f => f.replaceAll("\\", "/")).filter(f => f.endsWith(".tsx") && readFileSync(new URL(f, root), "utf8").includes("randomUUID"));
  assert.deepEqual(bad, []);
});
