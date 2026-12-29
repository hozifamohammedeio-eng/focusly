#!/usr/bin/env node
/**
 * Encrypted, READ-ONLY backup of the production accounts (auth.users and auth.identities). No dependencies.
 * Run it yourself in your own terminal: it asks for the secrets there, with hidden typing.
 *
 *   node scripts/backup-accounts.mjs --practice E:      try everything with made-up accounts: no network, no token
 *   node scripts/backup-accounts.mjs E:                 real backup: this laptop and the USB drive E:
 *   node scripts/backup-accounts.mjs --check <file>     open a backup in memory and count what is inside
 *   node scripts/backup-accounts.mjs --copy <file> E:   copy again, if the USB drive was not ready
 *   node scripts/backup-accounts.mjs --export <file> <new file on D:>   EMERGENCY ONLY: writes readable account data
 *
 * Safety:
 * - The Supabase access token and the encryption password are typed, never read from arguments, variables or files,
 *   never printed and never saved. A forgotten password cannot be recovered.
 * - One request only, to Supabase's read-only query endpoint (it runs as supabase_read_only_user).
 * - Readable data exists in memory only; what reaches the disk is encrypted (scrypt + AES-256-GCM).
 * - The second copy goes only to a drive connected by USB, never to a network or cloud folder.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LOCAL } from "./backup-local.mjs";

export const PROJECT = LOCAL.project ?? "";
export const LAPTOP_DIR = LOCAL.accountsDir ?? "";
export const MIN_PASSWORD = 12;
const FORMAT = "focusly-accounts/1";
const KDF = { N: 131072, r: 8, p: 1 };
export const QUERY = `select json_build_object(
  'users', (select coalesce(json_agg(u order by u.id), '[]'::json) from auth.users u),
  'identities', (select coalesce(json_agg(i order by i.id), '[]'::json) from auth.identities i),
  'users_count', (select count(*) from auth.users),
  'identities_count', (select count(*) from auth.identities))::text as data`;

const sha256 = (data) => createHash("sha256").update(data).digest("hex");

/** Why this password cannot be used, or null. English characters only: another keyboard layout must not lock you out. */
export function passwordProblem(password) {
  if (!/^[\x20-\x7e]*$/.test(password)) return "Use English letters, numbers and symbols only (check the keyboard language).";
  if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
  return null;
}

/** File = one line of readable header (no personal data), then the encrypted data in base64. The header is protected too. */
export function encrypt(text, password, about) {
  const salt = randomBytes(16), iv = randomBytes(12);
  const header = JSON.stringify({ format: FORMAT, ...about, kdf: { name: "scrypt", ...KDF, salt: salt.toString("base64") }, cipher: "aes-256-gcm", iv: iv.toString("base64") });
  const cipher = createCipheriv("aes-256-gcm", keyFrom(password, salt, KDF), iv);
  cipher.setAAD(Buffer.from(header));
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final(), cipher.getAuthTag()]);
  return `${header}\n${body.toString("base64")}\n`;
}
export function decrypt(content, password) {
  const [line, body = ""] = content.split("\n");
  let header;
  try { header = JSON.parse(line); } catch { throw new Error("This is not an accounts backup file."); }
  if (header?.format !== FORMAT) throw new Error("This is not an accounts backup file.");
  try {
    const data = Buffer.from(body, "base64"), { N, r, p, salt } = header.kdf;
    if (N !== KDF.N || r !== KDF.r || p !== KDF.p) throw new Error("kdf");
    const decipher = createDecipheriv("aes-256-gcm", keyFrom(password, Buffer.from(salt, "base64"), KDF), Buffer.from(header.iv, "base64"), { authTagLength: 16 });
    decipher.setAAD(Buffer.from(line)); decipher.setAuthTag(data.subarray(-16));
    return { header, text: Buffer.concat([decipher.update(data.subarray(0, -16)), decipher.final()]).toString("utf8") };
  } catch { throw new Error("Wrong password, or the file is damaged."); }
}
const keyFrom = (password, salt, { N, r, p }) => scryptSync(password, salt, 32, { N, r, p, maxmem: 256 * 1024 * 1024 });

