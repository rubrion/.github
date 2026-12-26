# Gemini (Google Connected Apps Platform): fields and gotchas

Sources: developers.google.com/connected-apps (overview, mcp, mcp/server-optimization, mcp/dev-mode, gpc, gpc/perform-the-steps, gpc/prerequisites, gpc/troubleshooting, mcp/vertical-journeys), read 2026-12-26; support.google.com/gemini/answer/17209137. The console itself is unverified until the first Rubrion app is admitted.

## Interest form (Play Console → "Registrar interesse em criar e gerenciar apps conectados")

Waitlist for production publishing during the preview; "you can build and test a connected app locally using Developer Mode without this form". Google contacts only selected partners. Fields (as seen 2026-12-26, in Portuguese):
- Organisation / connected app name *
- User base, DAU: <1M / 1–5M / 5–10M / >10M
- Countries of operation / audience: US, Americas – other (Canada, LATAM), APAC, Europe, Middle East, Africa, Other
- App category * (dropdown)
- Features and end-user journeys * (≤10000 chars; see the category guidelines)
- Integration paths *: Server-side MCP, Android MCP
- Google products *: Search, Gemini app
- MCP server endpoint URL * (N/A if not ready)
- MCP server private or public *
- UI approach *: MCP only (text), MCP App (iframes)
- When ready *: ready now / 2–4 weeks / 1–3 months / >3 months / unknown
- Active MCP on other LLM platforms? *
- Security and privacy (all that apply) *: read-only scope requests, write scope requests, OAuth 2.1, published privacy policy, external calls/scripts, alignment with the Connected App Platform policy

## Connected Console, in order

1. **Create app**: App name; Category (permanent); Connection type: MCP server or Android MCP (permanent).
2. **App details**: Connected app name; Icon JPG/PNG 512×512 ≤1 MB; Description (one sentence, under 30 words); Capabilities (≥3, one per entry, no leading numbers); Example prompts (≥3: ≥2 start with `@AppName`, ≥1 names it mid-sentence, no numbering or quotes); Terms of Service URL; Policy URL; Website URL (optional). Locale tags in Description/Capabilities/Prompts:
   ```
   <en-US>
   Play music, manage playlists, and discover artists
   </en-US>
   <es-ES>
   Reproduce música, gestiona listas y descubre artistas
   </es-ES>
   ```
3. **MCP endpoint URL** (full HTTPS).
4. **Domain verification**: download `google-connected-apps.json` (`{"verification_tokens":["…"]}`), serve it at `https://<domain>/.well-known/google-connected-apps` (no extension), 200, no redirect. A verified parent domain counts.
5. **Access credentials**: none / machine-to-machine (client id, secret, endpoints) / user-delegated: pre-registered client, or CIMD/DCR (recommended), optional custom authorization/token endpoints; developer sign-in by pop-up (recommended) or redirect. Banner "Ensure you have allow listed the provided redirect URIs" (six, `https://oauth-redirect.googleusercontent.com/r/<app-id>-<domain>`).
6. **Test account** (user-delegated): seeded, realistic data, no 2FA, no paywall; given with testing instructions to the Google representative. Testers: `@gmail.com` accounts only, up to 10 minutes to see the app.
7. **Sync tools** (snapshot), per tool: Enable tool; Additional context (Locale, Approximate location ≥3 km², Precise location ≤50 m: request only with a clear need); User confirmation required (pre-selected when `destructiveHint: true`).
8. **Availability**: Countries / regions, Languages, Products (Gemini, Search).
9. **Releases** → Send for review → "Issues found" (fix in the preview version, resend) or "Ready to publish" → Publish.

## Versions

"You'll no longer be able to make changes to your tools, descriptions, or server details. To update your tools or sync any modifications from your server, create a new connected app version." "We recommend creating a new endpoint for each version of your connected app." "Changing the MCP server schema may break the integration and may cause the application to be disabled." Unknown: whether app details (name, icon, text) can be edited without a new version, and review time.

## Categories (vertical-journeys page, "more coming soon")

Music, podcasts & audiobooks · Content creation · Grocery & food delivery (needs Universal Commerce Protocol) · Real estate · Local services & reservations · Events & ticketing · Productivity · Business & CRM · Small business finance.

## Server rules (server-optimization)

Streamable HTTP, protocol ≤2025-11-25; text content (`structuredContent` not supported); filter and summarise; short URLs; no empty strings from side-effect tools; recoverable errors as text, terminal as `McpError` (-32300 USER_RATE_LIMITED, -32302 USER_PERMISSION_DENIED, -32500 DEADLINE_EXCEEDED, -32502 SERVICE_UNAVAILABLE); snake_case/camelCase verb-noun names; atomic tools, no mega-schemas (`oneOf`/`anyOf` = too broad); "dozens of tools" flagged; descriptions as instructions, ids' provenance stated, no "you MUST"/"CRITICAL", no other apps' tools, no PII. MCP Apps: 15 MB per UI resource, 100 MB total.

Google fetcher IPs, if the server filters by IP (refresh from Google's published lists): 108.177.64.0/20, 142.250.88.0/22, 172.217.80.0/20, 192.178.20.0/22, 192.179.0.0/20, 74.125.232.0/24, 136.121.40.0/21; port 443.

## Gemini custom apps (users)

gemini.google.com only to add (then web and mobile); 18+, US, personal Google Account, Keep Activity on, English only. URL alone if the server has DCR. Writes need manual confirmation.

## Lessons

- CurriClean, 2026-12-26: interest form filled (answers in its `docs/store/gemini.md`). Next: Developer Mode from Brazil — record whether it works.
