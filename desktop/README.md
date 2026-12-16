# Tauri desktop app (Windows, macOS, Linux)

A copy-paste **template** for shipping a web app as a desktop app: one native
window that loads the production site. It is the desktop counterpart of
[`mobile/`](../mobile/) and follows the same idea:
the shell is thin, and **every deploy of the web client already updates the
app**. A new desktop build is only needed when the shell itself changes.

- **Canonical live reference:** `rubrion/gestus` → `gestus-desktop/` and
  `.github/workflows/desktop.yml`, with the download page in
  `gestus-landing/src/pages/baixar.astro`.
- Size: ~5–10 MB per installer (uses the system web view: WebView2 on Windows,
  WKWebView on macOS, WebKitGTK on Linux).

## What the shell does

| Behavior | How |
|---|---|
| Opens a local page first (`www/index.html`), which goes to the site when online and shows "offline, retrying" every 5 s when not | `frontendDist: ../www` |
| Only the app host navigates inside the window; any other link opens in the system browser. `window.open("", "_blank")` from the site itself (print, invoices) opens an app window | `on_navigation`, `on_new_window`, `fica_dentro()` (unit-tested) |
| The site detects the shell through a marker in `navigator.userAgent` (JS only; the HTTP header stays standard) and hides **Google sign-in** (Google blocks OAuth in embedded web views). Payments stay visible: there is no store rule outside the stores | `initialization_script(MARCA)`; in the web client, a `emInvolucro()` helper next to the Capacitor one |
| Downloads go to the Downloads folder without overwriting, then the folder opens on the file | `on_download`, `livre()` (unit-tested) |
| One instance only; a second launch focuses the open window. Size and position are remembered | `single-instance`, `window-state` plugins |
| **Starts with the computer**, on by default the first time it runs, and starts minimized when the system launches it. The tray icon has a ticked **"Open at startup"** item to turn it off. The portable exe rewrites its path at each launch, so moving it doesn't break startup | `autostart` plugin + `--ao-iniciar` arg, `preparar_inicio()`, `bandeja()` |
| Microsoft Store build: startup comes from the MSIX `StartupTask` instead (user turns it off in Settings → Apps → Startup) and the tray item is hidden | `da_loja()`, `msix/AppxManifest.xml` |
| The remote site gets **no** native permission (no IPC) | `capabilities/default.json` = `core:default` for the local page only |

## Outputs (CI)

`.github/workflows/desktop.yml` builds on the three OSes on every push touching
the desktop folder, and publishes stable names to an R2 bucket behind
`https://baixar.<domain>/`:

| File | Notes |
|---|---|
| `<App>-Windows-instalador.exe` | **The default.** NSIS, per-user, no admin prompt |
| `<App>-Windows.msi` | for IT / managed installs |
| `<App>-Windows-portatil.exe` | runs without installing. **Keep it low-key** on the download page (one line under "good to know" for people without install rights); the installer is what we want users on |
| `<App>-macOS.dmg` | universal (Apple Silicon + Intel) |
| `<App>-Linux.AppImage`, `<App>-Linux.deb` | |
| `<App>-1.0.<run>.0.msix` | **not published**: workflow artifact `*-windows-loja`, uploaded by hand to Partner Center |

## Signing — what each warning costs to remove

| Platform | Without signing | Cheapest fix |
|---|---|---|
| Windows (direct download) | SmartScreen "Windows protected your PC" → *More info → Run anyway* | **Microsoft Store (free).** Developer account is free for individuals; the Store re-signs the MSIX, so Store installs show no warning. Direct downloads still warn. Alternatives: Azure Artifact Signing, US$9.99/month, but identity validation only for orgs in US/Canada/EU/UK (a Brazilian CNPJ does not qualify); OV certificate ~US$200–400/year, and since 2024 even EV certificates build SmartScreen reputation over downloads instead of skipping it on day one |
| macOS | Gatekeeper refuses the `.dmg` (user must go to Privacy & Security → *Open Anyway*) | Apple Developer Program, US$99/year: Developer ID certificate + notarization (App Store Connect API key), all set by [`store-secrets/`](../store-secrets/) |
| Linux | nothing | — |

## Use it

UI strings and code comments are in pt-BR (our market). Translate the tray
menu, offline page and installer language if the app targets another one.


1. Copy `app/` into the monorepo as `<app>-desktop/`, and `desktop.yml` to
   `.github/workflows/desktop.yml`.
