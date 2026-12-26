# Claude connectors directory: listing for CurriClean

Submitted 2026-12-26 at https://claude.ai/directory/manage → Submit new → MCP connector (paid Claude plan). In review.
One block per field, in the portal's order; copy each into its field. English.

## 1. Source

- Server connection: the **CurriClean** custom connector (`https://api.curriclean.com/mcp`), added first under claude.ai → Settings → Connectors.
- URL configuration: **Everyone uses the same URL** (not Per-customer URL).
- Authentication requirement: **Always required**. Authentication methods: **+ Add OAuth sign-in** (dynamic registration; no client id or secret).
- Auto-connect, Setup guide for admins: blank.

## 2. Content

Nothing to fill.

## 3. Listing

**Name**
```
CurriClean
```

**Slug** (locked once in review)
```
curriclean
```

**One-liner** (≤200)
```
Track your job applications and see how well your CV fits each job: fit score, gaps, interview questions and CV rewrites aimed at the gaps.
```

**Description** (≤2000)
```
CurriClean is a job application tracker that checks how well your CV fits each job. Paste a job posting into Claude and it saves it to your CurriClean board; share your CV and CurriClean scores the fit from 0 to 100, with your strengths, your gaps and likely interview questions, then suggests a new headline, summary and rewritten CV bullets aimed at those gaps.

With the connector, Claude can:
- find open jobs that fit your CV (filtered by country, Brazilian state, work model and seniority, with the pay each posting states or a typical range from similar postings), read a posting in full and save it to your board
- list and read your applications, their status and their analyses
- save new jobs, update their status (saved, applied, interviewing, offer, rejected, withdrawn) and delete them
- run a fit analysis of your CV against a job
- tailor your CV to a job
- show your search stats and your credit balance

Your CV text is used only for the run you ask for and is never stored. Analyses use your CurriClean credits; nothing is bought through Claude.

You sign in on curriclean.com (email, Google, GitHub or Microsoft) and click Allow; your password never passes through Claude. Claude can't buy credits, see payments or change your account. Disconnect at any time under Credits & billing → Connected AI apps.
```

- **Categories**: Productivity (plus a career/jobs category if the list has one).
- **Icon**: leave it: the directory shows the favicon of api.curriclean.com.

**Author name**
```
Rubrion
```

**Author URL**
```
https://rubrion.ai
```

**Documentation**
```
https://curriclean.com/connect-ai
```

**Support**
```
hello@rubrion.ai
```

**Privacy policy**
```
https://curriclean.com/privacy
```

## 4. Test & launch

**Use case 1**
```
Find open jobs that fit my CV and save one
```

**Example prompt 1**
```
Find remote senior backend jobs in Brazil that fit my CV and save the best one to CurriClean. My CV: Alex Morgan, Backend Engineer, 6 years of Python, FastAPI and PostgreSQL, AWS, led a team of 3.
```

**Use case 2**
```
Check how well my CV fits a saved job
```

**Example prompt 2**
```
Run a fit analysis of my CV against my saved Senior Backend Engineer application and tell me my gaps and likely interview questions.
```

**Use case 3**
```
Tailor my CV and track the application
```

**Example prompt 3**
```
Tailor my CV to that job, then mark the application as applied.
```

**Prerequisites**
```
A free CurriClean account (email and password with a confirmed email, or Google, GitHub or Microsoft sign-in). No paid plan: fit analyses and CV tailoring use a free daily credit or prepaid credits bought on curriclean.com. Job search and saved applications need no credits.
```

- **Read/write capabilities**: Read and write.
- **Self-tested**: tick only after running every tool from the custom connector as the reviewer (`docs/store/sample-cv.md` as the CV).

## 5. Data handling

- API ownership: **We own the API** (CurriClean's backend; the job index is Rubrion Harvest, Rubrion's own service).
- Personal health data: **No**. Sponsored or promoted content: **No**.

## 6. Compliance

**Company name**
```
Rubrion (RUBRION TECH LTDA)
```

**Company website**
```
https://rubrion.ai
```

- Primary contact: a person's full name (not the company); email prefilled from the Claude account; Role optional; Anthropic contact blank.
- Policy acknowledgements: all 7 true (box 5 needs every tool description free of other tools' names beyond "from <tool>": `node scripts/claude-check.mjs`).

**Additional notes**
```
CurriClean is a tool for job seekers working on their own applications: analyze_fit and tailor_cv compare the signed-in user's own CV with a job they saved. It is not a hiring or candidate-screening tool and makes no decision about anyone. The CV text is used for that call only and never stored.

analyze_fit and tailor_cv spend CurriClean credits the user already holds (a free daily credit or credits bought on curriclean.com); nothing can be bought or paid through Claude. destructiveHint is true on update_application and delete_application, and on analyze_fit and tailor_cv because they replace the analysis or tailored CV stored on the application.

find_jobs and get_job read Rubrion Harvest, Rubrion's own index of public job postings. Job search has abuse limits: 30 searches and 100 full postings per account per day, and get_job / save_job open only postings the account received from find_jobs in the last 24 hours.

A reviewer account with demo data is available on request.
```

## 7. Review and submit

Submit for review. If Anthropic emails for Verified review access, send the reviewer account (README.md); never in the portal.

## Tools (not a portal field)

Read by `scripts/claude-check.mjs`. All 12 tools have a title and the three hints.
- Read tools: find_jobs, get_job, list_applications, get_application, get_stats, get_credits.
- Write tools: save_job, create_application, update_application, delete_application, analyze_fit, tailor_cv.
