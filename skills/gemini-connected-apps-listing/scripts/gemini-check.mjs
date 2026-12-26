#!/usr/bin/env node
// Google Connected Apps (Gemini) kit check and release verdict. Run from the repo root:
//   node scripts/gemini-check.mjs                check the kit and the server, say what to do in the console
//   node scripts/gemini-check.mjs --released N   record console Version N (just published) as what Google has
//   add --offline to skip the live checks (domain file, /mcp without a token)
// Kit: docs/store/gemini.md (one fenced block per console field). Record: docs/store/gemini-released.json.
// Google snapshots the tools when a version is created and freezes them once it is published:
// any tool change after that needs a new console version, and a breaking one can get the app disabled.
// Exit 1 when the kit has an error (a console rule broken, a field missing).
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { readTools, toolProblems } from "./mcp-tools.mjs";

const KIT = "docs/store/gemini.md";
const RECORD = "docs/store/gemini-released.json";
// developers.google.com/connected-apps/mcp/vertical-journeys ("more coming soon"): a guide, not a closed list.
const CATEGORIES = ["Music, podcasts & audiobooks", "Content creation", "Grocery & food delivery", "Real estate", "Local services & reservations", "Events & ticketing", "Productivity", "Business & customer relationship management (CRM)", "Small business finance"];
const offline = process.argv.includes("--offline");

const errors = [];
const warnings = [];
const tools = readTools();
if (!tools.length) errors.push("no registerTool(...) found in the repo");
warnings.push(...toolProblems(tools));

if (!existsSync(KIT)) {
	console.error(`${KIT} not found: write the kit first (templates/gemini.example.md of the skill).`);
	process.exit(1);
}
const md = readFileSync(KIT, "utf8");
const field = (label) =>
	md.match(new RegExp(`\\*\\*${label}\\*\\*[^\\n]*\\n+[ \\t]*\`\`\`[a-z]*\\n([\\s\\S]*?)\\n[ \\t]*\`\`\``))?.[1]?.trim();
const numbered = (label) => {
	const out = [];
	for (let i = 1; i <= 20; i++) {
		const v = field(`${label} ${i}`);
		if (v) out.push(v);
	}
	return out;
};
// Fields may carry locale tags: <en-US>…</en-US><pt-BR>…</pt-BR>. Check each language on its own.
const locales = (v) => {
	const tagged = [...(v ?? "").matchAll(/<([a-z]{2}-[A-Z]{2})>\s*([\s\S]*?)\s*<\/\1>/g)].map((m) => [m[1], m[2]]);
	return tagged.length ? tagged : [["", v ?? ""]];
};

const name = field("App name");
const description = field("Description");
const capabilities = numbered("Capability");
const prompts = numbered("Example prompt");
const category = field("Category");
const endpoint = field("MCP endpoint URL");
for (const [label, v] of [["App name", name], ["Description", description], ["Category", category], ["Terms of Service URL", field("Terms of Service URL")], ["Policy URL", field("Policy URL")], ["MCP endpoint URL", endpoint]])
	if (!v) errors.push(`${label} not found in ${KIT}`);
if (/\b(MCP|Plugin|Server)\b/.test(name ?? "")) warnings.push(`App name "${name}" adds MCP/Plugin/Server to the product name`);
if (category && !CATEGORIES.includes(category)) warnings.push(`category "${category}" is not in Google's published list (${CATEGORIES.join("; ")}); it can't be changed later, so check the console's list first`);

