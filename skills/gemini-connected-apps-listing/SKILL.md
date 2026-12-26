---
name: gemini-connected-apps-listing
description: Get an app's remote MCP server into Gemini (Google's Connected Apps Platform) and keep it working after it is published. First listing - checks the server against Google's rules (Streamable HTTP, DCR sign-in, tool hints, text-only results, few tools, no imperative descriptions), adds the `/.well-known/google-connected-apps` domain file, writes `docs/store/gemini.md` (every Connected Console field, one copyable block each), has the person test in Gemini Developer Mode, fills the preview interest form and walks them through the console. Release - Google freezes the tools of a published version, so after any MCP change `scripts/gemini-check.mjs` says whether a new console version is needed and whether the change breaks the live one. Use when asked to "list it in Gemini", "Google Connected Apps", "Connected Console", "Gemini Developer Mode", "Gemini app/connector", or after changing MCP tools of an app that is (or will be) in Gemini. ChatGPT and Claude are the `chatgpt-plugin-listing` and `claude-connector-listing` skills.
---

# MCP server → Gemini (Google Connected Apps Platform)

> **Preview, one walk-through so far.** Google's platform is in preview (production publishing only for accounts selected from a waitlist). Rubrion's Play Console account signed up 2026-12-26 (the form is per account, so it covers every app); CurriClean is the first app: Developer Mode test next, console not opened yet. `reference/fields.md` is from Google's docs (developers.google.com/connected-apps) and the interest form as seen; correct it as the console shows more, and record outcomes under "Lessons".

The big difference from ChatGPT and Claude: **a published version is a snapshot.** Google syncs the tools when a version is created and freezes them at publish; any tool change needs Version N+1 (re-sync, review, publish), and changing the live server's schema "may break the integration and may cause the application to be disabled". Treat MCP changes as API changes once an app is live in Gemini.

