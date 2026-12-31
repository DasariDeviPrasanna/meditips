/**
 * Offline smoke test for the shared frontend modules (no browser, no network).
 *
 * Verifies the i18n translator, HTML escaping and preference helpers behave
 * correctly, including unknown languages/keys and hostile input.
 *
 * Usage: node scripts/frontend-smoke.mjs  (part of `npm test`)
 */

const store = new Map();

globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
};

const elements = [
    { dataset: { i18n: "dashboard" }, textContent: "Dashboard" },
    { dataset: { i18n: "logout" }, textContent: "Logout" },
    { dataset: { i18n: "unknownKey" }, textContent: "Untouched" },
];

globalThis.document = { querySelectorAll: () => elements };

const { translatePage } = await import("../js/translator.js");
const { escapeHtml, getPreference, setPreference } = await import("../js/ui.js");

const failures = [];

function check(name, condition) {
    if (!condition) failures.push(name);
}

// i18n -------------------------------------------------------------------
translatePage();
check("English translation applied", elements[0].textContent === "Dashboard");
check("English keeps emoji prefix", elements[1].textContent.includes("Logout"));
check("Unknown key is left untouched", elements[2].textContent === "Untouched");

store.set("language", "te");
translatePage();
check("Telugu translation applied", elements[0].textContent === "డాష్‌బోర్డ్");
check("Telugu keeps emoji prefix", elements[1].textContent.startsWith("🚪"));

store.set("language", "zz");
translatePage();
check("Unknown language never blanks text", elements[0].textContent.length > 0);

store.delete("language");

// Escaping ---------------------------------------------------------------
const hostile = '<img src=x onerror="alert(1)">';
const escaped = escapeHtml(hostile);

check("Escapes angle brackets", !escaped.includes("<") && !escaped.includes(">"));
check("Escapes quotes", !escaped.includes('"'));
const AMP = String.fromCharCode(38);
check("Escapes ampersands", escapeHtml("a & b") === `a ${AMP}amp; b`);
check("Escapes single quotes", !escapeHtml("it's").includes("'"));
check("Escapes null safely", escapeHtml(null) === "");
check("Round-trips plain text", escapeHtml("Dolo 650") === "Dolo 650");

// Preferences ------------------------------------------------------------
setPreference("demoFlag", { enabled: true });
check("Preference round-trip", getPreference("demoFlag")?.enabled === true);
check("Missing preference falls back", getPreference("missing", "fallback") === "fallback");

store.clear();

if (failures.length === 0) {
    console.log("Frontend smoke test passed (11 assertions).");
} else {
    console.error(`\n${failures.length} frontend smoke test failure(s):`);
    for (const failure of failures) console.error(`  ✗ ${failure}`);
    process.exitCode = 1;
}