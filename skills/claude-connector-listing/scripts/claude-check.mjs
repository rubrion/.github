#!/usr/bin/env node
// Claude connectors directory kit check and release verdict. Run from the repo root:
//   node scripts/claude-check.mjs             check docs/store/claude.md against the server's tools
//   node scripts/claude-check.mjs --released  record the submitted listing + tools (docs/store/claude-released.json)
// Exit 1 on an error (a limit broken, the read/write tool lists don't match the server).
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { readTools, toolProblems } from "./mcp-tools.mjs";

const KIT = "docs/store/claude.md";
const RECORD = "docs/store/claude-released.json";
const md = readFileSync(KIT, "utf8");
const errors = [];
const warnings = [];
const tools = readTools();
const names = new Set(tools.map((t) => t.name));
if (!tools.length) errors.push("no registerTool(...) found in the repo");
warnings.push(...toolProblems(tools));

const field = (label) =>
	md.match(new RegExp(`\\*\\*${label}\\*\\*[^\\n]*\\n+[ \\t]*\`\`\`[a-z]*\\n([\\s\\S]*?)\\n[ \\t]*\`\`\``))?.[1]?.trim() ??
	md.match(new RegExp(`\\*\\*${label}\\*\\*[^\\n]*\\n?\\s*\`([^\`]+)\``))?.[1] ??
	md.match(new RegExp(`\\*\\*${label}\\*\\*[^:]*:\\s*\`([^\`]+)\``))?.[1];
const name = field("Server name") ?? field("Name");
const oneLiner = field("One-liner");
const description = field("Description");
const check = (label, v, max) => {
	if (!v) errors.push(`${label} not found in ${KIT}`);
	else if (v.length > max) errors.push(`${label} is ${v.length} chars (max ${max})`);
};
check("Server name", name, 100);
check("One-liner", oneLiner, 200);
check("Description", description, 2000);
if (/\b(MCP|Plugin|Server)\b/.test(name ?? "")) warnings.push(`Server name "${name}" adds MCP/Plugin/Server to the product name`);
if (/\b\d+\s+credits?\b|\bprice|R\$|US\$|\$\d/i.test(description ?? "")) warnings.push("Description mentions prices or credit costs (dropped from the ChatGPT listing; keep both directories alike)");

const list = (label) =>
	(md.match(new RegExp(`${label}(?: tools)?:\\s*([^.\\n]+)`))?.[1] ?? "")
		.split(",")
		.map((s) => s.trim().replace(/`/g, ""))
		.filter(Boolean);
const read = list("Read");
const write = list("Write");
const listed = new Set([...read, ...write]);
for (const n of listed) if (!names.has(n)) errors.push(`claude.md lists "${n}", which the server doesn't have`);
for (const n of names) if (!listed.has(n)) errors.push(`${n} is missing from claude.md's Read/Write tools`);
const count = md.match(/All (\d+) tools/)?.[1];
if (count && Number(count) !== names.size) errors.push(`claude.md says "All ${count} tools", the server has ${names.size}`);

const hash = createHash("sha256").update(md).digest("hex").slice(0, 16);
const now = { listing: hash, tools: Object.fromEntries(tools.map((t) => [t.name, t.hash])) };
if (process.argv.includes("--released")) {
	if (errors.length) {
		console.error("Not recorded: fix the errors first.\n" + errors.map((e) => `  ✗ ${e}`).join("\n"));
		process.exit(1);
	}
	writeFileSync(RECORD, JSON.stringify({ released_at: new Date().toISOString(), ...now }, null, 2) + "\n");
	console.log(`Recorded ${RECORD}. Commit it.`);
	process.exit(0);
}

console.log(`Claude connector kit — ${tools.length} tools: ${[...names].join(", ")}\n`);
for (const e of errors) console.log(`  ✗ ${e}`);
for (const w of warnings) console.log(`  ! ${w}`);
console.log("");
const before = existsSync(RECORD) ? JSON.parse(readFileSync(RECORD, "utf8")) : null;
if (!before) {
	console.log("Verdict: not submitted yet (no docs/store/claude-released.json). Follow the skill's portal steps; run with --released after submitting.");
} else {
	const listingChanged = before.listing !== hash;
	const added = Object.keys(now.tools).filter((n) => !(n in before.tools));
	const removed = Object.keys(before.tools).filter((n) => !(n in now.tools));
	if (listingChanged) console.log("Verdict: LISTING CHANGED — update the fields in the portal (claude.ai/directory/manage → the connector → Edit).");
	if (added.length || removed.length) console.log(`Tools ${added.length ? `added: ${added.join(", ")} ` : ""}${removed.length ? `removed: ${removed.join(", ")}` : ""}— the portal syncs tools from the server; make sure the Use cases field lists them.`);
	if (!listingChanged && !added.length && !removed.length) console.log("Verdict: nothing to change in the portal — tools sync from the server.");
}
process.exit(errors.length ? 1 : 0);
