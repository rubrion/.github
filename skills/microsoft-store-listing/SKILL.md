---
name: microsoft-store-listing
description: Generate every answer Microsoft Partner Center asks for when registering and publishing a Windows desktop app in the Microsoft Store (enrollment, reserve the name, product identity → MSIX_* variables, pricing and availability, properties, age ratings, packages, store listings per language, notes for certification, restricted-capability justification), derived from the app's own code, as a copy-paste file `<desktop-dir>/store/microsoft-store.md` plus a check of the Store graphics. Use when asked to "publish on the Microsoft Store", "fill Partner Center", "what do I put in the Store submission / age rating / runFullTrust justification", "Windows store listing", or when a Tauri desktop app's MSIX is about to be submitted. Windows counterpart of `play-console-listing`; pairs with the rubrion/.github `desktop` pipeline.
---

# Microsoft Store answers from the code

The person fills Partner Center by hand: the first submission and the name reservation have no API worth wiring for one app. Your job is the answers. Derive each one from the repo, never invent: a wrong identity value fails the package upload, and a vague runFullTrust or "it's just a website" note gets certification rejected.

Field-by-field catalog, limits and option lists: `reference/fields.md`. Read it before writing. Desktop screenshots: `scripts/desktop-shots.mjs`.

## 1. Gather facts (read, don't ask)

| Fact | Where |
|---|---|
| Desktop folder, crate name, display name | `<app>-desktop/src-tauri/tauri.conf.json` (`productName`, `identifier`), `Cargo.toml` (`name` → `<crate>.exe`) |
| Package manifest | `<app>-desktop/msix/AppxManifest.xml`: `Resource Language` (decides which listing languages the Store requires), `TargetDeviceFamily MinVersion`, `StartupTask`, `rescap:Capability` |
| What loads in the window | `HOST` in `src-tauri/src/lib.rs` (`fica_dentro()`): only the app host navigates inside, the rest opens in the browser |
| Shell behavior worth telling certification | `lib.rs` and the desktop README: tray, startup (`da_loja()` → StartupTask in Store builds; a StartupTask launch carries no arguments, so the shell detects it by activation kind and starts minimized), downloads, single instance, offline page `www/index.html` |
| Marker the site reads | `MARCA` in `lib.rs` (`<App>Desktop` in `navigator.userAgent`) and the web client helper (`emInvolucro()`): what the shell hides (Google sign-in) and what it keeps (billing) |
| Identity and version | `.github/workflows/desktop.yml` MSIX step: `vars.MSIX_*` fallbacks, version `1.0.<run_number>.0`, artifact name `<crate>-windows-loja` |
| The package that will be uploaded | download the artifact of the run (`gh run download <run-id> -R <repo> -n <crate>-windows-loja -D <dir>`) and read `unzip -p <dir>/*.msix AppxManifest.xml`: real `Identity Name`/`Publisher` (not the `Rubrion.<App>`/`CN=Rubrion` fallbacks), `DisplayName` = reserved name, language, capabilities. Put the run id and the file name in the doc |
| Repo variables already set | `gh variable list -R <owner/repo>` (names only matter: `MSIX_IDENTITY_NAME`, `MSIX_PUBLISHER`, `MSIX_PUBLISHER_DISPLAY_NAME`, `MSIX_DISPLAY_NAME`) |
| Purchases | billing pages in the web client; whether the marker hides them (desktop: it must not) |
| Sign-in methods, reviewer account | auth code; the Play file (`<app>-app/store/play-console.md`, section App access) already names the review account and the Infisical path of its password |
| Data, privacy policy, support contact, website | the Play file (privacy policy, contact email, website, IARC answers) or the same sources `play-console-listing` uses |
| Store texts | `<app>-app/store/listing.md` (name, short and full description), `whatsnew/<locale>.txt` |
| Graphics | `<app>-desktop/src-tauri/icons/` (Tauri output), `<app>-app/store/*.png` (Play), the source icon (`<app>-app/assets/icon-only.png`) |

Ask only what code can't tell you: account type (individual or company) and whether it is already enrolled, markets, and whether the plain brand name is still free (the person sees it only when reserving).