Pick the mode:
- **No `docs/store/gemini.md`** → First listing (sections 1–6).
- **Kit exists, no `docs/store/gemini-released.json`** → keep the kit current (section 7's check), continue where it stopped.
- **Published** → Release (section 7) before deploying any MCP change.

## 1. Gather facts (read, don't ask)

Same facts as the other directories (MCP URL, OAuth metadata, every `registerTool`, sign-in, data, public pages, company, brand). Reuse `docs/store/claude.md` and `docs/store/chatgpt/` texts so all three directories say the same thing. `node scripts/gemini-check.mjs` lists the tools.

## 2. Make the server pass Google's rules

- **Streamable HTTP** at one global HTTPS URL; MCP protocol 2025-03-26 up to 2025-11-25 (no SSE).
- **Sign-in**: user-delegated OAuth with **DCR** (Google's recommended option; CIMD or a pre-registered client also work). Protected-resource metadata at `/.well-known/oauth-protected-resource`. Google's redirect URIs (`https://oauth-redirect.googleusercontent.com/r/...`, shown in the console) must be accepted: with DCR they arrive in the registration.
- **Tools**: title + all three hints. A missing `destructiveHint` counts as true (confirmation on every call); `destructiveHint`/`openWorldHint: true` make Gemini ask the user first. Few, atomic tools ("dozens" are flagged); no health-check or admin helpers.
- **Descriptions**: instructions for the model, units and formats, where ids come from ("the id returned by find_jobs" is the recommended form). No imperative capitals ("you MUST", "CRITICAL"), no instructions about other apps' tools, no PII requests. Server `instructions` say what the app can do.
- **Results as text**: `structuredContent` is not read yet; return the data in a text content item. Summarise on the backend, short URLs, no empty string from side-effect tools. Errors as text (`isError`); fatal ones as `McpError` (-32300 rate-limited, -32302 permission denied, -32500 deadline, -32502 unavailable).
- **Domain file**: `GET /.well-known/google-connected-apps` on the MCP host → 200, no redirect, `{"verification_tokens":["…"]}` from the console's `google-connected-apps.json`. Hono pattern: `templates/domain-route.ts` (a comma-separated var, 404 while unset).
- **Connected Apps policy** (`reference/fields.md` → Policy; re-read the live page each version): no dynamic discovery or dispatcher tools; human in the loop for every state change (`destructiveHint: true` or console confirmation); operations within the chosen category's journeys; no agent-to-agent; no ads; no instructions in tool *results* (error and result strings state facts, never "ask the user…"/"call…"); no pass-through of third-party APIs or data used against their terms; help docs on managing and deleting data.
- **IP allowlists**: if the server filters by source IP, allow Google's fetcher ranges (`reference/fields.md`).
- **Reviewer account**: seeded with realistic data, **no 2FA**, no paywall in the way (exempt it from limits); Google gets it through your Google representative, not a form field. Testers added in the console must be `@gmail.com`.

## 3. Write the kit

`docs/store/gemini.md` from `templates/gemini.example.md` (CurriClean's): every console field in order (`reference/fields.md`), **one fenced block per value**, labels exactly as the check reads them (`**App name**`, `**Description**`, `**Capability 1**`…, `**Example prompt 1**`…, `**Category**`, `**Terms of Service URL**`, `**Policy URL**`, `**Website URL**`, `**MCP endpoint URL**`). Rules the check enforces: description one sentence under 30 words; ≥3 capabilities, one per entry, no numbering; ≥3 example prompts, ≥2 starting with `@<App name>`, ≥1 naming it mid-sentence, no numbering or quotes. Optional locale tags `<en-US>…</en-US><pt-BR>…</pt-BR>` per field.

Category can't be changed later: Productivity unless the console offers a closer one. Copy `scripts/gemini-check.mjs` + `scripts/mcp-tools.mjs` from here. Run `node scripts/gemini-check.mjs` until no ✗.

## 4. Test in Developer Mode (no waitlist needed)

gemini.google.com → Settings → Gemini Apps Developer Mode (or gemini.google.com/devmode) → Choose an app → **+ Create new** → MCP Server URL → accept the risk notice → Connect → display name → sign in as the reviewer. Run every tool (Event Log shows calls; Tool Schemas shows the hints as badges). Note anything odd and fix before section 5. Custom apps for ordinary users are US-only, 18+, personal accounts, English: Developer Mode is the test path outside the US (record in Lessons whether it works from Brazil).

## 5. Preview access, then the Connected Console

1. **Interest form**, once per developer account (Play Console → Connected apps → register interest, or connected.google.com/console/help/?apply; if Play Console already says the account signed up, skip it): answers in `reference/fields.md`, one block per field. Category from the journeys in `reference/fields.md` (permanent later). Security box: tick only what is true (a single read+write scope is "write scope requests", not read-only; "external calls/scripts" only if the server loads or calls outside services beyond its own); tick **policy alignment** only after going through the Policy table with the person and naming any open point. Waitlist; Google writes only if selected.
2. When admitted, Connected Console: create app (name, category, connection type MCP server: both permanent) → App details → MCP endpoint → domain verification (set the token var, deploy, `node scripts/gemini-check.mjs` checks it live, then Verify) → access credentials (User-delegated → DCR → pop-up sign-in) → Sync tools → per-tool settings (Enable, User confirmation required on writes, no Additional context unless needed) → Availability (countries, languages, products: Gemini/Search) → test with testers → Releases → **Send for review** → after "Ready to publish", Publish.
3. After publishing: `node scripts/gemini-check.mjs --released <version>`, commit `docs/store/gemini-released.json`, note it in `docs/store/README.md`, write Lessons.

Guide one screen at a time from screenshots; values in their own blocks, choices as a short list.

## 6. Check before handing over

- `node scripts/gemini-check.mjs`: no ✗; every ! understood (domain file 404 is fine before a token exists).
- Developer Mode: every tool ran as the reviewer.
- `/mcp` without a token → 401; OAuth metadata valid.

## 7. Release: before deploying an MCP change

`node scripts/gemini-check.mjs` against `docs/store/gemini-released.json`:
- **nothing to do**: tools and kit match the published version.
- **NEW VERSION NEEDED**: tools added/changed or listing text changed. Connected Console → Edit and test → Version N+1 → Re-sync tools → Send for review → Publish → `--released N+1`. Until then the live version keeps the old snapshot.
- **BREAKING**: a published tool was removed (or an input renamed / made required). Don't deploy that to the endpoint the live version uses: keep the old tool, or serve the new tools on a new endpoint for Version N+1 (Google recommends an endpoint per version).

The same change also goes through `chatgpt-check.mjs` and `claude-check.mjs` if the app is in those directories.
