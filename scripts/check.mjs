/**
 * Meditips project checks.
 *
 * The repository has no build step, so this script validates the things that
 * actually break this static-site + serverless-API app:
 *
 *   1. every local link/asset referenced from HTML exists
 *   2. no duplicate element ids inside a page
 *   3. every JS file parses as an ES module
 *   4. every `document.getElementById("x")` target exists somewhere in the UI
 *   5. every API handler exports a default function
 *   6. CSS files have balanced braces
 *   7. HTML tags nest and close in the right order
 *
 * Usage: node scripts/check.mjs  (also wired as `npm test`)
 */

import { readdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const VOID_ELEMENTS = new Set([
    "area", "base", "br", "col", "embed", "hr", "img", "input", "link",
    "meta", "param", "source", "track", "wbr",
]);

const failures = [];
const warnings = [];

/** @param {string} dir @param {string[]} [acc] @returns {Promise<string[]>} */
async function walk(dir, acc = []) {
    const entries = await readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
        if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) await walk(full, acc);
        else acc.push(full);
    }

    return acc;
}

const files = await walk(root);
const htmlFiles = files.filter((file) => file.endsWith(".html"));
const jsFiles = files.filter((file) => file.endsWith(".js"));
const cssFiles = files.filter((file) => file.endsWith(".css"));
const apiFiles = jsFiles.filter(
    (file) => path.basename(path.dirname(file)) === "api"
);

// ---------------------------------------------------------------
// 1 + 2: HTML structure
// ---------------------------------------------------------------

/** @param {string} html */
function localReferences(html) {
    const refs = [];
    const pattern = /(?:href|src)\s*=\s*"([^"]+)"/g;
    let match;

    while ((match = pattern.exec(html))) {
        const value = match[1];
        if (
            value.startsWith("http") ||
            value.startsWith("//") ||
            value.startsWith("#") ||
            value.startsWith("mailto:") ||
            value.startsWith("data:") ||
            value.startsWith("tel:")
        ) {
            continue;
        }
        refs.push(value.split("#")[0].split("?")[0]);
    }

    return refs.filter(Boolean);
}

/** @param {string} html */
function duplicateIds(html) {
    const seen = new Set();
    const duplicates = new Set();
    const pattern = /id\s*=\s*"([^"]+)"/g;
    let match;

    while ((match = pattern.exec(html))) {
        if (seen.has(match[1])) duplicates.add(match[1]);
        seen.add(match[1]);
    }

    return [...duplicates];
}

for (const file of htmlFiles) {
    const html = await readFile(file, "utf8");
    const relative = path.relative(root, file);

    for (const ref of localReferences(html)) {
        const target = path.resolve(path.dirname(file), ref);
        if (!existsSync(target)) {
            failures.push(`${relative}: broken local reference "${ref}"`);
        }
    }

    for (const id of duplicateIds(html)) {
        failures.push(`${relative}: duplicate element id "${id}"`);
    }

    if (!/<meta[^>]+name="viewport"/.test(html)) {
        failures.push(`${relative}: missing viewport meta tag`);
    }

    if (!/<title>[^<]+<\/title>/.test(html)) {
        failures.push(`${relative}: missing <title>`);
    }

    for (const problem of tagBalance(html)) {
        failures.push(`${relative}: ${problem}`);
    }
}

/**
 * Very small HTML structure check: tags must nest properly and close in the
 * right order (catches duplicated/stray closing tags such as extra </head>).
 * @param {string} html
 * @returns {string[]}
 */
function tagBalance(html) {
    const problems = [];
    const stack = [];
    const pattern = /<\/?([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*?(\/?)>/g;

    // Ignore markup inside script/style bodies.
    const cleaned = html
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "<script></script>")
        .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "<style></style>");

    let match;

    while ((match = pattern.exec(cleaned))) {
        const [full, rawName, selfClosing] = match;
        const name = rawName.toLowerCase();

        if (full.startsWith("</")) {
            const open = stack.pop();

            if (open === undefined) {
                problems.push(`stray closing tag </${name}>`);
            } else if (open !== name) {
                problems.push(`mismatched closing tag </${name}>, expected </${open}>`);
            }
        } else if (!selfClosing && !VOID_ELEMENTS.has(name)) {
            stack.push(name);
        }
    }

    for (const unclosed of stack) {
        problems.push(`unclosed tag <${unclosed}>`);
    }

    return problems;
}

// ---------------------------------------------------------------
// 3: JavaScript parses as ESM
// ---------------------------------------------------------------

for (const file of jsFiles) {
    const relative = path.relative(root, file);
    try {
        execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
    } catch (error) {
        failures.push(`${relative}: syntax error\n${String(error.stderr || error.message)}`);
    }
}

// ---------------------------------------------------------------
// 4: getElementById targets exist somewhere
// ---------------------------------------------------------------

const htmlIds = new Set();
for (const file of htmlFiles) {
    const html = await readFile(file, "utf8");
    for (const match of html.matchAll(/id\s*=\s*"([^"]+)"/g)) {
        htmlIds.add(match[1]);
    }
}

// ids that scripts create at runtime
const runtimeIds = new Set([
    "appToast",
    "appModal",
    "markReadBtn",
    "rateLaterBtn",
    "changeLangBtn",
    "autoSpeakToggle",
    "retryFavorites",
    "clearFiltersBtn",
    "retryHistory",
    "loadMoreBtn",
]);

for (const file of jsFiles) {
    const source = await readFile(file, "utf8");
    const relative = path.relative(root, file);

    for (const match of source.matchAll(/getElementById\(\s*"([^"]+)"\s*\)/g)) {
        const id = match[1];
        if (!htmlIds.has(id) && !runtimeIds.has(id)) {
            failures.push(`${relative}: getElementById("${id}") has no matching element`);
        }
    }
}

// ---------------------------------------------------------------
// 5: API handlers
// ---------------------------------------------------------------

for (const file of apiFiles) {
    const source = await readFile(file, "utf8");
    const relative = path.relative(root, file);

    if (!/export\s+default\s+(async\s+)?function/.test(source)) {
        failures.push(`${relative}: missing default-exported handler function`);
    }
}

// ---------------------------------------------------------------
// 6: CSS balance
// ---------------------------------------------------------------

for (const file of cssFiles) {
    const css = await readFile(file, "utf8");
    const relative = path.relative(root, file);
    const open = (css.match(/{/g) || []).length;
    const close = (css.match(/}/g) || []).length;

    if (open !== close) {
        failures.push(`${relative}: unbalanced braces (${open} open, ${close} close)`);
    }
}

// ---------------------------------------------------------------
// Report
// ---------------------------------------------------------------

console.log(
    `Checked ${htmlFiles.length} pages, ${jsFiles.length} scripts, ${cssFiles.length} stylesheets.`
);

for (const warning of warnings) console.warn(`warn  ${warning}`);

if (failures.length === 0) {
    console.log("All checks passed.");
} else {
    console.error(`\n${failures.length} check(s) failed:\n`);
    for (const failure of failures) console.error(`  ✗ ${failure}`);
    process.exitCode = 1;
}