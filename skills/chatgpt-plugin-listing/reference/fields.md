# ChatGPT plugin directory: fields and gotchas

Dashboard: https://platform.openai.com/plugins (docs: https://developers.openai.com/apps-sdk/deploy/submission). English.

## Before anything

- **Organization verification** (Settings → Organization → General): individual or business. Business shows the company as developer; it takes days. Submission is blocked until done.
- Organization owner can submit; others need the **Apps Management: Write** role.
- A project per product (internal name; users never see it).
- No ChatGPT subscription needed to submit. Testing a custom connector inside ChatGPT needs a paid plan (Plus or above).

## Package (ZIP root: plugin.json, mcp.json, assets/)

`plugin.json` → `extensions["com.openai"]`:
- `interface`: `displayName` and `shortDescription` (≤30 chars each), `longDescription` (≤4000), `developerName`, `category`, `capabilities` (`[]`), `websiteURL`, `supportURL`, `privacyPolicyURL`, `termsOfServiceURL` (all HTTPS), `defaultPrompt` (≤3, ≤128 chars), `brandColor`, `brandColorDark`, `logo`, `composerIcon`, `composerIconDark` (square PNG ≥48 px, ≤5 MiB).
- `review.test_cases.positive`: 5 × `{description, prompt, tools_triggered, expected_behavior}`. **`tools_triggered` is a string** (`"list_guides, get_guide"`), not an array — an array fails with "Invalid Codex compatibility overlay … Input should be a valid string".
- `review.test_cases.negative`: 3 × `{description, prompt}` (unrelated question, something the server must refuse, a request the AI answers without the account).
- `review.demo_recording_url`: required.
- **`category` must be one of OpenAI's fixed titles, verbatim**: Productivity, Creativity, Developer Tools, Business & Operations, Data & Analytics, Communication, Education & Research, Security, Finance, Healthcare, Travel, Entertainment, Other. "Education" or "Education and Research" → "Select a valid category". A valid but generic one (Productivity for a study app) → "A more specific supported category fits…". Pick the most specific.
- No app references (`apps`, `.app.json`), no lifecycle hooks, no secrets.

`mcp.json` → `mcpServers.<key>`: `type: "streamable-http"`, `url`, `extensions["com.openai"].auth` = `{type: "oauth", authorizationUrl, tokenUrl, registrationUrl, resource, defaultScopes, client: {mode: "dcr"}}` — values from the server's OAuth metadata. One MCP server per plugin; `headers` must be empty.

## Dashboard steps (exact labels)

1. **Upload new or existing plugin** → Developer identity → Upload plugin (ZIP). Fix validation errors, re-upload.
2. **Metadata & Skills**: wait for checks; **Issues** → **Copy issues**; **Upload new version** with a fixed ZIP.
3. **MCPs** → **Connect** → **Connect MCP server**: confirm URL and Authentication. **Domain verification**: "Challenge Base URL" left blank; the token goes to `https://<mcp host>/.well-known/openai-apps-challenge` (plain text) → **Verify Domain**. Then **Connect** (OAuth with the reviewer account; keeps it for future scans) → tool scan → **Findings** (**Copy findings**) → fix → **Rescan**. "Reconnect your account…" just means nothing is connected yet.
4. **Add review information** (wizard): Countries and translations → **Reviewer credentials** (Username and password; Login URL, Tenant blank, Username, Password, Sign-in steps) → Test cases → Negative test cases → Supporting content (demo video URL). **Save details**. No release-notes field (CurriClean's first submission, 2026-12-25); an older form had one.
5. **Submit for review**: six attestations (terms and guidelines, laws, no money/crypto transfers, rights to content, suitable for under 18, doesn't target under 13) + optional **Additional Submission Context** (justify surprising hints). Blocked while findings are unresolved. One review at a time; Case ID by email.
6. Approved → **Publish plugin** (not automatic). Later: server/tool changes go live after daily scans; metadata/icon changes need a new ZIP.

## Sign-in steps text (template)

"When ChatGPT asks to connect <App>, you are sent to <login URL>. Sign in with the email and password above (no MFA, no email code), [pick the workspace,] then click Allow on the consent screen. The account already has <demo data>."

## Lessons from brad, Estuda PÔ and CurriClean

- `tools_triggered` as an array fails upload with "Invalid Codex compatibility overlay… Input should be a valid string" (Estuda PÔ).
- Category outside the fixed list → "Select a valid category"; a valid but generic one → "A more specific supported category fits…" (Estuda PÔ ended on "Education & Research", brad on "Business & Operations", CurriClean on "Productivity").
- CurriClean took pricing, credit costs and offers out of `longDescription` and its tool descriptions; keep them out.
- Demo video: all three submitted a narrated walkthrough of the product made with `onboarding-video` on the reviewer account (unlisted YouTube).
- CurriClean (2026-12-25): after Upload new version, publishing the new version was immediate; no wait for a review showed.
- No release-notes field on a first submission (CurriClean, 2026-12-25): put what the AI can and can't do in Additional Submission Context.
- The domain token is plain text at `/.well-known/openai-apps-challenge` on the MCP host; "Challenge Base URL" stays blank.

## After publishing

- Tool code changes (descriptions, schemas, hints, new tools) reach ChatGPT through OpenAI's daily scans; Findings show any new issue.
- Anything in the ZIP (texts, test cases, icons, mcp.json) needs **Upload new version** and may go back to review. **Bump `"version"` in `plugin.json` first**: the dashboard keys versions by it (version picker "1.0.0 · Draft" / approved), and a ZIP with the approved number doesn't become a new version (CurriClean, Dec 2026). Top-level `description` in plugin.json is listing text too: keep it in step with `longDescription`.
- `scripts/chatgpt-check.mjs` tells the two apart from `docs/store/chatgpt-released.json`.
