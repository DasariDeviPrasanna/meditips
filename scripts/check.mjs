// Offline structural checks for the MediTips frontend + API layer.
// No network, no secrets. Run with `node scripts/check.mjs` or `npm test`.
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0;
const fail = (msg) => { failures++; console.error("  FAIL  " + msg); };
const ok = (msg) => console.log("  ok    " + msg);

console.log("MediTips static checks");

// 1) HTML: local refs must exist, core tags balanced
console.log("  Checking HTML pages...");
const htmlFiles = [
  "index.html",
  ...readdirSync(join(root, "pages")).filter((f) => f.endsWith(".html")).map((f) => join("pages", f)),
];
for (const rel of htmlFiles) {
  const abs = join(root, rel);
  if (!existsSync(abs)) { fail(`${rel} missing`); continue; }
  const html = readFileSync(abs, "utf8");
  const base = join(root, dirname(rel));
  for (const m of html.matchAll(/(?:src|href)="(\.\.?\/[^"#]+)"/g)) {
    const p = m[1];
    const target = resolve(base, p);
    if (!target.startsWith(root + "/")) { fail(`${rel}: path escapes repo root: ${p}`); continue; }
    if (!existsSync(target)) fail(`${rel}: missing local ref ${p}`);
  }
  for (const tag of ["html", "head", "body", "nav", "section", "footer", "main"]) {
    const open = (html.match(new RegExp(`<${tag}\\b`, "g")) || []).length;
    const close = (html.match(new RegExp(`</${tag}>`, "g")) || []).length;
    if (open !== close) fail(`${rel}: <${tag}> opened ${open}×, closed ${close}×`);
  }
}
ok(`checked ${htmlFiles.length} HTML pages`);

// 2) JS: syntax check each module, flag empty files
console.log("  Checking JS modules...");
const jsFiles = readdirSync(join(root, "js")).filter((f) => f.endsWith(".js"));
for (const f of jsFiles) {
  const abs = join(root, "js", f);
  if (statSync(abs).size === 0) { fail(`js/${f} is empty (dead code)`); continue; }
  const r = spawnSync(process.execPath, ["--check", abs], { encoding: "utf8" });
  if (r.status !== 0) {
    const msg = (r.stderr || r.stdout || "").trim().split("\n").find((l) => l.includes("SyntaxError")) || "syntax error";
    fail(`js/${f}: ${msg}`);
  }
}
ok(`checked ${jsFiles.length} JS modules`);

// 3) API: must export default handler
console.log("  Checking API handlers...");
for (const f of readdirSync(join(root, "api")).filter((f) => f.endsWith(".js"))) {
  const src = readFileSync(join(root, "api", f), "utf8");
  if (!src.includes("export default")) fail(`api/${f} does not export default`);
  else ok(`api/${f} exports default handler`);
}

if (failures === 0) console.log("\nAll static checks passed.");
else { console.log(`\n${failures} check(s) FAILED.`); process.exit(1); }