#!/usr/bin/env node
// ChatGPT plugin kit check and release verdict. Run from the repo root:
//   node scripts/chatgpt-check.mjs             check the kit, say what (if anything) to upload
//   node scripts/chatgpt-check.mjs --released  record the current kit + tools as what OpenAI has
// Kit: docs/store/chatgpt/{plugin.json,mcp.json,assets/}. Record: docs/store/chatgpt-released.json.
// Exit 1 when the kit has an error (a test case names a missing tool, a limit is broken).
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { readTools, toolProblems } from "./mcp-tools.mjs";

const KIT = "docs/store/chatgpt";
const RECORD = "docs/store/chatgpt-released.json";
const CATEGORIES = ["Productivity", "Creativity", "Developer Tools", "Business & Operations", "Data & Analytics", "Communication", "Education & Research", "Security", "Finance", "Healthcare", "Travel", "Entertainment", "Other"];

const errors = [];
const warnings = [];
const tools = readTools();
const names = new Set(tools.map((t) => t.name));
if (!tools.length) errors.push("no registerTool(...) found in the repo");
warnings.push(...toolProblems(tools));

const plugin = JSON.parse(readFileSync(`${KIT}/plugin.json`, "utf8"));
JSON.parse(readFileSync(`${KIT}/mcp.json`, "utf8"));
const oa = plugin.extensions?.["com.openai"] ?? {};
const ui = oa.interface ?? {};
const review = oa.review ?? {};

const limit = (label, value, max) => {
	if (typeof value !== "string" || !value.trim()) errors.push(`${label} is empty`);
	else if (value.length > max) errors.push(`${label} is ${value.length} chars (max ${max})`);
};
limit("displayName", ui.displayName, 30);
limit("shortDescription", ui.shortDescription, 30);
limit("longDescription", ui.longDescription, 4000);
if (!CATEGORIES.includes(ui.category)) errors.push(`category "${ui.category}" is not one of OpenAI's: ${CATEGORIES.join(", ")}`);
if (/\b(MCP|Plugin|Server)\b/.test(ui.displayName ?? "")) warnings.push(`displayName "${ui.displayName}" adds MCP/Plugin/Server to the product name`);
for (const [i, p] of (ui.defaultPrompt ?? []).entries()) if (p.length > 128) errors.push(`defaultPrompt ${i + 1} is ${p.length} chars (max 128)`);
if ((ui.defaultPrompt ?? []).length > 3) errors.push("more than 3 defaultPrompt");
if (/\b\d+\s+credits?\b|\bprice|R\$|US\$|\$\d|\bper month\b|\bsubscription\b/i.test(ui.longDescription ?? ""))
	warnings.push("longDescription mentions prices or credit costs (OpenAI asked to drop pricing and offers from it)");

const positive = review.test_cases?.positive ?? [];
const negative = review.test_cases?.negative ?? [];
if (positive.length !== 5) errors.push(`${positive.length} positive test cases (OpenAI wants 5)`);
if (negative.length !== 3) errors.push(`${negative.length} negative test cases (OpenAI wants 3)`);
const covered = new Set();
for (const [i, c] of positive.entries()) {
	if (typeof c.tools_triggered !== "string") {
		errors.push(`positive test case ${i + 1}: tools_triggered must be a string ("a, b"), not ${Array.isArray(c.tools_triggered) ? "an array" : typeof c.tools_triggered}`);
		continue;
	}
	for (const n of c.tools_triggered.split(",").map((s) => s.trim()).filter(Boolean)) {
		if (!names.has(n)) errors.push(`positive test case ${i + 1} names "${n}", which the server doesn't have`);
		covered.add(n);
	}
}
const untested = [...names].filter((n) => !covered.has(n));
if (!review.demo_recording_url || /TODO/.test(review.demo_recording_url)) errors.push("demo_recording_url is missing (required)");

