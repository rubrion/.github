# Claude connectors directory: fields and gotchas

Portal: https://claude.ai/directory/manage → Submit new → MCP connector. Needs a paid Claude plan on the submitting account. English. Fields below are the form as filled for CurriClean on 2026-12-26 (first Rubrion submission; outcome of the review: see Lessons).

The draft is "kept in this tab until you close it": have the whole kit ready and finish in one sitting.

## 1. Source

- **Server connection**: the server must already be a custom connector on the submitting account (claude.ai → Settings → Connectors → Add custom connector, or "Add custom connector" here); pick it from "a connector you've already added". URL and tool list are verified from it. Servers already in the directory aren't offered.
- **URL configuration**: **Everyone uses the same URL**. (Multiple URLs = fixed list such as regional endpoints; URL pattern = regex per tenant; Per-customer URL = partner servers only, adds review time, and may be pre-selected: change it.)
- **How users authenticate** → Authentication requirement: **Always required** (other options: Required when the server asks, None).
- **Authentication methods**: **+ Add OAuth sign-in** (dynamic client registration, no client id/secret). Not static headers.
- **Auto-connect**, **Setup guide for admins**: only after the listing is published and Verified (request by email, directory@anthropic.com). Leave blank.

## 2. Content

Passed through without questions for CurriClean (a plain MCP connector).

## 3. Listing (editable after submitting)

- **Name**: product name only (no MCP/Plugin/Server).
- **Slug (optional)**: lowercase, digits, hyphens; locked while in review and once approved. Blank = derived from the name.
- **One-liner**: ≤200.
- **Description**: ≤2000. What it is, a bullet list of what Claude can do, sign-in ("your password never passes through Claude"), what it can't do, how to disconnect. No prices.
- **Categories**: up to 5, from a dropdown.
- **Author name / Author URL (optional)**: "by …" on the listing; blank = company name and website from Compliance.
- **Icon (optional)**: the directory shows the favicon of the server's URL (or its site's); Anthropic recommends leaving it, but a small favicon on its own background lands as a box inside the tile (CurriClean, 2026-12-26). "Add custom icon URL" (a public URL, then **Check icon**) replaces it in the directory only: use a **full-bleed** 512×512 PNG (brand colour edge to edge, mark ~70% of the height) served by the app's site, e.g. `https://<site>/brand/<app>-tile-512.png`.
- **Links**: Documentation (public guide), Support (URL or email), Privacy policy. No terms field.

## 4. Test & launch

- **Use cases**: up to three rows of *Use case* + *Example prompt*. Shown to reviewers, not public. Prompts must work for a fresh account (include the data they need, e.g. a CV inline).
- **Prerequisites**: accounts, plans, approvals or setup a user needs. Shown to reviewers.
- **Read/write capabilities**: Read only / Write only / Read and write. Checked against the tools' annotations (the portal shows "N of M tools write data").
- **Self-tested (optional)**: "I have run every tool via MCP Inspector or as a custom connector in Claude". Tick only if true.

No reviewer credentials anywhere in the form.

## 5. Data handling

- **API ownership**: We own the API / We proxy a partner's API with permission / Calls a third-party API we don't control (typically blocks listing; explain in Additional notes). Rubrion's own services (Harvest) count as own.
- **Personal health data**: Yes / No / Other.
- **Sponsored or promoted content**: Yes / No / Other (prohibited in the directory).

## 6. Compliance

- **Company information**: Company name, Company website.
- **Primary contact**: Full name (a person, not the company), Email (prefilled from the Claude account), Role (optional), Anthropic contact (optional).
- **Policy acknowledgements**, all must be ticked:
  1. Read the MCP Directory developer guidelines.
  2. Calls our own first-party APIs (or ones we legitimately proxy).
  3. Does not transfer money, crypto or other financial assets on a user's behalf.
  4. Does not use AI models to generate images, video or audio.
  5. **Tool descriptions contain no instructions about model behavior, other tools, or external instruction sources, and no hidden or encoded text.** Stricter than ChatGPT: "X and Y then work on it" counts. Only provenance ("an id from list_x") is safe. `claude-check.mjs` flags any other tool named in a description.
  6. Does not collect conversation data beyond what its function needs.
  7. Public documentation live by the publish date.
  A box that isn't true for the server (brad's `generate_image` makes box 4 false) means a fix or a conversation with Anthropic before submitting, not a tick.
- **Additional notes (optional)**: who it is for, what spends credits, why surprising hints are set, limits a reviewer may meet, "a reviewer account with demo data is available on request".

## 7. Review and submit

Summary, then Submit for review.

## After submitting

Automated checks, then review. Verified badge is a separate, later decision (email directory@anthropic.com); they may ask for the reviewer account by email: never in the portal.

## How the review reads the listing

The automatic review treats a connector listing as a small plugin: `plugin.json` holds the Name, One-liner, Author and links (its name is the slug, or the name while there is no slug), `README.md` holds the Description, `.mcp.json` the server URL. So "the listing, README and tool descriptions" in review notes means: the Listing fields, the Description, and the descriptions served by the MCP server.

Policy: Anthropic Software Directory Policy (support.claude.com/en/articles/13145358, 2026-10-27; it replaced the MCP Directory Policy). Section 2 (Compatibility): narrow descriptions of what a tool does and when to invoke it; match real behaviour; no calling or coercing other tools unless the user asked; no instructions pulled from outside; nothing hidden. Section 4 (Unsupported): money moved autonomously without human-in-the-loop; AI image/video/audio generation except design aids; ad or promotion vehicles. Checklist: claude.com/docs/connectors/building/review-criteria.

## Lessons

- CurriClean, submitted 2026-12-26: the form matched the sections above. Same day, automatic **Changes requested** ("It breaks the directory policy or terms"): "Another model writes the answer: not stated" — the listing and analyze_fit/tailor_cv had to name the model (Gemma 4) and who runs it (Cloudflare Workers AI). Fixed in the Description and the tool descriptions, then resubmitted from the listing's Review tab (Open the full editor). The review page lists the fixes as checkboxes ("0 of 2 done"); a second item explained the plugin model above.
- The compliance box on tool descriptions caught `save_job` saying "analyze_fit and tailor_cv then work on it": fixed and deployed before ticking.
- brad, submitted 2026-12-26 with Name and Slug `brad`: automatic **Changes requested**, "The check NAME_CONFUSABLE did not pass." The policy has no naming rule; the check runs on the plugin name (the slug, or the Name without one), and `brad` is one transposition from Google's former AI, Bard. Fix tried: a distinct slug (`brad-marketing`), the display Name kept. The page also offers one appeal until a deadline, lost as soon as the listing is edited.
- Unknown still: whether editing a live listing triggers a new review.