## 2. Close the gaps before writing

- **Identity in the workflow.** The MSIX step must read all four `vars.MSIX_*` (older copies of the template lack `MSIX_DISPLAY_NAME`; port it from rubrion/.github `desktop/desktop.yml`). Values go to the repo through `store-secrets` (`MSIX_*` section of `secrets.env`, then `apply --only github,infisical`), never typed into the GitHub UI.
- **Listing language = package language.** Every `<Resource Language>` in the manifest needs a Store listing in that language. To list in English too, add `<Resource Language="en-US" />` first.
- **Startup must be user-controllable.** Store build: `StartupTask` in the manifest (Settings → Apps → Startup) and no Run-key autostart (`da_loja()` skips it). If the shell has no `da_loja()` guard, add it before submitting.
- **Billing stays visible.** Non-game apps may use their own payment provider in the Store (the Play and App Store builds hide it). If the web client hides billing for the desktop marker, that's a bug to fix, not a listing answer.
- **Reviewer login** reusable and non-expiring, with paid features unlocked: reuse the Play review account. If it signs in with Google only, it won't work here (Google sign-in is hidden in the shell).
- **Graphics**: see step 4. Screenshots must show the desktop app, not phone captures.

## 3. Write `<desktop-dir>/store/microsoft-store.md`

