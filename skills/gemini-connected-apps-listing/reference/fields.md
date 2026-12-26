# Gemini (Google Connected Apps Platform): fields and gotchas

Sources: developers.google.com/connected-apps (overview, mcp, mcp/server-optimization, mcp/dev-mode, gpc, gpc/perform-the-steps, gpc/prerequisites, gpc/troubleshooting, mcp/vertical-journeys), read 2026-12-26; support.google.com/gemini/answer/17209137. The console itself is unverified until the first Rubrion app is admitted.

## Interest form (Play Console → "Registrar interesse em criar e gerenciar apps conectados")

**One per developer account, not per app**: after sending it, Play Console shows "Esta conta se inscreveu no pré-lançamento particular de apps conectados. Vamos avisar se sua conta for selecionada." Selection admits the account; each app is then created separately in the Connected Console (its own category). Fill it once, from the account that will own all the apps, and name the main app with the others in the journeys text. Waitlist for production publishing during the preview; "you can build and test a connected app locally using Developer Mode without this form". Google contacts only selected partners. Fields (as seen 2026-12-26, in Portuguese):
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

## Policy (developers.google.com/connected-apps/connected-apps-policy, read 2026-12-26)

The interest form's last box, "Alinhamento com a política da Connected App Platform", is a self-assessment against this page: go through it before ticking. Breaking it means rejection, suspension or removal of the app, up to termination of the developer account. The page changes ("occasionally updated"): re-read it before each new version.

| Section | Rule | How to check |
|---|---|---|
| Quality | Works as described; no crashes, hangs, timeouts, failing sign-in; no near-duplicate apps | Developer Mode run of every tool |
| Integration integrity | Every operation statically declared: no `list_tools`/`get_schema`-style discovery, no generic dispatchers (`execute_command`, `invoke_dynamic_tool`) | `gemini-check.mjs` (✗) |
| | Tools that change persistent state, modify or delete data, change access or move money: `destructiveHint: true` **or** "User confirmation required" in the console | `gemini-check.mjs` (!) lists write tools without `destructiveHint`: tick confirmation for them |
| | **Vertical alignment**: only operations supported for the category registered in | Pick the category whose journeys (below) cover the tools; explain the rest in the interest form |
| | No agent-to-agent: the app must not proxy or talk to other autonomous AI agents | An LLM call inside a tool is fine; an autonomous agent behind the tool is not |
| Advertising | No third-party ads or promotions; own brand is fine | Results carry no sponsored items |
| Deceptive behavior | Honest description, title, icon; no unlisted features or unexpected side effects; no tool for faking records, IDs, credentials or financial documents; no broad descriptions to get picked over other apps | Read the kit against the tools |
| | **No references to other tools or rules for when to use them**; **no system instructions in tool responses** (instructions only at ingestion: server instructions and descriptions); no hidden or obfuscated text | `mcp-tools.mjs` flags other tools named beyond provenance; read the error/result strings in the server for "ask the user…", "call…" |
| Impersonation | No hidden ownership or country of origin; **no wrappers or pass-throughs of third-party APIs you don't own or have rights to** (third-party services for supporting functions such as email or sign-in are fine) | If tool data comes from other platforms (scraped or via their APIs), check their terms allow it |
| Security and abuse | HTTPS, encryption at rest, keys in a KMS-grade store; no use of any service or API against its terms | Cloudflare D1/KV encrypt at rest; secrets as Worker secrets |
| Privacy | Minimum data in tool inputs; never ask for prompts, full conversation or history; privacy policy that matches reality; **help docs on how users manage and delete their data**; no sale of user data; local law (LGPD/GDPR) | Privacy page + delete-account page |
| Content | User-generated content needs moderation, ToS and report/block; no CSAE, sexual content, hate, extremism, violence, IP infringement; age-gating for age-restricted goods; no weapons | Plus Play Restricted Content, Search Content and Service-Specific policies (linked from the page) |

The page has no rules on jobs/hiring, education, health, payments or credits, AI-generated content labels, or automated decisions about people.

## Categories and their journeys (vertical-journeys page)

- **Productivity** (task/project managers, notes and knowledge bases, cloud storage, meeting notes): create and track tasks and projects; search and summarise notes and docs, create drafts; manage files; turn meetings into action items.
- **Content creation** (design, presentation, video, website): create a design from a description (posters, social posts, presentations…); edit with natural language; make a short video; draft a website structure.
- **Business & CRM** (CRM, marketing automation, e-signature, operations, social media content management): find contacts and leads; work the pipeline; log activity; draft proposals for e-signature; campaign performance; operational tasks; **draft social posts and see performance** ("save text-only drafts to your composer").
- Music/podcasts, Grocery (Universal Commerce Protocol required), Real estate, Local services & reservations, Events & ticketing, Small business finance.
- No jobs/career, education or recruiting category (2026-12-26).

Rubrion apps: CurriClean → Productivity (application tracking ≈ "track tasks"; job search and CV fit are outside the listed journeys: say so in the interest form). Estuda PÔ → Productivity (study guides as notes and docs). brad → Business & CRM (social drafts and performance; the blog side ≈ Content creation).

## Lessons

- 2026-12-26: the interest form registers the Play Console account (Rubrion's), not an app: brad and Estuda PÔ need no form of their own.
- CurriClean, 2026-12-26: interest form filled (answers in its `docs/store/gemini.md`); policy gone through for the alignment box: open points were the category (no jobs category) and the job postings coming from other platforms. Next: Developer Mode from Brazil — record whether it works.
