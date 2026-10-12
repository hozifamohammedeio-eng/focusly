import { readFile, readdir, mkdir, copyFile, writeFile, access } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const source = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const mode = process.argv[2] ?? "all";
if (!["baseline", "all", "upgrade"].includes(mode)) throw new Error("Use baseline, all or upgrade.");
const target = resolve(source, mode === "all" ? "../work-cache/living-city-qa" : "../work-cache/living-city-upgrade-qa");
const project = mode === "all" ? "focusly-living-city-qa" : "focusly-living-city-upgrade-qa";
const portPrefix = mode === "all" ? "553" : "563";
const pending = new Set(["20261009200746_city_construction_3d.sql", "20261010103000_study_continuity.sql", "20261010104312_living_city_memory.sql"]);
const exists = async p => { try { await access(p); return true; } catch { return false; } };
const hash = data => createHash("sha256").update(data).digest("hex");
await mkdir(resolve(target, "supabase/migrations"), { recursive: true });
const configPath = resolve(target, "supabase/config.toml");
if (await exists(resolve(target, "supabase/.temp/project-ref"))) throw new Error("Refusing a linked QA directory.");
if (await exists(configPath)) {
 if ((await readFile(configPath, "utf8")).match(/^project_id\s*=\s*"([^"]+)"$/m)?.[1] !== project) throw new Error("Unexpected existing QA project; nothing overwritten.");
} else {
 let config = await readFile(resolve(source, "supabase/config.toml"), "utf8");
 config = config.replace(/^project_id\s*=.*$/m, ()=>`project_id = "${project}"`)
  .replace(/^(\s*(?:shadow_)?port\s*=\s*)543(\d{2})$/gm, (_, prefix, suffix) => `${prefix}${portPrefix}${suffix}`)
  .replace(/^(site_url\s*=).*$/m, '$1 "http://127.0.0.1:3000"')
  .replace(/^additional_redirect_urls\s*=.*$/m, 'additional_redirect_urls = ["http://127.0.0.1:3000/auth/confirm", "http://127.0.0.1:3000/auth/callback", "http://127.0.0.1:3000/auth/callback?flow=recovery"]')
  .replace(/(\[db.seed\][\s\S]*?)enabled\s*=\s*true/, '$1enabled = false');
 await writeFile(configPath, config);
}
const manifest = [];
for (const name of (await readdir(resolve(source, "supabase/migrations"))).filter(p => p.endsWith(".sql")).sort()) {
 const destination = resolve(target, "supabase/migrations", name);
 if (mode === "baseline" && pending.has(name)) {
  if (await exists(destination)) throw new Error("Baseline cannot remove already prepared migrations. Use all; never reset.");
  continue;
 }
 const original = await readFile(resolve(source, "supabase/migrations", name));
 if (await exists(destination)) {
  if (hash(await readFile(destination)) !== hash(original)) throw new Error(`Existing QA migration differs: ${name}. Nothing overwritten.`);
 } else await copyFile(resolve(source, "supabase/migrations", name), destination);
 manifest.push({ name, sha256: hash(original) });
}
await mkdir(resolve(target, "supabase/templates"), { recursive: true });
for (const name of ["confirmation.html", "recovery.html"]) {
 const destination=resolve(target,"supabase/templates",name), original=await readFile(resolve(source,"supabase/templates",name));
 if (await exists(destination)) { if(hash(await readFile(destination))!==hash(original))throw new Error("Existing QA template differs; nothing overwritten."); }
 else await copyFile(resolve(source,"supabase/templates",name),destination);
}
const securityPatches = [];
await mkdir(resolve(target, "supabase/reconciliation"), {recursive:true});
for (const name of ["20261002101000_secure_push_subscription_claim.sql", "20261002102000_validate_push_endpoint.sql"]) {
 const original=await readFile(resolve(source,"supabase/reconciliation",name));
 const destination=resolve(target,"supabase/reconciliation",name);
 if (await exists(destination)) {if(hash(await readFile(destination))!==hash(original))throw new Error("Existing QA security patch differs; nothing overwritten.");}
 else await copyFile(resolve(source,"supabase/reconciliation",name),destination);
 securityPatches.push({name,sha256:hash(original)});
}
await writeFile(resolve(target, "migration-manifest.json"), JSON.stringify({ mode, migrations: manifest, postMigrationSecurityPatches: securityPatches }, null, 2)+"\n");
console.log(`Prepared ${manifest.length} migrations (${mode}) in ${target}`);
console.log(`Unlinked localhost-only project; API ${portPrefix}21, DB ${portPrefix}22, Studio ${portPrefix}23, Mail ${portPrefix}24. No database command executed, no env/secrets copied.`);