#!/usr/bin/env node
/**
 * Weekly READ-ONLY backup of the production Supabase `public` schema. No dependencies (Node 20+ fetch).
 *
 *   node scripts/backup-prod.mjs              run a backup (needs scripts/backup.local.json, see backup-local.mjs)
 *   node scripts/backup-prod.mjs --dry-run    check config, paths and retention plan; self-test the logic; NO network
 *   node scripts/backup-prod.mjs --verify <folder>   re-hash every file of a backup and compare with its manifest.json
 *
 * Safety:
 * - Only HTTP GET/HEAD requests are ever sent (enforced in `request`). Rows are never printed.
 * - The credential comes from a local file OUTSIDE the repo (its place is in backup.local.json) or env vars.
 * - The project ref must match EXPECTED_PROJECT_REF, so a wrong URL cannot back up (or be mistaken for) another project.
 * - The auth schema is not exported (password hashes). Only tables of schema `public` exposed by the Data API.
 * - Retention deletes only `prod-YYYY-MM-DD[-HHMM]` folders that hold a manifest.json, directly inside BACKUP_ROOT,
 *   and only after the new backup verified. Nothing else is ever deleted.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LOCAL } from "./backup-local.mjs";

export const DEFAULTS = {
  envFile: LOCAL.envFile ?? "",
  backupRoot: LOCAL.backupRoot ?? "",
  expectedRef: LOCAL.project ?? "",
  keep: 14, // twice a week (Sunday and Wednesday) = about 7 weeks of history
  pageSize: 1000,
};
export const BACKUP_DIR = /^prod-\d{4}-\d{2}-\d{2}(-\d{4})?$/;

// ---------- pure helpers (unit-tested in tests/backup-prod.test.mjs) ----------

/** Parses KEY=VALUE lines (# comments, optional quotes). Never logs values. */
export function parseEnvFile(text) {
  const out = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    out[line.slice(0, eq).trim()] = value;
  }
  return out;
}

/** Validates config; returns { ok, errors, config }. Error messages never contain the key. */
export function checkConfig(env) {
  const errors = [];
  const url = (env.SUPABASE_URL || "").replace(/\/+$/, "");
  const key = env.SUPABASE_BACKUP_KEY || "";
  const expectedRef = env.EXPECTED_PROJECT_REF || DEFAULTS.expectedRef;
  const root = env.BACKUP_ROOT || DEFAULTS.backupRoot;
  if (!root) errors.push("BACKUP_ROOT is not set");
  if (!expectedRef) errors.push("EXPECTED_PROJECT_REF is not set");
  const backupRoot = path.resolve(root);
  const keep = Number(env.BACKUP_KEEP || DEFAULTS.keep);
  let ref = "";
  try {
    const u = new URL(url);
    ref = u.hostname.split(".")[0];
    if (u.protocol !== "https:" || !u.hostname.endsWith(".supabase.co")) errors.push("SUPABASE_URL must be https://<project-ref>.supabase.co");
  } catch { errors.push("SUPABASE_URL is missing or not a URL"); }
  if (ref && expectedRef && ref !== expectedRef) errors.push(`SUPABASE_URL points at project "${ref}", expected "${expectedRef}"`);
  if (!key) errors.push("SUPABASE_BACKUP_KEY is missing");
  else if (key.startsWith("sb_publishable_")) errors.push("SUPABASE_BACKUP_KEY is a publishable key: it is limited by row-level security and would silently export almost nothing. Use the secret key.");
  else if (!key.startsWith("sb_secret_") && !key.startsWith("eyJ")) errors.push("SUPABASE_BACKUP_KEY does not look like a Supabase secret key (sb_secret_...)");
  if (!/^[A-Za-z]:[\\/]/.test(backupRoot) || backupRoot[0].toUpperCase() !== "D") errors.push(`BACKUP_ROOT must be on drive D: (got ${backupRoot})`);
  if (!Number.isInteger(keep) || keep < 2) errors.push("BACKUP_KEEP must be an integer >= 2");
  const secondCopy = env.SECOND_COPY_DIR ? path.resolve(env.SECOND_COPY_DIR) : "";
  if (secondCopy && (secondCopy === backupRoot || secondCopy.startsWith(backupRoot + path.sep))) errors.push("SECOND_COPY_DIR must be outside BACKUP_ROOT");
  return { ok: errors.length === 0, errors, config: { url, key, ref, expectedRef, backupRoot, keep, secondCopy } };
}

/** Tables (with their primary key columns) from the PostgREST OpenAPI document. Entries without a PK are returned as skipped. */
export function tablesFromOpenApi(doc) {
  const tables = [], skipped = [];
  for (const [name, def] of Object.entries(doc?.definitions ?? {})) {
    const pk = Object.entries(def.properties ?? {}).filter(([, p]) => typeof p.description === "string" && p.description.includes("<pk/>")).map(([c]) => c);
    (pk.length ? tables : skipped).push(pk.length ? { name, pk } : name);
  }
  tables.sort((a, b) => a.name.localeCompare(b.name));
  return { tables, skipped: skipped.sort() };
}

