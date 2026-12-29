import fs from "node:fs";

/**
 * Where backups live on this computer. Kept in scripts/backup.local.json, which is never committed or deployed:
 *   { "project": "<project ref>", "envFile": "<file with the key>", "backupRoot": "<folder>", "accountsDir": "<folder>" }
 * Without that file every value is empty and a backup refuses to start.
 */
export function readLocal(file = new URL("./backup.local.json", import.meta.url)) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch (error) { if (error.code === "ENOENT") return {}; throw error; }
}
export const LOCAL = readLocal();
