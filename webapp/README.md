# Web app standard

How a Rubrion product is built and run. A product is one web app that every
other surface reuses: the [mobile](../mobile/) and [desktop](../desktop/) apps
are thin shells that load the production site, so a web deploy updates all of
them at once.

Reference implementation: `rubrion/gestus`. When this page and Gestus disagree,
Gestus is the newer decision. Update this page.

## Repository layout

One repo per product. One folder per deployable unit, named
`<product>-<role>`, each with its own `package.json`, `wrangler.jsonc` and
committed `worker-configuration.d.ts` (`wrangler types`). No root workspace
tooling; a root `package.json` only for the cross-app e2e suite.

| Folder | What it is | Host |
|---|---|---|
| `<p>-web-client` | the app (signed-in product) | `app.<domain>` |
| `<p>-api` | HTTP API, auth, billing webhooks, cron, queues | `api.<domain>` |
| `<p>-agent` | AI assistant (Mastra), **no public route**: reached only by service binding from the API | — |
| `<p>-landing` | marketing site, legal pages, download page | apex `<domain>` |
| `<p>-admin` | staff back office, behind Cloudflare Access | `admin.<domain>` |
| `<p>-app` | Capacitor shell for the stores, see [`mobile/`](../mobile/) | — |
| `<p>-desktop` | Tauri shell, see [`desktop/`](../desktop/) | files on `baixar.<domain>` |
| `docs/adr/` | architecture decisions, one file each | — |
| `e2e/` + `playwright.config.ts` | cross-app Playwright suite | — |
| `proposta/scope.yml` | the client board's source ([rubrion/delivery](https://github.com/rubrion/delivery)) | — |

Start with `web-client` + `api` + `landing`. Add `agent`, `admin`, `app` and
`desktop` when the product needs them; small products may keep landing and app
in one Worker, but split as soon as the app has its own release pace.

## Stack

| Layer | Standard |
|---|---|
| Runtime | Cloudflare Workers for everything (no Pages). Node 22+ for tooling (pin in `.tool-versions`). npm |
| Web client | Astro host + React 19 SPA (`src/app/`), TanStack Router + TanStack Query, Tailwind v4, shadcn/ui. Domain rules that the API also enforces are mirrored in a small `dominio/` module and tested on both sides |
| API | Hono on Workers. D1 (SQL migrations in `migrations/`, prepared statements; multi-tenant tables scoped by tenant in one helper, never by hand in each query). R2 for files, Queues for background work, Vectorize when there is search over documents, KV only for caches |
| Auth | Better Auth in the API's D1: email + password, magic link, Google as an option (hidden inside the app shells, Google blocks OAuth in web views). Staff tools behind Cloudflare Access |
| Payments | Brazil: Asaas (Pix, boleto, card, NFS-e). International: Stripe. The API owns plans and refuses checkout coming from a store shell |
| Email | Cloudflare Email Sending (`send_email` binding). Inbound/forwarding with Email Routing (`contato@<domain>`) |
| AI | Workers AI by default; Mastra agent through `@rubrion/mastra-cloudflare`. Bring-your-own provider key optional, stored encrypted (AES-GCM) per tenant |
| Bot protection | Turnstile on public forms (sign-up, contact) and Workers rate-limit bindings on auth endpoints |

## Cloudflare settings (every `wrangler.jsonc`)

- `account_id` of the Rubrion account; routes with `custom_domain: true`.
- `workers_dev: false`, `preview_urls: false` (no stray public URLs).
- `observability.enabled: true`; `upload_source_maps: true` on Workers with
  server code.
- Non-secret config in `vars`; secrets with `wrangler secret put` (piped from
  stdin, never on the command line).

## Deploy

- Each folder: `npm run deploy` (`astro build && wrangler deploy`, or
  `wrangler deploy --minify` for API/agent).
- Order when a change spans units: migrations → agent → API → web client →
  landing.
- D1 migrations: `npm run db:migrate:local` / `db:migrate:remote`
  (`wrangler d1 migrations apply <DB> --local|--remote`). Every migration must
  work with the **previous** release still running (add columns, backfill, then
  remove later). Export the database (`wrangler d1 export`) before destructive
  ones.
