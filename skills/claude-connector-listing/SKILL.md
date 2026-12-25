---
name: claude-connector-listing
description: Get an app's remote MCP server into Anthropic's Claude connectors directory (claude.ai/directory/manage) and keep the listing in step with the server. First listing - audits the server for Anthropic's review (tool titles and hints, descriptions, OAuth with DCR + PKCE, privacy policy), prepares the reviewer account, writes `docs/store/claude.md` (every portal field, paste-ready) and the 512 px icon, has the person test the server as a custom connector, then walks them through the portal. Release - after any MCP change, runs `scripts/claude-check.mjs` to say whether the portal fields need editing (tools sync from the server). Use when asked to "list it in Claude", "submit the Claude connector", "Anthropic directory", "connectors directory", "what do I put in the connector form", or after changing MCP tools of an app that is (or will be) listed. ChatGPT's directory is the `chatgpt-plugin-listing` skill.
---

# MCP server → Claude connectors directory

> **Not tried yet.** No Rubrion app has been submitted to this directory so far (brad, Estuda PÔ and CurriClean have kits in `docs/store/claude.md`, never sent). The portal fields in `reference/fields.md` were read from the portal and Anthropic's docs, not from a finished review. Treat each step as unverified: when the portal differs, follow the portal, then fix `reference/fields.md` and this skill so the next app benefits. Record the outcome of the first submission in "Lessons" in `reference/fields.md`.

Your job: make the server pass review, hand over every field ready to paste (derived from the code, never invented), and after each change say whether the portal needs editing.

Pick the mode:
- **No `docs/store/claude.md` yet** → First listing (sections 1–6).
- **Kit exists, never submitted** (no `docs/store/claude-released.json`) → refresh it with section 7's check, then section 5.
- **Submitted** → Release (section 7).

## 1. Gather facts (read, don't ask)

Same facts as the ChatGPT listing: MCP URL, OAuth metadata (curl both `.well-known` documents), every `registerTool` (`node scripts/claude-check.mjs` lists them), sign-in methods and gating, data stored and third parties, public pages (guide, privacy, terms: 200), support email, company legal name and registration, brand. If `docs/store/README.md` or `docs/store/chatgpt/` exists, reuse its facts so both directories say the same thing.

Before anything, tell the person: **submitting needs a paid Claude plan on the submitting account.**

## 2. Make the server pass review

The same bar as ChatGPT (if `chatgpt-plugin-listing` already ran, re-run the check and skip what passes):
- Every tool: `title` and all three hints (`readOnlyHint`, `destructiveHint`, `openWorldHint`), honest ones (a tool that can publish content or reach outside the account is open-world; overwriting or deleting is destructive). The review reads exactly these.
- Descriptions say what the tool does; no instructions to call other tools or to override the system (a compliance acknowledgement asks this). Workflow goes in the server `instructions`.
- No prices or credit costs in tool descriptions or the listing description.
- OAuth 2.1 with DCR (RFC 7591) and PKCE (S256); protected-resource metadata over HTTPS. Anthropic holds no client id or secret.
- Privacy policy section on AI tools connected over MCP (what it reads and changes, the AI provider's own terms, token lifetime, how to disconnect).
- Reviewer account (email + password, no MFA, demo data, nothing that publishes to real people), password only in `~/.config/<app>/reviewer.env`. Anthropic asks for it only by email for Verified review: it never goes in the portal.

## 3. Write the kit

- `docs/store/claude.md` from `templates/claude.example.md` (brad's): every field in portal order (`reference/fields.md`), with the limits in the labels: Server name (≤100), One-liner (≤200), Description (≤2000, in a fenced block), categories, URLs, support, icon, slug (permanent), use cases with **`Read tools:` and `Write tools:` lists naming every tool** (the check reads them), company, authentication, data handling, test steps, compliance answers (only tick what is true: a tool that generates images makes "no AI media generation" false).
- `docs/store/icon-512.png`: `templates/store-icons.mjs` (shared with the ChatGPT kit; copy to `scripts/` if missing).
- `scripts/claude-check.mjs` + `scripts/mcp-tools.mjs` (from `scripts/` here).

English, plain claims, product name without "MCP"/"Plugin"/"Server". Keep the description in step with the ChatGPT long description. Run `node scripts/claude-check.mjs` until it shows no ✗.

## 4. Test as a custom connector (before submitting)

claude.ai → Settings → Connectors → Add custom connector → the server URL; OAuth detected, automatic registration (DCR); leave "Sign in when needed" off. Sign in as the reviewer and run **every** tool once (CurriClean: `docs/store/sample-cv.md` as the CV). Note anything that fails or reads oddly and fix it before section 5.

## 5. Guide the submission

claude.ai/directory/manage → Submit new → MCP connector. One section at a time from `docs/store/claude.md`; react to what the portal shows. Expected: tools sync from the server (check the count matches), automated checks, then a community listing; the Verified badge is Anthropic's later decision and may come with an email asking for the reviewer account.

Anything the portal asks that `reference/fields.md` doesn't list: answer from the code, then add it to `reference/fields.md`.

After submitting: `node scripts/claude-check.mjs --released`, commit `docs/store/claude-released.json`, note the date and status in `docs/store/README.md`, and write what you learned under "Lessons" in `reference/fields.md` of this skill.

## 6. Check before handing over

- `curl` 200 on privacy, terms, guide; OAuth metadata valid; `/mcp` without a token → 401.
- Every tool ran from the custom connector as the reviewer.
- `node scripts/claude-check.mjs`: no ✗; icon is 512×512.

## 7. Release: after an MCP or listing change

1. `node scripts/claude-check.mjs` (copy the scripts in first if missing). Against `docs/store/claude-released.json`:
   - **nothing to change in the portal**: tools sync from the server.
   - **tools added or removed**: they sync, but the listing's description and use cases must name them: edit `claude.md`, then the same fields in the portal.
   - **LISTING CHANGED**: `claude.md` differs from what was submitted: edit those fields in the portal.
   - **not submitted yet**: keep the kit current; nothing to do in the portal.
2. Fix every ✗ and real ! in the server or the kit, deploy, re-run.
3. After editing the portal: `--released`, commit.

Whether a portal edit triggers a new review is unknown until it happens once: record it in `reference/fields.md`.