/** Total from a PostgREST Content-Range header such as "0-0/42" or "*\/0". */
export function totalFromContentRange(header) {
  const m = /\/(\d+)$/.exec(header || "");
  return m ? Number(m[1]) : null;
}

export const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

/** Folders retention may delete: backups beyond the newest `keep`, recognised by name AND manifest. Never the protected one. */
export function retentionPlan(entries, keep, protectedName) {
  const backups = entries.filter((e) => e.isDir && BACKUP_DIR.test(e.name) && e.hasManifest).map((e) => e.name).sort();
  const keepSet = new Set(backups.slice(-keep));
  if (protectedName) keepSet.add(protectedName);
  return { backups, remove: backups.filter((n) => !keepSet.has(n)) };
}

/** Re-hash every file listed in a manifest (new or 2026-11-18 format). */
export function verifyFolder(dir) {
  const problems = [];
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8")); } catch (e) { return { ok: false, problems: [`manifest.json unreadable: ${e.message}`], checked: 0 }; }
  const files = [...(manifest.tables ?? []), ...(manifest.extra_files ?? [])];
  let checked = 0, rows = 0;
  for (const entry of files) {
    const file = path.join(dir, entry.file);
    let buf;
    try { buf = fs.readFileSync(file); } catch { problems.push(`${entry.file}: missing`); continue; }
    checked++;
    if (sha256(buf) !== entry.sha256) problems.push(`${entry.file}: sha256 differs from manifest`);
    if (entry.bytes !== undefined && buf.length !== entry.bytes) problems.push(`${entry.file}: size ${buf.length} != manifest ${entry.bytes}`);
    if (entry.table) {
      let parsed;
      try { parsed = JSON.parse(buf.toString("utf8")); } catch { problems.push(`${entry.file}: not valid JSON`); continue; }
      const expected = entry.rows_exported ?? entry.exact_count;
      if (!Array.isArray(parsed) || parsed.length !== expected) problems.push(`${entry.file}: ${Array.isArray(parsed) ? parsed.length : "?"} rows, manifest says ${expected}`);
      else rows += parsed.length;
      if (entry.status && entry.status !== "ok") problems.push(`${entry.file}: manifest status is "${entry.status}"`);
    }
  }
  if (!manifest.tables?.length) problems.push("manifest lists no tables");
  return { ok: problems.length === 0, problems, checked, rows, tables: manifest.tables?.length ?? 0 };
}

/**
 * Copies a verified backup to a second place and re-verifies the copy. NEVER throws: a missing USB drive or a full disk
 * must not turn a good backup into a "failed" one or stop retention. Returns { ok, message }.
 */
export function copyToSecondLocation(sourceDir, secondDir, name) {
  const target = path.join(secondDir, name);
  try {
    fs.mkdirSync(secondDir, { recursive: true });
    fs.cpSync(sourceDir, target, { recursive: true });
    const copy = verifyFolder(target);
    return copy.ok ? { ok: true, message: `Second copy verified: ${target}` }
      : { ok: false, message: `WARNING: second copy did NOT verify: ${copy.problems.join("; ")}` };
  } catch (error) {
    return { ok: false, message: `WARNING: second copy NOT made to ${secondDir} (${error.code ?? error.message}). Is the drive plugged in? The main backup is saved.` };
  }
}

// ---------- network (GET/HEAD only) ----------

function headersFor(key, extra = {}) {
  const h = { apikey: key, Accept: "application/json", ...extra };
  if (key.startsWith("eyJ")) h.Authorization = `Bearer ${key}`; // legacy service_role JWT; sb_secret_ keys go in apikey only
  return h;
}
async function request(config, method, pathAndQuery, extraHeaders) {
  if (method !== "GET" && method !== "HEAD") throw new Error(`refusing ${method}: this script is read-only`);
  const res = await fetch(`${config.url}/rest/v1/${pathAndQuery}`, { method, headers: headersFor(config.key, extraHeaders), signal: AbortSignal.timeout(60000) });
  if (!res.ok) {
    const body = method === "GET" ? (await res.text()).slice(0, 200) : "";
    throw new Error(`${method} ${pathAndQuery.split("?")[0] || "/"} -> HTTP ${res.status} ${body.replace(/sb_[a-z]+_[A-Za-z0-9_-]+|eyJ[\w.-]+/g, "[redacted]")}`);
  }
  return res;
}
async function exactCount(config, table) {
  const res = await request(config, "HEAD", `${encodeURIComponent(table)}?select=*`, { Prefer: "count=exact", Range: "0-0", "Range-Unit": "items" });
  const total = totalFromContentRange(res.headers.get("content-range"));
  if (total === null) throw new Error(`${table}: no row count in response`);
  return total;
}
async function allRows(config, table, pk, pageSize) {
  const order = pk.map((c) => `${encodeURIComponent(c)}.asc`).join(",");
  const rows = [];
  for (let offset = 0; ; offset += pageSize) {
    const res = await request(config, "GET", `${encodeURIComponent(table)}?select=*&order=${order}&limit=${pageSize}&offset=${offset}`);
    const page = await res.json();
    rows.push(...page);
    if (page.length === 0 || page.length < pageSize) return rows;
  }
}

