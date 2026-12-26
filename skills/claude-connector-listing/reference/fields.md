# Claude connectors directory: fields and gotchas

> Unverified: read from the portal and Anthropic's docs before any Rubrion app was submitted. Correct this file after the first real submission.

Portal: https://claude.ai/directory/manage → Submit new → MCP connector. Needs a paid Claude plan on the submitting account. English.

## Fields, in the portal's order

1. **Connection**: server URL (`https://<host>/mcp`); "every user connects to the same URL" (not multiple URLs / URL pattern).
2. **Tools**: synced from the server; the review reads titles and the three hints.
3. **Listing**
   - Server name (≤100): the product name only.
   - One-liner (≤200).
   - Description (≤2000): what it is, a bullet list of what Claude can do with it, how sign-in works ("your password never passes through Claude"), what it can't do, how to disconnect.
   - Categories (1–5).
   - Documentation URL (the public "connect your AI" guide), privacy policy URL, terms URL if asked, support contact (email).
   - Icon (512×512 PNG), URL slug (permanent).
4. **Use cases**: primary use cases; what users need before connecting (an account, approval, a plan); reads/writes/both, listing read tools and write tools.
5. **Company**: legal name and registration, website, contact for review updates.
6. **Authentication**: users must sign in; OAuth 2.1 with DCR (RFC 7591) and PKCE; protected-resource metadata URL; no client id/secret held by Anthropic.
7. **Data handling**: first-party API or not; health data; sponsored content.
8. **Test & launch**: test every tool from claude.ai → Settings → Connectors → Add custom connector, signed in as the reviewer. Credentials are never typed in the portal: send them only if Anthropic emails for Verified review.
9. **Compliance acknowledgements**: no financial transactions, no AI media generation through the connector, no instructions in descriptions to call other tools or override the system, no conversation data collected, public docs. Only tick what is true: a tool that generates images makes "no AI media generation" false — say so.

## After submitting

Automated checks, then listed as a community connector. The Verified badge is Anthropic's decision after a deeper review; they may email for the reviewer account.

## Add custom connector dialog (testing)

Server URL, Name (server-supplied), Sign-in method OAuth (Detected), OAuth client Automatic registration (DCR). Leave "Sign in when needed" off to test the OAuth flow at once.

## Lessons

First real walk-through: CurriClean, 2026-12-25 (in progress; fill in as it goes).

- Portal steps: 1 Source → 2 Content → 3 Listing → 4 Test & launch → 5 Data handling → 6 Compliance → 7 Review and submit. The draft is "kept in this tab until you close it": finish in one sitting.
- **Source**: the server must already be a custom connector on the submitting account ("Add custom connector", or pick one already added); the URL and tool list are verified from it. URL configuration: pick **Everyone uses the same URL** (Per-customer URL may be pre-selected: it is for partner servers only and adds review time). Authentication requirement **Always required**; Authentication methods **+ Add OAuth sign-in** (not static headers). Auto-connect and "Setup guide for admins" only after Verified (email directory@anthropic.com): leave blank.