- Production-only is fine at the start (`main` → prod). When a product has
  paying users and more than one developer, add `env.staging` in wrangler and a
  `develop` branch → staging; `main` stays prod and moves only by fast-forward
  from `develop` (`git push origin develop:main`). Never a `production` branch:
  `main` is production everywhere, and the store apps release from version tags
  on `main` ([`../mobile/`](../mobile/)). Reference: `rubrion/rubry-monorepo`
  (`promote.yml`, and `sync-develop.yml`, which merges the release engine's
  version bumps on `main` back into `develop`).

## Secrets

- Source of truth: Infisical (`infisical.rubrion.ai`), one project per product,
  one folder per Worker (`/<p>-api`, `/<p>-agent`…), envs `prod` (+ `staging`).
  Use the `infisical-secrets` skill.
- Local: `.dev.vars` (gitignored) with a committed `.dev.vars.example` listing
  every name.
- Shared org credentials (Play service account, GitHub App key) live in the
  `infra` project and are copied per app, never re-created.

## Quality gates

- API: Vitest with `@cloudflare/vitest-pool-workers` against a real local D1.
  Always a tenant-isolation test (one tenant can never read another).
- Web client: Vitest + Testing Library + jsdom; `tsc --noEmit` + `astro check`.
- e2e: Playwright at the root, desktop / tablet / mobile projects, axe-core
  accessibility checks, against mocked API responses.
- One GitHub Actions workflow (`e2e.yml`) running all three gates on every push.
- Before reporting a fix: tests green, deployed, and the real endpoint checked
  (`curl`); screens are validated by the client, not by agent browser runs.

## Store and shell hooks the web app must have

The shells identify themselves in `navigator.userAgent`; the web client has one
small module (`lib/appLoja.ts` in Gestus) with the checks and its tests.

| Marker | Set by | Web app must |
|---|---|---|
| `<Product>App` | Capacitor `appendUserAgent` | hide plans, checkout and any digital purchase (store rules), hide Google sign-in; the API also rejects checkout for this UA |
| `<Product>Desktop` | Tauri init script | hide Google sign-in; payments stay |

Also required before any store submission:

- Public **privacy policy** and **account deletion** pages on the landing
  (`/privacidade`, `/excluir-conta`), plus in-app account deletion.
- A **review account** with demo data and every paid feature on, password in
  Infisical (`REVIEW_*`), never in docs or chat.
- `manifest.webmanifest` + icons on the web client, so browsers offer "Install
  app" as the zero-download option.
- Store assets and answers in `<p>-app/store/` (`play-console-listing` skill).

## Versioning and docs

- Conventional Commits. Mobile/desktop versions bumped by the **Mobile release**
  workflow template ([`workflow-templates/`](../workflow-templates/)).
- UI, docs and commit text in the product's market language (pt-BR for Brazil;
  add EN when the product sells abroad).
- Each folder has a README: what it is, how to run, deploy, test. Decisions in
  `docs/adr/`. A root `CLAUDE.md` with the product's working rules (deploy
  policy, who validates screens, what needs asking first).
- Client progress PDF and roadmap from `proposta/scope.yml` (board-snapshot
  workflow template).

## New product checklist

1. Repo from the layout above; Cloudflare zone for `<domain>`; Infisical project.
2. `api`: Hono + D1 + Better Auth, `.dev.vars.example`, isolation test.
3. `web-client`: Astro + React SPA, the shell-detection module, web manifest.
4. `landing`: home, `/privacidade`, `/excluir-conta`, `/baixar` when desktop exists.
5. Email: Email Routing for `contato@`, Email Sending for transactional mail.
6. CI: `e2e.yml`; board snapshot if there is a client board.
7. Stores: [`mobile/`](../mobile/) (Codemagic) and [`desktop/`](../desktop/)
   (Tauri), plus the review account.
8. Videos: `onboarding-video` / `promo-video` skills ([`skills/`](../skills/)).
