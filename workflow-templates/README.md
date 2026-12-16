# Org workflow templates

Templates offered to every repo in the org under **Actions → New workflow → "by
rubrion"**. Each is a `*.yml` paired with a `*.properties.json`.

| Template | What it does |
|---|---|
| **Mobile release (auto version bump)** (`mobile-release.yml`) | Auto-bumps an app's semantic version from Conventional Commits and tags it. |
| **Cloudflare Pages Deployment** (`cloudflare-pages-deployment.yml`) | Builds and deploys a static site / frontend to Cloudflare Pages. |
| **Board snapshot** (`board-snapshot.yml`) | On-demand client PDF of a project's GitHub board, from its `scope.yml` ([rubrion/delivery](https://github.com/rubrion/delivery)). |

---

## Codemagic store pipelines (not GitHub Actions)

The Android/iOS store build + publish runs in **Codemagic** (`codemagic.yaml` at
the repo root), which GitHub's template picker doesn't cover. Start a new native
app from:

- **Capacitor:** [`mobile/`](../mobile/)
  — copy its `codemagic.yaml`, replace the `CHANGE_ME_*`, follow its README.
- **Flutter:** copy `rubrion/avilink-monorepo/codemagic.yaml` (the live reference).

Both publish to a branch-derived Play track and pair with the **Mobile release**
versioning template above.

## Desktop apps (Windows, macOS, Linux)

For the desktop version of a web app (a Tauri window loading the production
site, with installers on `baixar.<domain>` and an MSIX for the Microsoft Store),
start from [`desktop/`](../desktop/):
copy `app/` and `desktop.yml`, replace the `CHANGE_ME_*`, follow its README.

---

## Mobile release — automatic app versioning

`mobile-release.yml` wires an app repo to the shared, framework-free engine
[`.github/workflows/mobile-version-bump.yml`](../.github/workflows/mobile-version-bump.yml).
On a push it derives the next semantic version from Conventional Commits since
the app's last tag, writes it into the app's version file, then commits and tags
it — **no PRs, no personal access tokens**. The commit is authored by the
**`rubrion` GitHub App** (App ID `1117691`).

The point: an app owner never hand-manages versions, and a brand-new app inherits
all of this by adding one file.

### What you get

- `feat` → **minor**, `fix` / `perf` → **patch**, `!` or `BREAKING CHANGE` → **major**.
- Version file **auto-detected** under `app-dir`: Flutter `pubspec.yaml`, or
  Capacitor / Node `package.json`. No per-repo adapter.
- One git tag per release, `<tag-prefix><version>` — the build (Codemagic) reads
  it for the `versionName` and the store "what's new".
- The build number / `versionCode` stays the build's job (Play's latest + 1); the
  engine only owns the semver **name**.

---

### One-time setup (once for the org)

The App (`rubrion`, App ID `1117691`) already exists. Do this once:

- **Generate the App private key** (GitHub App → Private keys → Generate a private
  key) and store it in **Infisical** as the single source of truth:
  project `infra` · env `prod` · path `/github-app` · secret
  `AUTOMATION_APP_PRIVATE_KEY`. Every app repo copies this one key; rotate it here.

> **Plan note:** on GitHub **Free**, private repos can't read **org-level** Actions
> secrets, so the key and the on-switch are set **per repo** (copied from
> Infisical — see the checklist). Upgrade to Team to share them org-wide instead.

Everything else — installing the App on the repo, branch bypass, the repo secret,
the `AUTO_RELEASE` switch — is per app repo (repo-scoped on Free anyway), in the
checklist below. The workflow stays dormant (skipped, not failed) until its repo
has both the secret and `AUTO_RELEASE=true`.

---

### When a new app repo is created (per-app checklist)

1. **Add the workflow**: Actions → New workflow → "by rubrion" → *Mobile release
   (auto version bump)* → Configure. This adds `.github/workflows/release.yml`.
2. **Edit four lines** in it:
   - `app-dir:` — folder holding `pubspec.yaml` / `package.json` (`.` for a
     single-app repo; e.g. `frontend`, `rubry-app`).
   - `tag-prefix:` — unique per app (e.g. `v`, `rubry-app-v`).
   - `on.push.paths:` — narrow to that app's folder.
   - `on.push.branches:` — the source-of-truth branch (the template fills in the
     default branch; change it if you release from `develop`).
3. **Install the App on this repo**: add it to the `rubrion` App's *selected
   repositories* (Org settings → GitHub Apps → `rubrion` → Configure; Contents:
   Read and write). If the release branch is protected, add the App to that
   branch's **bypass list**.
