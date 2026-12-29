import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { checkConfig, copyToSecondLocation, parseEnvFile, retentionPlan, tablesFromOpenApi, totalFromContentRange, verifyFolder, sha256 } from "../scripts/backup-prod.mjs";

const REF = "exampleprojectrefaaaa", OTHER = "exampleprojectrefbbbb";
const scratch = path.resolve("node_modules/.cache/focusly-tests");
const good = { EXPECTED_PROJECT_REF: REF, SUPABASE_URL: `https://${REF}.supabase.co`, SUPABASE_BACKUP_KEY: "sb_secret_FAKE_FOR_TESTS_ONLY", BACKUP_ROOT: "D:/example/backups" };

test("env file parsing: comments, quotes, CRLF", () => {
  assert.deepEqual(parseEnvFile("# c\r\nA=1\r\nB=\"two\"\r\n C = 'x=y' \r\nbad\r\n"), { A: "1", B: "two", C: "x=y" });
});

test("config: accepts the production ref with a secret key on D:", () => {
  const r = checkConfig(good);
  assert.equal(r.ok, true, r.errors.join("; "));
  assert.equal(r.config.ref, REF);
  assert.equal(r.config.keep, 14, "default: keep the newest 14 (two runs a week, about 7 weeks)");
});

test("config: rejects the wrong project, a publishable key, a non-D: path, http, and never echoes the key", () => {
  const cases = [
    [{ ...good, SUPABASE_URL: `https://${OTHER}.supabase.co` }, new RegExp(`expected "${REF}"`)],
    [{ ...good, SUPABASE_BACKUP_KEY: "sb_publishable_abcdefghijklmnop" }, /publishable key/],
    [{ ...good, SUPABASE_BACKUP_KEY: "" }, /missing/],
    [{ ...good, BACKUP_ROOT: "C:/example/backups" }, /drive D:/],
    [{ ...good, SUPABASE_URL: `http://${REF}.supabase.co` }, /https/],
    [{ ...good, SECOND_COPY_DIR: "D:/example/backups/copy" }, /outside BACKUP_ROOT/],
  ];
  for (const [env, re] of cases) {
    const r = checkConfig(env);
    assert.equal(r.ok, false); assert.match(r.errors.join("\n"), re);
    assert.ok(!r.errors.join("\n").includes("FAKE_FOR_TESTS_ONLY"), "the key is never in an error message");
  }
});

test("tables come from the OpenAPI document with their primary keys; entries without a PK are skipped", () => {
  const doc = { definitions: {
    tasks: { properties: { id: { description: "Note:\nThis is a Primary Key.<pk/>" }, title: {} } },
    city_transactions: { properties: { user_id: { description: "<pk/>" }, request_id: { description: "<pk/>" }, amount: {} } },
    some_view: { properties: { a: {} } },
  } };
  const { tables, skipped } = tablesFromOpenApi(doc);
  assert.deepEqual(tables, [{ name: "city_transactions", pk: ["user_id", "request_id"] }, { name: "tasks", pk: ["id"] }]);
  assert.deepEqual(skipped, ["some_view"]);
});

test("row totals from Content-Range", () => {
  assert.equal(totalFromContentRange("0-0/42"), 42);
  assert.equal(totalFromContentRange("*/0"), 0);
  assert.equal(totalFromContentRange(null), null);
});

test("retention keeps the newest 8 recognised backups and never touches other folders", () => {
  const entries = [
    ...Array.from({ length: 10 }, (_, i) => ({ name: `prod-2026-12-${String(i + 1).padStart(2, "0")}`, isDir: true, hasManifest: true })),
    { name: "prod-2026-11-18", isDir: true, hasManifest: true },
    { name: "prod-2026-11-20", isDir: true, hasManifest: false },          // no manifest: never deleted
    { name: "prod-2026-11-19.partial", isDir: true, hasManifest: true },  // unfinished: never deleted
    { name: "focusly-pre-restructure-2026-11-16", isDir: true, hasManifest: false },
    { name: "refactor-local-backups", isDir: true, hasManifest: true },
    { name: "prod-2026-11-17", isDir: false, hasManifest: false },
  ];
  const plan = retentionPlan(entries, 8, "prod-2026-12-10");
  assert.deepEqual(plan.remove, ["prod-2026-11-18", "prod-2026-12-01", "prod-2026-12-02"]);
  assert.equal(plan.backups.length, 11);
  assert.deepEqual(retentionPlan(entries.slice(10), 8, null).remove, [], "fewer than 8 backups: nothing removed");
});

test("verify passes on an intact folder and catches a changed byte, a missing file and a wrong row count", () => {
  const dir = path.join(scratch, "backup-unit-test");
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  try {
    const buf = Buffer.from(JSON.stringify([{ id: 1 }, { id: 2 }]));
    fs.writeFileSync(path.join(dir, "t.json"), buf);
    const manifest = { tables: [{ table: "t", file: "t.json", exact_count: 2, bytes: buf.length, sha256: sha256(buf), status: "ok" }] };
    fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(manifest));
    assert.equal(verifyFolder(dir).ok, true);
    fs.writeFileSync(path.join(dir, "t.json"), Buffer.from(JSON.stringify([{ id: 1 }, { id: 3 }])));
    assert.match(verifyFolder(dir).problems.join(), /sha256 differs/);
    fs.writeFileSync(path.join(dir, "t.json"), buf);
    fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify({ tables: [{ ...manifest.tables[0], exact_count: 3 }] }));
    assert.match(verifyFolder(dir).problems.join(), /2 rows, manifest says 3/);
    fs.rmSync(path.join(dir, "t.json"));
    assert.match(verifyFolder(dir).problems.join(), /missing/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("second copy: verified when the place exists; a missing drive is only a warning, never a crash", () => {
  const base = path.join(scratch, "backup-second-copy-test");
  fs.rmSync(base, { recursive: true, force: true });
  const source = path.join(base, "prod-2026-01-01"); fs.mkdirSync(source, { recursive: true });
  try {
    const buf = Buffer.from("[]");
    fs.writeFileSync(path.join(source, "t.json"), buf);
    fs.writeFileSync(path.join(source, "manifest.json"), JSON.stringify({ tables: [{ table: "t", file: "t.json", rows_exported: 0, bytes: 2, sha256: sha256(buf), status: "ok" }] }));
    const good = copyToSecondLocation(source, path.join(base, "usb"), "prod-2026-01-01");
    assert.equal(good.ok, true, good.message);
    const letter = "QRSTUVWXYZ".split("").find((l) => !fs.existsSync(l + ":/"));
    assert.ok(letter, "an unused drive letter is needed for this case");
    const missing = copyToSecondLocation(source, letter + ":/FocuslyBackups", "prod-2026-01-01");
    assert.equal(missing.ok, false);
    assert.match(missing.message, /^WARNING: second copy NOT made.*main backup is saved/);
    assert.ok(fs.existsSync(path.join(source, "manifest.json")), "the main backup is untouched");
  } finally { fs.rmSync(base, { recursive: true, force: true }); }
});

test("the script only ever sends GET or HEAD", () => {
  const src = fs.readFileSync(new URL("../scripts/backup-prod.mjs", import.meta.url), "utf8");
  assert.match(src, /if \(method !== "GET" && method !== "HEAD"\) throw/);
  const methods = [...src.matchAll(/request\(config, "([A-Z]+)"/g)].map((m) => m[1]);
  assert.ok(methods.length >= 3 && methods.every((m) => m === "GET" || m === "HEAD"), methods.join());
  assert.doesNotMatch(src, /method:\s*"(POST|PATCH|PUT|DELETE)"/);
});