/** Refuses anything that is not a complete set of accounts that could log in again. Returns counts only. */
export function inspect(text) {
  const data = JSON.parse(text), { users, identities } = data;
  if (!Array.isArray(users) || !Array.isArray(identities) || !users.length) throw new Error("No accounts were received.");
  if (users.length !== Number(data.users_count) || identities.length !== Number(data.identities_count)) throw new Error("The number of accounts does not match.");
  if (users.some((u) => !u.id || !("encrypted_password" in u))) throw new Error("An account is incomplete.");
  const ids = new Set(users.map((u) => u.id));
  if (ids.size !== users.length || identities.some((i) => !ids.has(i.user_id))) throw new Error("Accounts and sign-in methods do not match.");
  return { users: users.length, identities: identities.length, withPassword: users.filter((u) => u.encrypted_password).length };
}

export async function download(token, fetcher = fetch) {
  let res;
  try {
    res = await fetcher(`https://api.supabase.com/v1/projects/${PROJECT}/database/query/read-only`, {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: QUERY }), signal: AbortSignal.timeout(60000), redirect: "error",
    });
  } catch { throw new Error("Could not reach Supabase. Check the internet connection."); }
  // The answer is never printed: it could hold account data.
  if (res.status === 401 || res.status === 403) throw new Error("Supabase refused the access token.");
  if (!res.ok) throw new Error(`Supabase answered with HTTP ${res.status}.`);
  const text = (await res.json())?.[0]?.data;
  if (typeof text !== "string") throw new Error("Supabase sent an unexpected answer.");
  return text;
}

/** "E:" -> "E", only when that drive is connected by USB. */
export function usbLetter(value, busOf = busType) {
  const letter = /^([a-z]):?[\\/]?$/i.exec(value ?? "")?.[1].toUpperCase();
  if (!letter) throw new Error("Write the USB drive letter, for example E:");
  if (busOf(letter) !== "USB") throw new Error(`${letter}: is not a USB drive that is plugged in.`);
  return letter;
}
function busType(letter) {
  try {
    return execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `(Get-Partition -DriveLetter ${letter} -ErrorAction Stop | Get-Disk).BusType`],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 30000 }).trim();
  } catch { return ""; }
}

/** Hidden typing. Works only in a real terminal, so a secret can never be piped in from a file. */
export function askHidden(label, { input = process.stdin, output = process.stdout } = {}) {
  if (!input.isTTY) return Promise.reject(new Error("Run this in your own terminal window: the secrets must be typed."));
  return new Promise((resolve, reject) => {
    let value = "";
    const finish = (done, result) => { input.off("data", onData); input.setRawMode(false); input.pause(); output.write("\n"); done(result); };
    const onData = (chunk) => {
      for (const c of chunk.toString("utf8").replace(/\x1b\[20[01]~/g, "")) {
        if (c === "\r" || c === "\n") return finish(resolve, value);
        if (c === "\x03") return finish(reject, new Error("Stopped. Nothing was saved."));
        if (c === "\x7f" || c === "\b") value = value.slice(0, -1);
        else if (c >= " ") value += c;
      }
    };
    output.write(`${label} (hidden while you type): `);
    input.setRawMode(true); input.on("data", onData); input.resume();
  });
}
async function newPassword(ask, log) {
  for (;;) {
    const first = await ask("New encryption password");
    const problem = passwordProblem(first);
    if (problem) { log(problem); continue; }
    if (await ask("The same password again") === first) return first;
    log("The two passwords are different. Try again.");
  }
}

/** Writes under a temporary name, reads it back, then gives it its real name. Never overwrites. */
function writeChecked(file, content) {
  if (fs.existsSync(file)) throw new Error(`${file} already exists.`);
  const partial = `${file}.partial`;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(partial, content, { flush: true });
    if (sha256(fs.readFileSync(partial)) !== sha256(content)) throw new Error("the saved file differs");
    fs.renameSync(partial, file);
  } catch (error) { fs.rmSync(partial, { force: true }); throw new Error(`Could not save ${file} (${error.code ?? error.message}).`); }
}