// What OpenAI has: the kit as uploaded, and the tools as last scanned.
const kitHash = (() => {
	const h = createHash("sha256");
	for (const f of ["plugin.json", "mcp.json"]) h.update(readFileSync(`${KIT}/${f}`));
	if (existsSync(`${KIT}/assets`)) for (const f of readdirSync(`${KIT}/assets`).sort()) h.update(f).update(readFileSync(`${KIT}/assets/${f}`));
	return h.digest("hex").slice(0, 16);
})();
const now = { version: plugin.version, kit: kitHash, tools: Object.fromEntries(tools.map((t) => [t.name, t.hash])) };

if (process.argv.includes("--released")) {
	if (errors.length) {
		console.error("Not recorded: fix the errors first.\n" + errors.map((e) => `  ✗ ${e}`).join("\n"));
		process.exit(1);
	}
	writeFileSync(RECORD, JSON.stringify({ released_at: new Date().toISOString(), ...now }, null, 2) + "\n");
	console.log(`Recorded ${RECORD}: kit ${kitHash}, ${tools.length} tools. Commit it.`);
	process.exit(0);
}

const before = existsSync(RECORD) ? JSON.parse(readFileSync(RECORD, "utf8")) : null;
// The dashboard keys versions by plugin.json "version": a changed kit under the same number doesn't become a new version.
const newer = (a, b) => {
	const [x, y] = [a, b].map((v) => String(v ?? "0").split(".").map(Number));
	for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
	return false;
};
if (before && before.kit !== kitHash && !newer(plugin.version, before.version))
	errors.push(`plugin.json "version" is ${plugin.version}, not above the released ${before.version ?? "(unrecorded)"}: bump it, or the upload won't be a new version`);
const added = before ? Object.keys(now.tools).filter((n) => !(n in before.tools)) : [];
const removed = before ? Object.keys(before.tools).filter((n) => !(n in now.tools)) : [];
const changed = before ? Object.keys(now.tools).filter((n) => n in before.tools && before.tools[n] !== now.tools[n]) : [];

console.log(`ChatGPT plugin kit — ${tools.length} tools: ${[...names].join(", ")}\n`);
for (const e of errors) console.log(`  ✗ ${e}`);
for (const w of warnings) console.log(`  ! ${w}`);
if (untested.length) console.log(`  · no test case uses: ${untested.join(", ")} (fine, but a new feature deserves one)`);
console.log("");

if (!before) {
	console.log("Verdict: no record of a release yet (docs/store/chatgpt-released.json).");
	console.log("  First submission: follow the skill's dashboard steps, then run with --released.");
	console.log("  Already submitted before this record existed: make sure plugin.json \"version\" is above the approved one");
	console.log("  (the dashboard's version picker shows it) before uploading, then run with --released.");
} else {
	const kitChanged = before.kit !== kitHash;
	if (kitChanged) console.log(`Verdict: NEW ZIP NEEDED — plugin.json, mcp.json or icons changed since the last upload (${before.version} → ${plugin.version}).`);
	if (added.length || removed.length) {
		console.log(`${kitChanged ? "Also" : "Verdict"}: tools ${added.length ? `added (${added.join(", ")})` : ""}${added.length && removed.length ? ", " : ""}${removed.length ? `removed (${removed.join(", ")})` : ""}.`);
		console.log("  They reach ChatGPT with the next daily scan (check Findings). Describe them in longDescription and a test case,");
		console.log("  write release notes, then upload a new ZIP so the listing matches what the server does.");
	} else if (changed.length) {
		console.log(`${kitChanged ? "Also" : "Verdict"}: tools changed (${changed.join(", ")}). Nothing to upload for that: OpenAI's daily scan picks it up; check Findings afterwards.`);
	}
	if (!kitChanged && !added.length && !removed.length && !changed.length) console.log("Verdict: nothing to upload — the dashboard has this kit and these tools.");
}
process.exit(errors.length ? 1 : 0);