Same shape as the Play file: a status table first (what exists, what's missing), then one section per Partner Center step in its order, each field with its exact English label (give the pt-BR label too when the person uses Partner Center in Portuguese), the answer ready to paste, and the character count when limited. Order:

1. **Enrollment and workspace**: storedeveloper.microsoft.com, individual vs company (company identity and employment verification takes days: start it first), then Partner Center → **Apps and games**.
2. **New product → MSIX or PWA app → reserve the name.** Give the brand name and two or three fallbacks from the existing listing (the Play title, e.g. "Gestus" was taken and "Gestus — a IA do arquiteto" was the fallback). Explain that the package `Properties/DisplayName` must equal a reserved name, which the workflow takes from `MSIX_DISPLAY_NAME`.
3. **Product identity** (Product management → Product identity; skip 1–3 when the product is already reserved and the variables are set: say so in the status table): the four values `Package/Identity/Name`, `Package/Identity/Publisher` (`CN=...`), `Package/Properties/PublisherDisplayName` and the reserved `DisplayName`, the `MSIX_*` variable each goes to, and the `store-secrets` command. Then re-run the desktop workflow so the MSIX carries them.
4. **Submission, click by click**: one numbered list from the app overview (**Start submission**) to **Submit to the Store**, one step per click or field, with the answer inline. Sections in this order: Pricing and availability; Properties; Age ratings (each IARC answer in a table, with the reason); Packages (exact `gh run download <run-id>` command; device families); **then** Store listings per language (the listing languages only appear after the package is uploaded, so Packages goes first); Submission options (publishing hold, Notes for certification, restricted-capability justification). End with the status flow (Pre-processing → Certification → Release).
5. **Store policy points** the reviewer may raise, with the answer ready: own payment provider (non-game app), `runFullTrust`, startup task the user can turn off, remote web content with native value beyond the website.
6. **Graphics** table: each required asset, file name, size, exists or missing.
7. **After submitting**: certification time; where the Store ID is (Product identity; it exists from the name reservation); the link `https://apps.microsoft.com/detail/<StoreID>`; what to change on the download page (describe, don't edit: Store link first for Windows, SmartScreen note only for the direct installer, OS-detect suggestion, how to turn startup off in the Store build); updates: every push to the desktop folder builds `1.0.<run>.0`; **Update** → Packages → upload the newer `.msix` (remove the old one) → What's new → submit.

Rules for the text:
- Secrets (review password) are never written into the file or chat. Name the secret and give the command that prints it locally (`! infisical secrets get NAME --plain ...`), as the Play file does. In the notes put a `Password: <SECRET_NAME>` placeholder the person replaces, and give the character count without it.
- Notes for certification are in English, ≤2000 chars, step by step: what the app is, that content loads from `https://<host>` (needs internet), login, what to click to reach the paid features, and what the native shell adds.
- The runFullTrust justification is concrete: Tauri/WebView2 desktop app packaged from a Win32 exe; tray icon, file downloads into the Downloads folder, single instance, startup task. No broader access.
- Store descriptions: plain claims the app delivers; no "best", rankings, prices or keyword stuffing; don't name other platforms. Reuse `listing.md` text, adapted to desktop (no "tap").
- Search terms: at most 7, each ≤30 chars, no brand names of others.

## 4. Graphics

List what exists and its size, then what's missing:

```bash
file <app>-desktop/store/*.png <app>-app/store/*.png <app>-desktop/src-tauri/icons/Square*Logo.png <app>-desktop/src-tauri/icons/StoreLogo.png
```

What Partner Center actually requires for an app (not a game, not on Xbox), per Microsoft's "Screenshots and images" page:

- **Required**: one desktop screenshot, PNG ≥1366×768 (aim for 4–6 at 1920×1080, uploaded again in each listing language).
- **Strongly recommended**: 1:1 app tile icon 300×300. Without it the Store shows the package's `StoreLogo.png` (50×50 in Tauri output: blurry).
- **Optional**: 1:1 box art (1080 or 2160) and 2:3 poster art (720×1080 / 1440×2160) — "does not apply to apps", they matter for games and Xbox; 16:9 super hero art (no text, no app UI); trailers.

Logos come from the source icon on the brand background. Don't upscale: a 1024 source gives 1080 box art, not 2160. `magick` (IM7) may be missing; IM6 `convert` takes the same arguments:

```bash
convert <app>-app/assets/icon-only.png -filter Lanczos -resize 300x300   -depth 8 -strip <app>-desktop/store/tile-300.png
convert <app>-app/assets/icon-only.png -filter Lanczos -resize 1080x1080 -depth 8 -strip <app>-desktop/store/box-1080.png   # optional
```

Screenshots: propose generating them with Playwright at 1920×1080 on the reviewer account, with the desktop marker in the user agent so the page looks like the shell:

```bash
node ~/.claude/skills/microsoft-store-listing/scripts/desktop-shots.mjs <config.json>
```

The config (format at the top of the script) lists the login steps and the pages to capture; passwords come from env vars, filled with `infisical secrets get ... --silent` in the same command, never echoed. Write it in the scratchpad, not the repo. Output: `<out>/<prefix><n>-<name>.png` (prefix defaults to `<locale>-`; `"prefix": ""` gives `1-inicio.png`; Rubrion apps use `out: <app>-desktop/store/screens`).

- `"playwright": "<repo>/"` points at a checkout with `playwright` in `node_modules`. If launch fails with "Executable doesn't exist … chromium_headless_shell-NNNN", the browser revision doesn't match that package: `cd <repo> && npx playwright install chromium`.
- `"loginPath": "/entrar"` makes a shot fail instead of saving the login page when the session drops.
- Login `waitForURL` takes `re:<regex>` (e.g. `re:^(?!.*/entrar)` = "left the login page"), since apps land on `/` after sign-in.
- Pages that poll never reach `networkidle`; the script falls back to `load` after 20 s, then waits `delay` (default 1.5 s).
- Find dynamic ids first (a project path like `/projetos/9`) by listing links after login, then hard-code them in the config.
- Look at every shot. Demo data is often thin in the current week (an empty agenda): use a `steps` click to move to a week that has entries (e.g. the mini-calendar day button by its `aria-label`), without creating anything. Navigation only: no clicks that save.

Show the person the shots before they upload.

## 5. Check

- `file <desktop-dir>/store/*.png`: every required graphic exists at the right size.
- Character counts within limits (`wc -m`).
- Privacy policy and website return 200 (`curl -sI`).
- `gh variable list` shows the four `MSIX_*` names, and the latest desktop run has no "placeholder identity" warning.
- Review login works on production (sign in once in a browser; don't print the password).

Then tell the person what's left that only they can do, in order (enroll, reserve the name, copy identity into `store-secrets` and apply, re-run the workflow, fill the submission from the file, upload the `.msix`, submit; certification usually takes up to 3 business days), then update the download page with the Store link once it's live.