const practiceData = () => JSON.stringify({
  users: [1, 2, 3].map((n) => ({ id: `practice-${n}`, email: `practice${n}@example.test`, encrypted_password: "made-up" })),
  identities: [1, 2, 3].map((n) => ({ id: `practice-${n}`, user_id: `practice-${n}` })), users_count: 3, identities_count: 3 });

export async function run(args, { ask = askHidden, fetcher = fetch, busOf = busType, laptopDir = LAPTOP_DIR, usbRoot = (l) => `${l}:/`, log = console.log, now = new Date() } = {}) {
  const usbFile = (letter, name) => path.join(usbRoot(letter), "Focusly-accounts", name);
  const describe = (c) => `${c.users} accounts (${c.withPassword} with a password), ${c.identities} sign-in methods`;
  const [mode, a, b] = args;
  if (!laptopDir || (!PROJECT && fetcher === fetch)) throw new Error("scripts/backup.local.json is missing or incomplete (see backup-local.mjs).");
  if (mode === "--check") {
    const { header, text } = decrypt(fs.readFileSync(a, "utf8"), await ask("Encryption password"));
    log(`OK: ${describe(inspect(text))}. ${header.practice ? "PRACTICE FILE, not a real backup." : `Taken ${header.created_at}.`}`);
  } else if (mode === "--copy") {
    const letter = usbLetter(b, busOf), content = fs.readFileSync(a, "utf8");
    if (!content.startsWith(`{"format":"${FORMAT}"`)) throw new Error("This is not an accounts backup file.");
    writeChecked(usbFile(letter, path.basename(a)), content);
    log(`OK: copied to ${usbFile(letter, path.basename(a))}`);
  } else if (mode === "--export") {
    if (!/^d:[\\/]/i.test(b ?? "") || fs.existsSync(b)) throw new Error("Give the name of a new file on drive D:.");
    const { text } = decrypt(fs.readFileSync(a, "utf8"), await ask("Encryption password"));
    inspect(text); fs.writeFileSync(b, text, { flag: "wx" });
    log(`Written: ${b}\nWARNING: this file is NOT encrypted. Delete it as soon as the restore is finished.`);
  } else {
    const practice = mode === "--practice", letter = usbLetter(practice ? a : mode, busOf); // before any secret is typed
    if (practice) log("PRACTICE: made-up accounts, nothing is read from Supabase.");
    const token = practice ? "" : (await ask("Supabase access token")).trim();
    if (!practice && !token) throw new Error("No access token was typed.");
    const text = practice ? practiceData() : await download(token, fetcher), counts = inspect(text);
    log(`Received ${describe(counts)}.`);
    const password = await newPassword(ask, log);
    const about = { ...(practice ? { practice: true } : { project: PROJECT }), created_at: now.toISOString(), users: counts.users, identities: counts.identities };
    const content = encrypt(text, password, about);
    const name = `${practice ? "practice" : "accounts"}-${now.toISOString().slice(0, 16).replace("T", "-").replace(":", "")}.enc`;
    const laptop = path.join(laptopDir, name), usb = usbFile(letter, name);
    writeChecked(laptop, content);
    if (decrypt(fs.readFileSync(laptop, "utf8"), password).text !== text) throw new Error("The saved file does not open. Do not use it.");
    log(`OK: laptop copy opens again: ${laptop}`);
    try { writeChecked(usb, content); } catch (error) {
      throw new Error(`${error.message}\nThe laptop copy is good. Try the USB copy again:\n  node scripts/backup-accounts.mjs --copy "${laptop}" ${letter}:`);
    }
    if (decrypt(fs.readFileSync(usb, "utf8"), password).text !== text) throw new Error("The USB copy does not open. Do not use it.");
    log(`OK: USB copy opens again:    ${usb}`);
    log(practice ? "Practice finished. Both practice files can be deleted." : "Now delete the access token in Supabase. Eject the USB drive before you unplug it.");
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run(process.argv.slice(2)).catch((error) => { console.log(`\nSTOPPED: ${error.message}`); process.exitCode = 1; });
}