2. Replace every `CHANGE_ME_*` (grep for it):
   - `CHANGE_ME_host` — the app host (`app.example.com`), in `src/lib.rs` and
     `www/index.html`.
   - `CHANGE_ME_ua_marker` — the user-agent marker (`ExampleDesktop`); make the
     web client read it.
   - `CHANGE_ME_app_name` — display name (window title, tray, manifest, file names).
   - `CHANGE_ME_crate` — the Rust package name; it becomes the exe name
     (`<crate>.exe`).
   - `CHANGE_ME_identifier` — reverse-DNS id (`br.com.example.desktop`); keep it
     different from the mobile app id.
   - `CHANGE_ME_publisher`, `CHANGE_ME_homepage`, descriptions.
   - `CHANGE_ME_desktop_dir`, `CHANGE_ME_bucket`, `CHANGE_ME_cf_account` in the
     workflow.
3. Icons: `npx tauri icon <square 1024 png>` (reuse the mobile `assets/icon-only.png`).
   It also writes the `StoreLogo`/`Square*Logo` files the MSIX step copies.
4. Brand the offline page (`www/index.html`): logo SVG, colors, copy.
5. Web client: add the marker check (hide Google sign-in inside the shell) and a
   `manifest.webmanifest`, so browsers can also offer "Install app".
6. Downloads bucket: create the R2 bucket and attach the custom domain
   `baixar.<domain>`. Create an **account API token** with only *Workers R2
   Storage Bucket Item Read* + *Write*, scoped to that bucket. Repo secrets:
   `R2_ACCESS_KEY_ID` = the token id, `R2_SECRET_ACCESS_KEY` = sha256 of the
   token value (`printf '%s' "$TOKEN" | sha256sum`). The workflow uploads over
   the S3 API with `aws s3 cp`: wrangler's `r2 object put` uses the REST API,
   which only accepts account-wide R2 write. Keep copies in Infisical
   (`infra` · `prod` · `/<app>-desktop`).
7. Download page on the landing site: detect the OS and suggest **one** file
   (Windows → installer), list the rest, and explain the SmartScreen / Gatekeeper
   steps plus how to turn off "open at startup".

### Microsoft Store (optional, removes SmartScreen for Store installs)

1. Partner Center: create the developer account (free for individuals), then
   **reserve the app name**.
2. Product → *Product identity*: `Package/Properties/DisplayName` (the reserved
   name), `Package/Identity/Name`, `Package/Identity/Publisher` (`CN=...`) and
   `Package/Properties/PublisherDisplayName` go to the repo **variables**
   `MSIX_DISPLAY_NAME`, `MSIX_IDENTITY_NAME`, `MSIX_PUBLISHER`,
   `MSIX_PUBLISHER_DISPLAY_NAME`, through [`store-secrets/`](../store-secrets/).
   The Store refuses a package whose display name isn't a reserved name; the
   plain brand name is often taken, so reserve the store title (e.g. the Play
   listing title). Without them the MSIX builds with placeholders and the job
   warns. Skill `microsoft-store-listing` writes every Partner Center answer.
3. Run the workflow, download the `*-windows-loja` artifact, upload the
   **unsigned** `.msix` in the submission. The version is `1.0.<run number>.0`, so
   every run is higher than the last (the Store requires it; last number must be 0).
4. Submission answers: the app needs `runFullTrust` (it is a desktop app); the
   web content is remote, say so in the notes for certification and give the
   review login (same reviewer account as Play, see the `play-console-listing`
   skill). Non-game apps may keep their own payment provider in the Store.

### macOS signing (optional)

Repo secrets `APPLE_CERTIFICATE` (base64 `.p12` of a *Developer ID Application*
certificate, not the Apple Distribution one), `APPLE_CERTIFICATE_PASSWORD`,
`APPLE_SIGNING_IDENTITY`, and for notarization the App Store Connect API key:
`APPLE_API_ISSUER`, `APPLE_API_KEY`, `APPLE_API_KEY_P8` (fallback: `APPLE_ID`,
`APPLE_PASSWORD`, `APPLE_TEAM_ID`). [`store-secrets/`](../store-secrets/)
makes the certificate from a CSR (no Mac needed) and sets all of them, plus the
`MSIX_*` variables. The workflow unsets empty ones, so it builds unsigned until
they exist.

## Develop

Node 22+ and Rust (rustup). Linux: `libwebkit2gtk-4.1-dev librsvg2-dev
libappindicator3-dev`.

```bash
npm install
npm run dev      # dev window
npm run build    # installers in src-tauri/target/release/bundle/
cd src-tauri && cargo test
```

## Gotchas met so far

- `tauri_plugin_autostart::Builder::macos_launcher()` exists only when compiling
  for macOS: calling it breaks the Windows/Linux builds. The default
  (`LaunchAgent`) is the right one anyway.
- Inside an MSIX, HKCU writes are virtualized per package, so the registry
  `Run` key from the autostart plugin does nothing: use the manifest
  `StartupTask`.
- On macOS, `DownloadEvent::Finished` comes with an empty `path`: keep the
  destination from `Requested`.
- AppImage: the autostart plugin already uses `$APPIMAGE` as the path (not the
  temporary mount).