for (const [loc, text] of locales(description)) {
	const tag = loc ? ` (${loc})` : "";
	const words = text.split(/\s+/).filter(Boolean).length;
	if (words >= 30) errors.push(`Description${tag} is ${words} words (Google: under 30)`);
	if ((text.replace(/[.!?]\s*$/, "").match(/[.!?](\s|$)/g) ?? []).length) errors.push(`Description${tag} is more than one sentence`);
}
if (capabilities.length < 3) errors.push(`${capabilities.length} capabilities (Google: at least 3)`);
for (const [i, c] of capabilities.entries()) for (const [loc, text] of locales(c)) if (/^\s*(\d+[.)]|[-*•])\s/.test(text)) errors.push(`Capability ${i + 1}${loc ? ` (${loc})` : ""} starts with a number or bullet`);
if (prompts.length < 3) errors.push(`${prompts.length} example prompts (Google: at least 3)`);
if (name) {
	const at = `@${name}`;
	const en = prompts.map((p) => locales(p)[0][1]);
	const start = en.filter((p) => p.startsWith(at)).length;
	const mid = en.filter((p) => !p.startsWith(at) && p.includes(name)).length;
	if (start < 2) errors.push(`${start} example prompts start with ${at} (Google: at least 2)`);
	if (mid < 1) errors.push(`no example prompt mentions ${name} mid-sentence (Google: at least 1)`);
	for (const [i, p] of en.entries()) if (/^\s*\d+[.)]\s|["“”]/.test(p)) errors.push(`Example prompt ${i + 1} has numbering or quotation marks`);
}

// Google's server rules that the shared tool check doesn't cover.
if (tools.length > 20) warnings.push(`${tools.length} tools: Google flags servers "exposing dozens of tools" in review; drop helpers the model doesn't need`);
for (const t of tools) {
	if (!t.hints.includes("destructiveHint")) warnings.push(`${t.name}: no destructiveHint, which Google reads as true (a confirmation on every call)`);
	if (/\b(MUST|CRITICAL|IMPORTANT|NEVER|ALWAYS)\b/.test(t.description)) warnings.push(`${t.name}: imperative capitals in the description (Google's security guidelines flag "you MUST", "CRITICAL")`);
}
// Connected Apps policy, "Integration integrity".
for (const t of tools) {
	if (/^(list_tools|get_schema|get_tools|describe_tools|execute_command|invoke|invoke_dynamic_tool|call_tool|run_tool|dispatch)/.test(t.name))
		errors.push(`${t.name}: looks like dynamic tool discovery or a generic dispatcher (policy: every operation statically declared)`);
	if (t.values.readOnlyHint === false && t.values.destructiveHint === false)
		warnings.push(`${t.name} changes data with destructiveHint false: tick "User confirmation required" for it in the console (policy: human in the loop for state changes; only destructive tools are pre-selected)`);
}
const sources = [...new Set(tools.map((t) => t.file))];
for (const f of sources) if (/structuredContent/.test(readFileSync(f, "utf8"))) warnings.push(`${f} returns structuredContent, which Gemini doesn't read yet: put the data in a text content item too`);

// Live: the domain file and the endpoint (skip with --offline).
if (!offline && endpoint) {
	try {
		const origin = new URL(endpoint).origin;
		const r = await fetch(`${origin}/.well-known/google-connected-apps`, { redirect: "manual" });
		if (r.status === 200) {
			const body = await r.json().catch(() => null);
			if (!Array.isArray(body?.verification_tokens) || !body.verification_tokens.length) errors.push(`${origin}/.well-known/google-connected-apps is 200 but not {"verification_tokens":[...]}`);
		} else if (r.status >= 300 && r.status < 400) errors.push(`${origin}/.well-known/google-connected-apps redirects (Google wants 200, no redirect)`);
		else warnings.push(`${origin}/.well-known/google-connected-apps answers ${r.status}: fine until the console gives a token, then set it and deploy`);
		const m = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: "{}" });
		if (m.status !== 401) warnings.push(`${endpoint} without a token answers ${m.status} (expected 401 with OAuth)`);
	} catch (e) {
		warnings.push(`live checks failed: ${e.message} (run with --offline to skip)`);
	}
}

const kitHash = createHash("sha256").update(md.replace(/^Status:.*$/m, "")).digest("hex").slice(0, 16);
const now = { kit: kitHash, tools: Object.fromEntries(tools.map((t) => [t.name, t.hash])) };

const i = process.argv.indexOf("--released");
if (i >= 0) {
	const version = Number(process.argv[i + 1]);
	if (!Number.isInteger(version) || version < 1) {
		console.error("Give the console version just published: --released 1");
		process.exit(1);
	}
	if (errors.length) {
		console.error("Not recorded: fix the errors first.\n" + errors.map((e) => `  ✗ ${e}`).join("\n"));
		process.exit(1);
	}
	writeFileSync(RECORD, JSON.stringify({ released_at: new Date().toISOString(), version, ...now }, null, 2) + "\n");
	console.log(`Recorded ${RECORD}: Version ${version}, ${tools.length} tools. Commit it.`);
	process.exit(0);
}

const before = existsSync(RECORD) ? JSON.parse(readFileSync(RECORD, "utf8")) : null;
console.log(`Gemini connected app kit — ${tools.length} tools: ${tools.map((t) => t.name).join(", ")}\n`);
for (const e of errors) console.log(`  ✗ ${e}`);
for (const w of warnings) console.log(`  ! ${w}`);
console.log("");
if (!before) {
	console.log("Verdict: not published yet (no docs/store/gemini-released.json).");
	console.log("  Test in Developer Mode (gemini.google.com/devmode), then register in the Connected Console; after publishing run --released <version>.");
} else {
	const removed = Object.keys(before.tools).filter((n) => !(n in now.tools));
	const added = Object.keys(now.tools).filter((n) => !(n in before.tools));
	const changed = Object.keys(now.tools).filter((n) => n in before.tools && before.tools[n] !== now.tools[n]);
	if (removed.length)
		console.log(`Verdict: BREAKING for the published Version ${before.version}: ${removed.join(", ")} removed. Gemini still calls them; Google may disable the app. Keep them (or a separate endpoint for the old version) until Version ${before.version + 1} is published.`);
	if (added.length || changed.length || removed.length || before.kit !== kitHash) {
		const what = [added.length && `added ${added.join(", ")}`, changed.length && `changed ${changed.join(", ")}`, before.kit !== kitHash && "listing text changed"].filter(Boolean).join("; ");
		console.log(`Verdict: NEW VERSION NEEDED (${what}). Published apps are a snapshot: Connected Console → Edit and test → Version ${before.version + 1} → Re-sync tools → Send for review → Publish, then --released ${before.version + 1}.`);
		if (changed.length) console.log("  Changed tools: make sure input changes are additive (new optional fields only); a renamed or newly required field breaks the live version until then.");
	} else console.log(`Verdict: nothing to do — Version ${before.version} matches the server and the kit.`);
}
process.exit(errors.length ? 1 : 0);
