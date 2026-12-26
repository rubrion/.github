---
name: chatgpt-plugin-listing
description: Get an app's remote MCP server into the ChatGPT plugin directory and keep the listing in step with the server. First listing - audits and fixes the server for OpenAI's review (tool hints, descriptions, OAuth, domain-check route, privacy policy), creates the reviewer account and demo data, writes the kit `docs/store/chatgpt/` (plugin.json, mcp.json, icons, ZIP script) and guides the person through platform.openai.com/plugins. Release - after any MCP change, runs `scripts/chatgpt-check.mjs` to say whether a new ZIP is needed or the daily scan covers it, fixes the kit and the submission context. Use when asked to "list it in ChatGPT", "submit the ChatGPT plugin", "OpenAI app/plugin review", "do I need to redeploy to ChatGPT", "update the ChatGPT listing", or after changing MCP tools of an app that is (or will be) in the directory. Claude's directory is the `claude-connector-listing` skill.
---

# MCP server → ChatGPT plugin directory

OpenAI's dashboard is filled by hand: there is no submission API. Your job is to make the server pass review, hand over every answer ready to paste (derived from the code, never invented: reviewers run the server with the account you give them), and after each change say exactly what, if anything, has to be uploaded.

Field catalog, limits and the gotchas that already cost a rejection: `reference/fields.md` (read it first). Templates: `templates/`. Done so far for brad, Estuda PÔ and CurriClean (`docs/store/` in each repo): use them as worked examples.

Pick the mode:
- **No `docs/store/chatgpt/` yet** → First listing (sections 1–6).
- **Kit exists** → Release (section 7). Run it after every change to the MCP server or the listing.

## 1. Gather facts (read, don't ask)

| Fact | Where |
|---|---|
| MCP URL, transport | the `/mcp` route (Streamable HTTP) |
| Auth | OAuth setup; curl `/.well-known/oauth-authorization-server` and `/.well-known/oauth-protected-resource[/mcp]`: scopes, DCR, PKCE |
| Tools | every `registerTool`: name, title, description, input, annotations, what it writes or reaches outside the account (`node scripts/chatgpt-check.mjs` lists them) |
| Sign-in, gating | email+password, OAuth providers, approval queues, paid plans |
| Data stored, third parties | DB schema, AI providers, email, storage |
| Public pages | site, "connect your AI" guide, privacy, terms (curl each: 200) |
| Support email, company | legal pages / footer (Rubrion: RUBRION TECH LTDA, CNPJ 57.637.752/0001-85) |
| Brand | logo SVG and colours for the icons |

Ask only what code can't tell: which brand/data the demo uses, and whether the reviewer must be separate from real data (default yes, its own workspace).

## 2. Make the server pass review

Fix in the repo, deploy, verify live:
- **Every tool has `title` and all three hints** (`readOnlyHint`, `destructiveHint`, `openWorldHint`). `openWorldHint: true` whenever a tool reaches outside the user's own account (fetches a URL, posts somewhere, **can make content public**: the scanner flags `false` there). Overwrites, replaces or deletes → `destructiveHint: true`. Shared constants (`annotations: READ`) are fine.
- **Descriptions say what the tool does, never "use X for…", "call Y next"**: instructions to call other tools are a rejection reason. Workflow guidance goes in the server `instructions`. "An id from list_x" as provenance is fine.
- **No prices or credit costs** in tool descriptions or the long description (CurriClean took them out of its listing; keep both texts free of them). Saying a tool "spends credits the user holds" belongs in Additional Submission Context.
- **OAuth 2.1** with DCR + PKCE (S256), HTTPS resource metadata. No API keys or custom headers.
- **Privacy policy** section on AI tools connected over MCP: what the tool reads and changes, what it can't, that the AI provider processes the conversation under its own terms, token lifetime, how to disconnect.
- **Domain-check route**: `GET /.well-known/openai-apps-challenge` on the MCP host returns the `OPENAI_APPS_CHALLENGE` var as `text/plain`, 404 when unset.
- **Reviewer account**: email + password, confirmed, no MFA, no email codes, its own workspace with demo data the test cases use; nothing it does may publish or message real people. Password generated locally into `~/.config/<app>/reviewer.env` (600), never printed. Exempt it from usage limits that would stop a review (CurriClean: `UNLIMITED_FOR`).