// ---------- commands ----------

const log = (...a) => console.log(...a);
function loadEnv() {
  const file = process.env.BACKUP_ENV_FILE || DEFAULTS.envFile;
  let fromFile = {}, found = false;
  try { fromFile = parseEnvFile(fs.readFileSync(file, "utf8")); found = true; } catch { /* reported below */ }
  return { env: { ...fromFile, ...pick(process.env) }, file, found };
}
function pick(env) { // env vars override the file, only for our names
  const names = ["SUPABASE_URL", "SUPABASE_BACKUP_KEY", "EXPECTED_PROJECT_REF", "BACKUP_ROOT", "BACKUP_KEEP", "SECOND_COPY_DIR"];
  return Object.fromEntries(names.filter((n) => env[n]).map((n) => [n, env[n]]));
}
function listEntries(root) {
  try {
    return fs.readdirSync(root, { withFileTypes: true }).map((d) => ({ name: d.name, isDir: d.isDirectory(), hasManifest: d.isDirectory() && fs.existsSync(path.join(root, d.name, "manifest.json")) }));
  } catch { return []; }
}
function stamp(now = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return { day: `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`, hm: `${p(now.getHours())}${p(now.getMinutes())}` };
}
function warnSecondCopy(config) {
  if (!config.secondCopy) log("\nWARNING: SECOND_COPY_DIR is not set. This backup exists in ONE place only (this laptop). If the disk fails, it is gone.");
}

async function runBackup() {
  const { env, file, found } = loadEnv();
  const { ok, errors, config } = checkConfig(env);
  if (!found) log(`Credential file not found: ${file}`);
  if (!ok) { errors.forEach((e) => log("CONFIG ERROR: " + e)); process.exitCode = 2; return; }
  fs.mkdirSync(config.backupRoot, { recursive: true });
  const { day, hm } = stamp();
  let name = `prod-${day}`;
  if (fs.existsSync(path.join(config.backupRoot, name))) name = `prod-${day}-${hm}`;
  const finalDir = path.join(config.backupRoot, name), work = `${finalDir}.partial`;
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work);
  log(`Backing up project ${config.ref} (read-only) into ${finalDir}`);
  try {
    const doc = await (await request(config, "GET", "")).json();
    const { tables, skipped } = tablesFromOpenApi(doc);
    if (!tables.length) throw new Error("no tables visible: is SUPABASE_BACKUP_KEY the SECRET key?");
    const summary = [];
    for (const { name: table, pk } of tables) {
      const before = await exactCount(config, table);
      const rows = await allRows(config, table, pk, DEFAULTS.pageSize);
      const after = await exactCount(config, table);
      const fileName = `${table}.json`, buf = Buffer.from(JSON.stringify(rows), "utf8");
      fs.writeFileSync(path.join(work, fileName), buf);
      const status = rows.length === before && before === after ? "ok" : "mismatch";
      summary.push({ table, primary_key: pk, exact_count: before, rows_exported: rows.length, recount_after: after, status, file: fileName, bytes: buf.length, sha256: sha256(buf) });
      log(`${table.padEnd(32)} ${String(rows.length).padStart(6)} of ${String(before).padStart(6)}  ${status}`);
    }
    const manifest = {
      format: "focusly-backup/1", generator: "scripts/backup-prod.mjs", created_at: new Date().toISOString(), project_ref: config.ref,
      method: "Read-only PostgREST GET requests with the project's secret key; each table paged in primary-key order, counted before and after (count=exact). Not a single database snapshot: rows written during the run can make a table report 'mismatch'.",
      schema_exported: "public", auth_schema: "NOT exported on purpose (password hashes).",
      skipped_without_primary_key: skipped, total_rows: summary.reduce((a, s) => a + s.rows_exported, 0), tables: summary,
    };
    fs.writeFileSync(path.join(work, "manifest.json"), JSON.stringify(manifest, null, 1));
    const bad = summary.filter((s) => s.status !== "ok");
    const check = verifyFolder(work);
    if (bad.length || !check.ok) throw new Error(`backup NOT verified: ${bad.map((s) => s.table).join(", ") || check.problems.join("; ")}`);
    fs.renameSync(work, finalDir);
    log(`\nOK: ${summary.length} tables, ${manifest.total_rows} rows, every count matched and every sha256 re-checked.`);
    if (skipped.length) log(`Skipped (no primary key, probably views): ${skipped.join(", ")}`);
    // Previous table list: warn if something disappeared.
    const previous = retentionPlan(listEntries(config.backupRoot), 1000, null).backups.filter((n) => n !== name).pop();
    if (previous) {
      try {
        const prev = JSON.parse(fs.readFileSync(path.join(config.backupRoot, previous, "manifest.json"), "utf8")).tables.map((t) => t.table);
        const missing = prev.filter((t) => !summary.some((s) => s.table === t));
        if (missing.length) log(`WARNING: tables in ${previous} but not in this backup: ${missing.join(", ")}`);
      } catch { /* old manifest unreadable: verify mode reports it */ }
    }
    // Second copy, then retention (only inside BACKUP_ROOT, only after the new backup verified).
    if (config.secondCopy) log(copyToSecondLocation(finalDir, config.secondCopy, name).message);
    warnSecondCopy(config);
    const plan = retentionPlan(listEntries(config.backupRoot), config.keep, name);
    for (const old of plan.remove) {
      const target = path.resolve(config.backupRoot, old);
      if (path.dirname(target) !== path.resolve(config.backupRoot)) continue; // paranoia: never outside BACKUP_ROOT
      fs.rmSync(target, { recursive: true, force: true });
      log(`Retention: removed old backup ${old}`);
    }
    log(`Kept ${Math.min(plan.backups.length, config.keep)} backup(s) in ${config.backupRoot}.`);
  } catch (error) {
    fs.rmSync(work, { recursive: true, force: true }); // no half-written copy of personal data lying around
    log(`\nBACKUP FAILED: ${error.message}`);
    log("Nothing was deleted. Older backups are untouched.");
    process.exitCode = 1;
  }
}

