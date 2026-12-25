# Claude connectors directory: listing for brad

Submit at https://claude.ai/directory/manage → Submit new → MCP connector (needs a paid Claude plan).
Copy each field below. Everything is in English because reviewers and the directory are.

## 1. Connection

- Server URL: `https://api.brad.app.br/mcp`
- Every user connects to the same URL (not "multiple URLs" / "URL pattern"). One connection covers one brand.

## 2. Tools

Synced from the server. All 20 tools have a `title` and the three hints
(`readOnlyHint`, `destructiveHint`, `openWorldHint`), in `workers/brad-api/src/mcp/server.ts`.
`openWorldHint: true` only on `import_posts` (reads the brand's live blog) and `set_media_from_url` (downloads a public URL).

## 3. Listing

- **Server name** (≤100): `brad`
- **One-liner** (≤200):
  `Turn your company's own website into fact-checked blog and social posts in your brand's voice, saved as drafts in brad for you to approve.`
- **Description** (≤2000):

  ```
  brad is an AI marketing team for your company. It reads your public website and keeps your brand kit (colours, fonts, logo, tone of voice). Connect it to Claude and Claude writes blog posts and social posts grounded in your own pages, then saves them to brad as drafts: brad draws the title covers in your brand colours, adds the sources and fact-checks every claim against your site.

  With the connector, Claude can:
  - read your brief: site, language, networks and their character limits, brand kit, posts already published
  - search and read the pages brad crawled from your site
  - create and edit drafts, and read brad's fact-check on each one (or explain why a flagged issue is wrong)
  - add an image or video to a draft, from your machine or a link, or have brad generate one in your brand colours
  - read and update your brand kit
  - turn posts already on your blog into social posts

  Claude never approves, schedules or publishes anything: you do that in the brad dashboard at brad.app.br. You sign in on brad (email, Google, GitHub or Microsoft) and pick the brand to connect; your password never passes through Claude. You can disconnect at any time in brad under Content settings, Connected AI tools.
  ```

- **Categories** (1–5): Marketing, Productivity, Writing
- **Documentation URL**: `https://brad.app.br/en/guides/ai-tools`
- **Privacy policy URL**: `https://brad.app.br/en/privacy`
- **Terms URL** (if asked): `https://rubrion.ai/terms`
- **Support contact**: `hello@rubrion.ai`
- **Icon**: `docs/store/icon-512.png`
- **URL slug** (permanent): `brad`

## 4. Use cases

- **Primary use cases**: writing blog and social posts from the company's own site pages; fixing drafts flagged by brad's fact-check; adding or generating images for posts; keeping the brand kit up to date; turning existing blog posts into social posts.
- **What users need before connecting**: an approved brad account with a brand whose content is set up (Dashboard → Content). New accounts are approved by Rubrion.
- **Reads, writes or both**: both. Read: get_brief, list_sources, get_source, list_drafts, get_draft, review_fact_check, job_status, get_brand_kit, get_whatsapp, get_overview. Write: create_draft, update_draft, check_draft, dispute_fact_check, import_posts, media_upload_link, set_media_from_url, generate_image, reset_media, update_brand_kit.

## 5. Company

- Company name: Rubrion (RUBRION TECH LTDA, CNPJ 57.637.752/0001-85)
- Company website: https://rubrion.ai
- Primary contact for review updates: hello@rubrion.ai

## 6. Authentication

- Requirement: users must sign in.
- Method: OAuth 2.1 with dynamic client registration (RFC 7591) and PKCE; protected-resource metadata at `https://api.brad.app.br/.well-known/oauth-protected-resource/mcp`. No client ID or secret needs to be held by Anthropic.

## 7. Data handling

- API: our own (first party). The MCP server is part of brad's API (Cloudflare Workers + D1).
- Personal health data: no. Sponsored content: no.

## 8. Test & launch

Before submitting, run every tool once from a custom connector (claude.ai → Settings → Connectors → Add custom connector → the URL above), signed in with the reviewer account.
If the listing is escalated to Verified review and they email for access, send them the reviewer account (see README.md). Never put the credentials in the portal.

## 9. Compliance

- No financial transactions; tool descriptions carry no instructions to override the system; no conversation data collected; public documentation at the URL above.
- **Differs from a plain connector:** `generate_image` makes images with brad's image model (Workers AI), so "no AI media generation" does **not** apply. Say so in the form. `import_posts` and `set_media_from_url` reach the brand's own public site / a public URL the user gives.
