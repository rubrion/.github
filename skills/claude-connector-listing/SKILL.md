---
name: claude-connector-listing
description: Get an app's remote MCP server into Anthropic's Claude connectors directory (claude.ai/directory/manage) and keep the listing in step with the server. First listing - audits the server for Anthropic's review (tool titles and hints, descriptions, OAuth with DCR + PKCE, privacy policy), prepares the reviewer account, writes `docs/store/claude.md` (every portal field, paste-ready) and the 512 px icon, has the person test the server as a custom connector, then walks them through the portal. Release - after any MCP change, runs `scripts/claude-check.mjs` to say whether the portal fields need editing (tools sync from the server). Use when asked to "list it in Claude", "submit the Claude connector", "Anthropic directory", "connectors directory", "what do I put in the connector form", or after changing MCP tools of an app that is (or will be) listed. ChatGPT's directory is the `chatgpt-plugin-listing` skill.
---

# MCP server → Claude connectors directory

> **One submission so far.** CurriClean was submitted on 2026-12-26 (review pending); brad and Estuda PÔ have kits, not sent. `reference/fields.md` is the form as it was filled then. When the portal differs, follow the portal, then fix `reference/fields.md` and this skill; record review outcomes under "Lessons".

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
- **Name any other AI model that writes the answer.** If a tool passes the request to a model (an analysis, a rewrite, a draft, a fact-check, a translation), the listing Description **and** that tool's description say so and name the model and who runs it ("written by Google's Gemma 4 AI model, run on Cloudflare Workers AI"). "AI" or "AI assistant" alone fails. CurriClean was sent back automatically for this. Keep the wording in one constant next to the model id (CurriClean: `MODEL_DISCLOSURE` in `services/llm.ts`).
- **A slug no automatic check can confuse with a famous product.** The NAME_CONFUSABLE check runs on the slug (or the Name when there is no slug); one letter off or swapped from a known AI or brand fails (brad ≈ Bard). Short or common product names get a qualifier in the slug (`brad-marketing`); the display Name can stay.
- **No AI image, video or audio generation** (Software Directory Policy 4.B): only design aids (slides, diagrams, charts, UI mockups, logos). A server with a text-to-image tool lists a separate URL without it (brad: `/mcp/claude`); the main URL keeps it for ChatGPT and custom connectors. Write in `claude.md`'s Tools section `Left out on this URL: <tool>` so the check skips it. The OAuth library may publish one resource (`…/mcp`) for both URLs; RFC 9728 lets strict clients refuse that, so test the extra URL as a custom connector before submitting (brad, 2026-12-26: to be confirmed).
- OAuth 2.1 with DCR (RFC 7591) and PKCE (S256); protected-resource metadata over HTTPS. Anthropic holds no client id or secret.
- Privacy policy section on AI tools connected over MCP (what it reads and changes, the AI provider's own terms, token lifetime, how to disconnect).
- Reviewer account (email + password, no MFA, demo data, nothing that publishes to real people), password only in `~/.config/<app>/reviewer.env`. Anthropic asks for it only by email for Verified review: it never goes in the portal.

## 3. Write the kit

`docs/store/claude.md` from `templates/claude.example.md` (CurriClean's, as submitted), in the portal's order (`reference/fields.md`): Source → Listing → Test & launch → Data handling → Compliance, then a **Tools** section with `Read tools:` / `Write tools:` naming every tool (not a portal field: the check reads it, and it decides the Read/write radio).

- **Every value the person types goes in its own fenced block**, labelled with the portal's field name: they copy one block per field. No tables of values.
- Three use cases with example prompts a fresh account can run; Prerequisites; Additional notes (audience, credits, surprising hints, limits, "reviewer account on request").
- Only tick what is true. A tool that generates images makes box 4 false; any description that mentions another tool beyond provenance makes box 5 false: fix the server first.
- Icon: the directory uses the server URL's favicon, which often looks like a box in a box. Make a full-bleed 512×512 tile (brand colour edge to edge, mark ~70%), serve it from the app's site and give its URL as the custom icon. Show the person a preview on dark and light first. Keep `docs/store/icon-512.png` (from `templates/store-icons.mjs`) for the ChatGPT kit and in case a custom icon is wanted.
- `scripts/claude-check.mjs` + `scripts/mcp-tools.mjs` (from `scripts/` here).

English, plain claims, product name without "MCP"/"Plugin"/"Server". Keep the description in step with the ChatGPT long description. Run `node scripts/claude-check.mjs` until it shows no ✗ and no ! about descriptions.

## 4. Test as a custom connector (before submitting)

claude.ai → Settings → Connectors → Add custom connector → the server URL; OAuth detected, automatic registration (DCR); leave "Sign in when needed" off. Sign in as the reviewer and run **every** tool once (CurriClean: `docs/store/sample-cv.md` as the CV). Note anything that fails or reads oddly and fix it before section 5.

## 5. Guide the submission

claude.ai/directory/manage → Submit new → MCP connector. One step at a time; the person sends a screenshot of each, you answer with the values for that step only, each in its own copyable block, plus the radio/checkbox choices in a short list:
1. **Source**: pick the custom connector added in section 4; **Everyone uses the same URL** (change it if Per-customer is pre-selected); Always required; + Add OAuth sign-in; auto-connect blank.
2. **Content**: usually nothing.
3. **Listing**: Name, Slug, One-liner, Description, Categories, Author, (icon: leave the favicon), Documentation, Support, Privacy.
4. **Test & launch**: three use cases + prompts, Prerequisites, Read/write, Self-tested only if section 4 was done.
5. **Data handling**: API ownership, health data, sponsored content.
6. **Compliance**: company, a person as primary contact, the 7 acknowledgements (re-run the check first: box 5), Additional notes.
7. **Review and submit**.

Anything the portal asks that `reference/fields.md` doesn't list: answer from the code, then add it to `reference/fields.md`.

After submitting: `node scripts/claude-check.mjs --released`, commit `docs/store/claude-released.json`, note the date and status in `docs/store/README.md`, and write what you learned under "Lessons" in `reference/fields.md` of this skill.

## 6. Check before handing over

- `curl` 200 on privacy, terms, guide; OAuth metadata valid; `/mcp` without a token → 401.
- Every tool ran from the custom connector as the reviewer.
- `node scripts/claude-check.mjs`: no ✗, no ! about descriptions.

## 7. Release: after an MCP or listing change

1. `node scripts/claude-check.mjs` (copy the scripts in first if missing). Against `docs/store/claude-released.json`:
   - **nothing to change in the portal**: tools sync from the server.
   - **tools added or removed**: they sync, but the listing's description and use cases must name them: edit `claude.md`, then the same fields in the portal.
   - **LISTING CHANGED**: `claude.md` differs from what was submitted: edit those fields in the portal.
   - **not submitted yet**: keep the kit current; nothing to do in the portal.
2. Fix every ✗ and real ! in the server or the kit, deploy, re-run.
3. After editing the portal: `--released`, commit.

Whether a portal edit triggers a new review is unknown until it happens once: record it in `reference/fields.md`.
