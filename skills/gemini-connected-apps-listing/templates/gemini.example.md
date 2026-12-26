# Gemini (Google Connected Apps): listing for CurriClean

Status: interest form sent 2026-12-26; Developer Mode test next; console after Google admits the app.
One block per field; choices as lists. English.

## 1. Interest form (Play Console → Connected apps → register interest)

**Organisation / connected app name**
```
Rubrion — CurriClean
```
- User base (DAU): **Less than 1 million**.
- Countries: **US**, **Americas – other (Canada or LATAM)**, **Europe**.
- Category: **Productivity** (or a jobs/career option if the dropdown has one).

**Features and end-user journeys**
```
CurriClean is a job search assistant for job seekers working on their own applications. With the connected app, a user can:

- Find open jobs that fit their CV: Gemini sends the user's own CV text and optional filters (country, Brazilian state, work model, seniority) and gets the best-fitting open postings from CurriClean's index of public job postings (mostly Brazil, plus the US, Europe and Portugal), each with title, company, location, work model, seniority and pay as posted or a typical range from similar postings, marked as an estimate.
- Read a posting in full and save it to their CurriClean board, or save a job they found elsewhere by pasting its description.
- Check how well their CV fits a saved job: a fit score from 0 to 100, strengths, gaps and likely interview questions.
- Tailor their CV to that job: a new headline, summary, rewritten bullets aimed at the gaps and missing keywords.
- Track the process: list applications, update statuses (saved, applied, interviewing, offer, rejected, withdrawn), delete them, and see search stats and the credit balance.

Example journey: "@CurriClean find remote senior backend jobs in Brazil that fit my CV" → the user picks one → "save it and check my fit" → "tailor my CV to it" → later "mark it as applied".

The CV text is used only for the call and never stored. Users sign in with OAuth 2.1 on curriclean.com (dynamic client registration, PKCE); Gemini can't buy credits, see payments or change the account. Fit analyses spend credits the user already holds (a free daily credit or credits bought on curriclean.com). It is not a hiring or candidate-screening tool. The same MCP server is published in the ChatGPT plugin directory and submitted to Claude's connectors directory.
```
- Integration paths: **Server-side MCP**.
- Google products: **Gemini app** and **Search**.

**MCP server endpoint URL**
```
https://api.curriclean.com/mcp
```
- Private or public: **Public**.
- UI approach: **MCP only (text)**.
- When ready: **Ready now**.
- Active MCP on other LLM platforms: **Yes**.
- Security and privacy: **Write scope requests** (one `applications` scope covers reading and writing), **OAuth 2.1**, **Published privacy policy**, **Alignment with the Connected App Platform policy** (checked below). Not "read-only scope requests" (no separate read-only scope), not "external calls/scripts" (only CurriClean's own services).

### Policy check (developers.google.com/connected-apps/connected-apps-policy, 2026-12-26)

- Quality, security (HTTPS, D1/KV encrypted at rest, Worker secrets), no ads, no dynamic or dispatcher tools, no agent-to-agent (analyze_fit/tailor_cv are single model calls), no references to other tools in descriptions, tool results state facts only, minimum inputs (CV text, filters), no conversation history requested, privacy policy + delete-account page explain managing and deleting data, nothing sold: OK.
- tailor_cv rewrites "without inventing experience" (no faked credentials).
- Human in the loop: in the console tick **User confirmation required** on save_job and create_application too (their destructiveHint is false; the four destructive tools are pre-selected).
- Open point 1, category: there is no jobs/career category; Productivity's journeys cover tracking applications, not job search or CV fit ("vertical alignment"). The journeys text above says what the app does; Google decides.
- Open point 2, job postings: find_jobs returns postings that Rubrion Harvest collects from public company career pages and job boards. The policy forbids wrappers of third-party APIs and using a service against its terms. CurriClean is not a pass-through (its own index, ranking against the CV, tracker and analysis), but some boards' terms limit reuse of their listings: the owner's call before ticking.

## 2. Connected Console: create app

**App name**
```
CurriClean
```
**Category**
```
Productivity
```
- Connection type: **MCP server** (permanent, like the category).

## 3. App details

**Description**
```
Find open jobs that fit your CV, track your applications and see how well your CV fits each job, with gaps, interview questions and tailored CV bullets.
```
**Capability 1**
```
Find open jobs that fit your CV, filtered by country, Brazilian state, work model and seniority
```
**Capability 2**
```
Save jobs to your board and keep each application's status current
```
**Capability 3**
```
Score how well your CV fits a job, with strengths, gaps and likely interview questions
```
**Capability 4**
```
Rewrite your CV headline, summary and bullets for a specific job
```
**Example prompt 1**
```
@CurriClean find remote senior backend jobs in Brazil that fit my CV: Backend Engineer, 6 years of Python, FastAPI and PostgreSQL, AWS
```
**Example prompt 2**
```
@CurriClean list my applications and their status
```
**Example prompt 3**
```
Use CurriClean to tailor my CV to my saved Senior Backend Engineer job
```
**Terms of Service URL**
```
https://curriclean.com/terms
```
**Policy URL**
```
https://curriclean.com/privacy
```
**Website URL**
```
https://curriclean.com
```
- Icon: `docs/store/icon-512.png` (512×512 PNG, 30 KB).

## 4. Endpoint, domain, sign-in

**MCP endpoint URL**
```
https://api.curriclean.com/mcp
```
- Domain verification: put the token from `google-connected-apps.json` in `GOOGLE_CONNECTED_APPS_TOKENS` (`curriclean-api/wrangler.jsonc` vars), deploy, run `node scripts/gemini-check.mjs`, then Verify. The route is `https://api.curriclean.com/.well-known/google-connected-apps`.
- Access credentials: **User-delegated** → **DCR (recommended)** → **Authenticate via Pop up**.
- Test account: the reviewer account (`~/.config/curriclean/reviewer.env`; never in a file or chat), sent to the Google representative with `docs/store/sample-cv.md` and the example prompts. It has no 2FA and no credit limit (`UNLIMITED_FOR`).

## 5. Tools and availability

- Sync tools. Per tool: Enable all 12; **User confirmation required** on save_job, create_application, update_application, delete_application, analyze_fit, tailor_cv (pre-selected only on the last four, where `destructiveHint` is true: tick save_job and create_application by hand); Additional context: none (find_jobs takes the country as an input).
- Availability: countries Brazil, United States, Portugal (plus the rest of Europe if offered); languages English, Portuguese; products Gemini (and Search, if admitted for it).

## Tools (not a console field)

Read: find_jobs, get_job, list_applications, get_application, get_stats, get_credits. Write: save_job, create_application, update_application, delete_application, analyze_fit, tailor_cv.
