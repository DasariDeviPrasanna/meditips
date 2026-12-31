// Offline smoke test for the API handlers' validation/method logic.
// Never calls external providers (no network, no secrets).
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
let failures = 0;
const fail = (m) => { failures++; console.error("  FAIL  " + m); };
const ok = (m) => console.log("  ok    " + m);

console.log("MediTips API smoke tests");

// Make a tiny response stub
const stubRes = (statusVal = 200) => {
  let status = statusVal;
  return {
    status(s) { status = s; return this; },
    json(body) { this._status = status; this._body = body; return this; },
  };
};

// Import each API handler via a temp CommonJS-free wrapper using node's --experimental-vm? Keep simple:
// We require the module as ESM through dynamic import of the source path.
async function loadHandler(file) {
  const abs = join(root, file);
  const url = new URL("file://" + abs).href;
  const mod = await import(url + "?t=" + Date.now());
  return mod.default;
}

// scan: must reject non-POST and empty body without calling upstream
{
  const handler = await loadHandler("api/scan.js");

  let res = stubRes();
  await handler({ method: "GET" }, res);
  if (res._status === 405) ok("scan rejects GET with 405");
  else fail(`scan expected 405, got ${res._status}`);

  res = stubRes();
  await handler({ method: "POST", body: {} }, res);
  if (res._status === 400) ok("scan rejects empty body with 400");
  else fail(`scan expected 400, got ${res._status}`);
}

// medicineinfo: must reject non-POST and missing medicineName
{
  const handler = await loadHandler("api/medicineinfo.js");

  let res = stubRes();
  await handler({ method: "GET" }, res);
  if (res._status === 405) ok("medicineinfo rejects GET with 405");
  else fail(`medicineinfo expected 405, got ${res._status}`);

  res = stubRes();
  await handler({ method: "POST", body: {} }, res);
  if (res._status === 400) ok("medicineinfo rejects missing name with 400");
  else fail(`medicineinfo expected 400, got ${res._status}`);
}

// chatbot: must reject non-POST and missing fields
{
  const handler = await loadHandler("api/chatbot.js");

  let res = stubRes();
  await handler({ method: "PUT" }, res);
  if (res._status === 405) ok("chatbot rejects PUT with 405");
  else fail(`chatbot expected 405, got ${res._status}`);

  res = stubRes();
  await handler({ method: "POST", body: { userMessage: "", medicineName: "" } }, res);
  if (res._status === 400) ok("chatbot rejects missing fields with 400");
  else fail(`chatbot expected 400, got ${res._status}`);
}

// test: must be GET-only and report configured keys
{
  const handler = await loadHandler("api/test.js");

  let res = stubRes();
  await handler({ method: "POST" }, res);
  if (res._status === 405) ok("test rejects POST with 405");
  else fail(`test expected 405, got ${res._status}`);

  res = stubRes();
  await handler({ method: "GET" }, res);
  if (res._status === 200 && res._body && res._body.status === "ok") ok("test GET returns health status");
  else fail("test GET did not return a health status");
}

if (failures === 0) console.log("\nAll API smoke tests passed.");
else { console.log(`\n${failures} smoke test(s) FAILED.`); process.exit(1); }