function runVerify(dir) {
  if (!dir) { log("Usage: node scripts/backup-prod.mjs --verify <backup folder>"); process.exitCode = 2; return; }
  const r = verifyFolder(path.resolve(dir));
  log(`Verify ${path.resolve(dir)}: ${r.checked} file(s) re-hashed, ${r.tables} table(s), ${r.rows} row(s).`);
  if (r.ok) log("OK: every sha256, size and row count matches manifest.json.");
  else { r.problems.forEach((p) => log("PROBLEM: " + p)); process.exitCode = 1; }
}

function runDry() {
  const { env, file, found } = loadEnv();
  const { errors, config } = checkConfig(env);
  log("DRY RUN: no network request is made and nothing is deleted.\n");
  log(`Credential file: ${file} -> ${found ? "found" : "NOT found yet"}`);
  log(`SUPABASE_URL: ${config.url ? `set (project ${config.ref})` : "not set"}; SUPABASE_BACKUP_KEY: ${config.key ? "set (value hidden)" : "not set"}`);
  log(`Backups go to: ${config.backupRoot}; keep the newest ${config.keep}.`);
  errors.forEach((e) => log("CONFIG: " + e));
  const plan = retentionPlan(listEntries(config.backupRoot), config.keep, null);
  log(`Existing backups recognised: ${plan.backups.join(", ") || "none"}`);
  log(`Retention would remove now: ${plan.remove.join(", ") || "nothing"} (other folders in ${config.backupRoot} are never touched)`);
  warnSecondCopy(config);
  // Self-test of the write + manifest + verify path on synthetic data, inside the scratch area on D:.
  const scratch = path.join(path.dirname(config.backupRoot), "_tmp", "backup-selftest");
  fs.rmSync(scratch, { recursive: true, force: true }); fs.mkdirSync(scratch, { recursive: true });
  const rows = [{ id: "a", n: 1 }, { id: "b", n: 2 }], buf = Buffer.from(JSON.stringify(rows));
  fs.writeFileSync(path.join(scratch, "demo.json"), buf);
  fs.writeFileSync(path.join(scratch, "manifest.json"), JSON.stringify({ tables: [{ table: "demo", file: "demo.json", rows_exported: 2, bytes: buf.length, sha256: sha256(buf), status: "ok" }] }));
  const good = verifyFolder(scratch);
  fs.appendFileSync(path.join(scratch, "demo.json"), " ");
  const tampered = verifyFolder(scratch);
  fs.rmSync(scratch, { recursive: true, force: true });
  log(`\nSelf-test: verify on an intact folder -> ${good.ok ? "OK" : "FAILED"}; on a tampered file -> ${tampered.ok ? "NOT DETECTED (bug)" : "detected"}.`);
  if (!good.ok || tampered.ok) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.includes("--verify")) runVerify(args[args.indexOf("--verify") + 1]);
  else if (args.includes("--dry-run")) runDry();
  else await runBackup();
}