4. **Copy the key from Infisical into a repo secret, and flip the switch**:
   ```bash
   infisical secrets get AUTOMATION_APP_PRIVATE_KEY \
     --projectId 4dbb5673-ad94-406d-9363-4634c8763afa --env prod \
     --path /github-app --plain --silent \
     --domain https://infisical.rubrion.ai/api \
     | gh secret set AUTOMATION_APP_PRIVATE_KEY -R rubrion/<repo>
   gh variable set AUTO_RELEASE --body true -R rubrion/<repo>
   ```
   (Or paste the key from the Infisical UI into the repo's Actions **secret**
   `AUTOMATION_APP_PRIVATE_KEY`, and add the **variable** `AUTO_RELEASE=true`.)
5. Done. First push to the release branch = **bootstrap** (tags the current
   version, no bump); the next `feat` / `fix` / `perf` push bumps and tags.

---

### Notes

- Only commits that touch `app-dir` count toward the bump (a `feat:` elsewhere in
  a monorepo doesn't bump the app).
- The engine's own release commit (`chore(release): <tag>`) is skipped by the
  job's `if`, so it never loops. It is deliberately **not** marked `[skip ci]`:
  the release tag points at it, and Codemagic skips `[skip ci]` commits, which
  would silently drop the store release (`mobile/`: releases are tags).
- **Exotic stack** (not `pubspec.yaml` / `package.json`)? Pass a `version-script`
  input pointing at a repo script that implements `get` and `set <X.Y.Z>`.
- This automates **versioning only**. Building and publishing the binary stays
  per-stack (e.g. Codemagic), and consumes the version/tag the engine produces.

### Example callers

- avilink-monorepo — `app-dir: frontend`, `tag-prefix: v`, on `develop`.
- rubry-monorepo — `app-dir: rubry-app`, `tag-prefix: rubry-app-v`, on `main`.

---

## Board snapshot — the client's progress PDF

`board-snapshot.yml` wires a client project to the shared engine
[`.github/workflows/board-snapshot.yml`](../.github/workflows/board-snapshot.yml),
which runs [rubrion/delivery](https://github.com/rubrion/delivery)'s `snapshot` on
the project's `scope.yml`: a PDF in the Rubrion print theme with every stage, its
dates and what is done, in progress and planned, read from the board.

- **On demand** (Actions → Board snapshot → Run workflow): regenerated and
  committed next to the scope (`snapshot.out` / `snapshot.file`), with `[skip ci]`,
  and kept as a workflow artifact. Run it once the board is current: the PDF is
  only as true as the board.
- **R2** (`r2: true`): also uploads `<prefix>/<file>` (latest) and
  `<prefix>/<date>-<file>` to `snapshot.r2.bucket`.

### One-time setup (once for the org)

On the `rubrion` App (Org settings → GitHub Apps → `rubrion` → Permissions):
**Organization → Projects: Read**, **Repository → Issues: Read**, **Contents:
Read and write**, then accept the new permissions on the org installation
(Installed GitHub Apps → `rubrion` → Review request). Add **`rubrion/delivery`** to its selected repositories (the
engine checks it out with the App token).

### When a client project gets a board (per-repo checklist)

1. **scope.yml**: create it with the `rubrion-board-scope` skill (new board from a
   spec, or `scope-import` for an existing board), commit it.
2. **Add the workflow**: Actions → New workflow → "by rubrion" → *Board snapshot*
   → Configure. Set `scope:` to the file's path.
3. **Install the App on this repo** (selected repositories, as above). If the
   default branch is protected, add the App to its bypass list.
4. **Secret and switch**:
   ```bash
   infisical secrets get AUTOMATION_APP_PRIVATE_KEY \
     --projectId 4dbb5673-ad94-406d-9363-4634c8763afa --env prod \
     --path /github-app --plain --silent \
     --domain https://infisical.rubrion.ai/api \
     | gh secret set AUTOMATION_APP_PRIVATE_KEY -R rubrion/<repo>
   gh variable set BOARD_SNAPSHOT --body true -R rubrion/<repo>
   ```
5. **R2 (optional)**: `snapshot.r2` in scope.yml, `r2: true` in the caller, and the
   repo secrets `CLOUDFLARE_API_TOKEN` (R2 write on that bucket) and
   `CLOUDFLARE_ACCOUNT_ID`.
6. **Check**: Actions → Board snapshot → Run workflow; the PDF is in the run's
   artifacts and committed.
