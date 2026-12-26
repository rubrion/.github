// Reads the MCP server's tools from the repo's own source (every
// `registerTool("name", { ... })` in a git-tracked .ts/.js file), so the store
// checks compare the kit with what the server really exposes. Shared by
// chatgpt-check.mjs, claude-check.mjs and gemini-check.mjs; copy it next to them.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export function readTools(root = ".") {
	const files = execFileSync("git", ["ls-files", "*.ts", "*.js", "*.mjs"], { cwd: root, encoding: "utf8" })
		.split("\n")
		// Not these checks themselves: their comments show the registerTool pattern.
		.filter((f) => f && !f.includes("node_modules") && !f.startsWith("docs/") && !/(^|\/)(mcp-tools|chatgpt-check|claude-check|gemini-check)\.mjs$/.test(f));
	const tools = [];
	for (const file of files) {
		const src = readFileSync(`${root}/${file}`, "utf8");
		if (!src.includes("registerTool(")) continue;
		const parts = src.split(/registerTool\(\s*/).slice(1);
		for (const part of parts) {
			const name = part.match(/^["'`]([A-Za-z0-9_-]+)["'`]/)?.[1];
			if (!name) continue;
			// The tool's config: the options object after the name, to its matching brace.
			const block = optionsObject(part);
			const description = (block.match(/description:\s*([\s\S]*?),\n\s*(inputSchema|annotations|outputSchema|_meta)\s*:/)?.[1] ?? "")
				.replace(/["'`]\s*\+\s*\n?\s*["'`]/g, "")
				.replace(/^["'`]|["'`]$/g, "");
			tools.push({
				name,
				file,
				title: /\btitle:\s*["'`]/.test(block),
				hints: ["readOnlyHint", "destructiveHint", "openWorldHint"].filter((h) => annotationsText(block, src).includes(h)),
				// Hint values (true/false; undefined when not set), for checks that care which way they point.
				values: Object.fromEntries(["readOnlyHint", "destructiveHint", "openWorldHint"].map((h) => [h, { true: true, false: false }[annotationsText(block, src).match(new RegExp(`${h}:\\s*(true|false)`))?.[1]]])),
				description,
				hash: createHash("sha256").update(block.replace(/\s+/g, " ")).digest("hex").slice(0, 16),
			});
		}
	}
	return tools.sort((a, b) => a.name.localeCompare(b.name));
}

/** The `{ ... }` that follows the tool name, to its matching brace (strings and comments skipped). */
function optionsObject(part) {
	const start = part.indexOf("{");
	if (start < 0) return part.slice(0, 400);
	let depth = 0;
	let quote = null;
	for (let i = start; i < part.length; i++) {
		const c = part[i];
		if (quote) {
			if (c === "\\") i++;
			else if (c === quote) quote = null;
			continue;
		}
		if (c === '"' || c === "'" || c === "`") quote = c;
		else if (c === "/" && part[i + 1] === "/") i = part.indexOf("\n", i) === -1 ? part.length : part.indexOf("\n", i);
		else if (c === "{") depth++;
		else if (c === "}" && --depth === 0) return part.slice(start, i + 1);
	}
	return part.slice(start);
}

/** The annotations a tool sets, inline or through a shared constant (`annotations: READ`, `{ ...CHANGE, openWorldHint: true }`). */
function annotationsText(block, src, depth = 0) {
	let text = block;
	const named = [...block.matchAll(/annotations:\s*([A-Z_][A-Za-z0-9_]*)\b/g), ...block.matchAll(/\.\.\.([A-Z_][A-Za-z0-9_]*)\b/g)].map((m) => m[1]);
	for (const id of named) {
		const def = src.match(new RegExp(`const\\s+${id}\\s*=\\s*(\\{[^}]*\\})`))?.[1];
		if (def) text += depth < 3 ? annotationsText(def, src, depth + 1) : def;
	}
	return text;
}

/** Problems reviewers flag on any directory: missing title/hints, descriptions that steer the model, prices. */
export function toolProblems(tools) {
	const names = tools.map((t) => t.name);
	const out = [];
	for (const t of tools) {
		if (!t.title) out.push(`${t.name}: no title`);
		const missing = ["readOnlyHint", "destructiveHint", "openWorldHint"].filter((h) => !t.hints.includes(h));
		if (missing.length) out.push(`${t.name}: missing ${missing.join(", ")}`);
		const other = names.find((n) => n !== t.name && new RegExp(`\\b(call|use|run|then)\\s+(the\\s+)?\`?${n}\\b`, "i").test(t.description));
		if (other) out.push(`${t.name}: description tells the model to call ${other} (move it to the server instructions)`);
		else {
			// Claude's compliance box: no instructions about other tools at all. Provenance ("an id from x") is fine.
			const named = names.filter((n) => n !== t.name && new RegExp(`\\b${n}\\b`).test(t.description) && !new RegExp(`\\b(from|by|of)\\s+(the\\s+)?\`?${n}\\b`, "i").test(t.description));
			if (named.length) out.push(`${t.name}: description names ${named.join(", ")} beyond "from <tool>" (Claude's directory forbids instructions about other tools; move it to the server instructions)`);
		}
		if (/\b\d+\s+credits?\b|R\$\s?\d|US\$|\$\d|€\s?\d/i.test(t.description)) out.push(`${t.name}: description states a price or credit cost`);
	}
	return out;
}