## 3. Write the kit

- `docs/store/chatgpt/plugin.json` (skeleton `templates/plugin.json`, worked example (brad) `templates/plugin.example.json`), `mcp.json` (`templates/mcp.json`, values from the OAuth metadata), `assets/` (logo, icon, icon-dark: copy `templates/store-icons.mjs` to `scripts/`, set its four constants, run it, look at the PNGs).
- 5 positive test cases the reviewer account can really run, 3 negative ones; `tools_triggered` a **string**. `demo_recording_url` `TODO` until section 4.
- `scripts/store-zip.sh` (from `templates/`, rename the ZIP), `scripts/chatgpt-check.mjs` + `scripts/mcp-tools.mjs` (from `scripts/` here). Ignore `docs/store/*.zip` in git.
- `docs/store/README.md` (from `templates/README.example.md`): Additional Submission Context (what the AI can and can't do, hint justifications, limits the reviewer may meet), reviewer sign-in steps, cautions. If `claude-connector-listing` already wrote part of it, add the ChatGPT parts beside them.

English, plain claims the server delivers, no superlatives, no "MCP"/"Plugin"/"Server" in the product name. Run `node scripts/chatgpt-check.mjs` until it shows no ✗.

## 4. Demo video (required)

A narrated walkthrough of the product made with the `onboarding-video` skill on the reviewer account, in English, uploaded unlisted to YouTube, link in `demo_recording_url`. That is what Rubrion has submitted. A recording inside ChatGPT needs a paid ChatGPT plan (custom connectors aren't on Free/Go): say so before the person pays.

## 5. Guide the submission

One screen at a time, with the labels in `reference/fields.md`; react to what they paste back:
- Organization verification first (business takes days; submission is blocked until done).
- Validation errors → fix `plugin.json`, `scripts/store-zip.sh`, re-upload.
- Domain token → `OPENAI_APPS_CHALLENGE`, deploy, `curl` it (200, exact token), then Verify Domain.
- Scan findings → fix the server, deploy, Rescan.
- Review information: countries, reviewer credentials + sign-in steps, test cases, demo video. There is no release-notes field (checked 2026-12-25 on a first submission): what's new goes in Additional Submission Context.
- Additional Submission Context: justify every hint that looks surprising and anything about credits.

After they submit (and again after approval → **Publish plugin**, which isn't automatic): `node scripts/chatgpt-check.mjs --released`, commit `docs/store/chatgpt-released.json`, note the status and Case ID in `docs/store/README.md`.

## 6. Check before handing over

- `curl` 200 on privacy, terms, guide, site; OAuth metadata valid; `/mcp` without a token → 401.
- Reviewer login works on production (through the API; don't print the password).
- `node scripts/chatgpt-check.mjs`: no ✗, every ! understood; ZIP builds.
- Record in the project's memory/README where the reviewer password lives (never the value).

## 7. Release: after an MCP or listing change

1. `node scripts/chatgpt-check.mjs` (copy the scripts in first if the repo predates them). It compares the server's tools and the kit with `docs/store/chatgpt-released.json` and prints a verdict:
   - **nothing to upload**: tool code changed but no tool was added or removed, and the kit is as uploaded. OpenAI's daily scan picks the change up; ask the person to look at Findings a day later.
   - **tools added or removed**: they reach ChatGPT with the scan, but the listing no longer describes the server. Describe them in `longDescription`, give a new feature a test case (swap out a weaker one: there are exactly 5), and say what's new in Additional Submission Context.
   - **NEW ZIP NEEDED**: `plugin.json`, `mcp.json` or icons changed. **Bump `"version"` in `plugin.json`** above the approved one (the dashboard keys versions by it: the same number doesn't create a new version; the check refuses it). `scripts/store-zip.sh`, then dashboard → the plugin → **Upload new version**, update Review information (test cases, Additional Submission Context), resubmit if it asks. One review at a time.
   - **no record yet**: never recorded. If the dashboard already holds this kit, run `--released` once; otherwise treat it as a first listing.
2. Fix every ✗ and real ! (a description that tells the model to call another tool, a price in a description, a missing hint) in the server, deploy, re-run.
3. After the person uploads: `--released`, commit.

Reviewer account: while a review or listing is live, never change its password, delete it or its data, or put it under limits a review would hit.
