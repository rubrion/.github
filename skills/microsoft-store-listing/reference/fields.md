# Partner Center: every step and field

Order follows Partner Center (Apps and games → product → submission). pt-BR labels in parentheses where the person uses Partner Center in Portuguese. "Gestus" lines show a filled example (`rubrion/gestus`, `gestus-desktop/`, workflow `.github/workflows/desktop.yml`, Play answers in `gestus-app/store/play-console.md`). Partner Center relabels things now and then: if a label differs, match by meaning and keep the answer.

## 0. Enrollment (before Partner Center)

- **https://storedeveloper.microsoft.com** → sign up with a Microsoft account (personal MSA or work Entra ID; use the one the company will keep, it owns the apps).
- **Individual**: free, verified by ID + selfie, usually same day. Publisher name = your name.
- **Company**: one-time fee (check the current amount on the page), needs the company's legal name, address and a contact; Microsoft verifies **employment** and the **business** (documents, sometimes a call to the listed number). This takes days, sometimes weeks: start it before anything else. Publisher name = company name.
- When approved: https://partner.microsoft.com/dashboard → **Apps and games** (Apps e jogos) workspace.
- Gestus: company account `Rubrion`, publisher display name `Rubrion`.

## 1. New product and name (Novo produto → Reservar nome)

Apps and games → **+ New product** (Novo produto) → **MSIX or PWA app** (Aplicativo MSIX ou PWA) → name → **Check availability** → **Reserve product name**.

- Name ≤256 chars, unique across the whole Store (any publisher, any market). Reserved for 3 months; it lapses if nothing is submitted.
- More names can be reserved later (Product management → Manage product names); the listing per language picks one of them.
- The package `Package/Properties/DisplayName` **must equal a reserved name** or the upload fails ("The package display name doesn't match a reserved name"). In the workflow it is `vars.MSIX_DISPLAY_NAME`.
- Plain brand names are often taken. Prepare fallbacks: the Play title, brand + descriptor, brand + "para Windows"/"Desktop".
- Gestus: "Gestus" was taken; reserved **"Gestus — a IA do arquiteto"** (the Play title).

## 2. Product identity (Identidade do produto)

Product management → **Product identity**. Copy four values:

| Partner Center | Repo variable (via `store-secrets`) | Manifest |
|---|---|---|
| Package/Identity/Name (e.g. `12345Rubrion.Gestus`) | `MSIX_IDENTITY_NAME` | `Identity Name` |
| Package/Identity/Publisher (`CN=XXXXXXXX-XXXX-...`) | `MSIX_PUBLISHER` | `Identity Publisher` |
| Package/Properties/PublisherDisplayName | `MSIX_PUBLISHER_DISPLAY_NAME` | `PublisherDisplayName` |
| the reserved name | `MSIX_DISPLAY_NAME` | `Properties/DisplayName` |

Also shown: Package Family Name (PFN), Store ID (`9N...`), Store link (`https://apps.microsoft.com/detail/<StoreID>`) — useful for the download page.

Set them with `store-secrets` (never by hand in GitHub): fill the `MSIX_*` lines of `secrets.env`, `node <rubrion/.github>/store-secrets/store-secrets.mjs apply <dir> --only github,infisical`. They also land in Infisical `<app project> · prod · /stores`. Then re-run the desktop workflow (`gh workflow run desktop.yml -R <repo>`); the MSIX step warns "placeholder identity" while they're missing.

## Submission: the click path

App overview (Apps and games → the product) → **Start submission** (first time) or **Update** (later; copies the previous submission). The submission page lists the sections; each turns *Complete* after **Save**. Fill them in this order: Pricing and availability → Properties → Age ratings → **Packages** → Store listings → Submission options → **Submit to the Store**. Packages must come before Store listings: the listing languages are read from the uploaded package.

## 3. Submission → Pricing and availability (Preços e disponibilidade)

| Field | Options | Gestus |
|---|---|---|
| Markets (Mercados) | all, or pick (Show options → Exclude all → tick → OK) | Brazil only at first (pt-BR only product); "all markets" when there's an English listing |
| Visibility (Visibilidade) | Public audience / Private audience (only listed accounts, with a link) | Public audience |
| Discoverability (Possibilidade de descoberta) | Make this product available and discoverable in the Store / Available but not discoverable (direct link only) | Discoverable |
| Schedule (Agendamento) | as soon as certified / date / stop acquisition | default |
| Pricing (Preço) → Base price | Free / a price tier | Free (the subscription is sold by the app's own provider) |
| Free trial | only for paid | — |
| Sale pricing | only for paid | — |

## 4. Submission → Properties (Propriedades)

| Field | Limit / options | Gestus |
|---|---|---|
| Category (Categoria) | one | Business (Negócios) |
| Subcategory (Subcategoria) | Business has: Accounting & finance, Collaboration, CRM, Data & analytics, File management, Inventory & logistics, Legal & HR, Project management, Remote desktop, Sales & marketing, Time & expenses | Project management (alt: Productivity, no subcategory) |
| Privacy policy URL | required when the app handles personal data (any account does) | `https://gestus.app.br/privacidade/` |
| Website | optional | `https://gestus.app.br` |
| Support contact info | email or URL, required | `contato@gestus.app.br` |
| Game settings / Display mode | games / Xbox only | — |

**Product declarations** (Declarações do produto):
- *This app allows users to make purchases, but does not use the Microsoft Store commerce system.* — tick when billing is visible in the shell (Rubrion desktop apps: yes).
- *This app has been tested to meet accessibility guidelines.* — only if really tested (axe runs count only if they cover the main flows).
- *Customers can install this app to alternate drives or removable storage.* — leave ticked.
- *Windows can include this app's data in automatic backups to OneDrive.* — leave ticked (the shell keeps only window state).
- *This app depends on non-Microsoft drivers or NT services.* — no.

**System requirements** (Requisitos do sistema), Minimum / Recommended: Touch screen, Keyboard, Mouse, Camera, NFC HCE, NFC Proximity, Bluetooth LE, Telephony, Microphone, Memory, DirectX, Video memory. Rubrion shells: Keyboard + Mouse minimum; Memory 4 GB minimum, 8 GB recommended; nothing else. The OS floor comes from the manifest (`MinVersion="10.0.17763.0"` = Windows 10 1809).

## 5. Submission → Age ratings (Classificações etárias) — IARC

1. **Use an existing IARC rating ID** (the Play certificate email carries one: same rating everywhere) or fill the questionnaire. Note the existing ID carries Play's "digital purchases = No"; when billing is visible on desktop, fill the questionnaire instead.
2. Email for IARC contact.
3. Category: *Reference, News, or Educational* / *Social Networking, Forums, Blogs and UGC* / *Content aggregators* / *Shopping / Commerce* / *Utility, Productivity, Communication, or Other* / *Game* / *Entertainment*.
4. Yes/No: violence, fear, sexuality, nudity, offensive language, controlled substances, crude humor, gambling (real and simulated); **users interact or exchange content**; **shares user location**; **digital purchases**; **unrestricted internet access** (web browser / search engine).
5. **Save and generate** → ratings per board (ESRB, PEGI, USK, ClassInd, ...); with purchases = Yes they carry an "In-App Purchases" notice.

Derive from code; desktop differs from Play in one answer: **digital purchases = Yes** when billing is visible in the shell.
Gestus: Utility, Productivity, Communication, or Other; all content questions No; users interact No (content stays inside the office, among colleagues; nothing public); location No; digital purchases **Yes** (subscription sold in the app via the site's own provider); unrestricted internet No (only `app.gestus.app.br` loads; other links open the system browser — `fica_dentro()` in `src-tauri/src/lib.rs`). Expected rating: everyone / Livre.

## 6. Submission → Packages (Pacotes)

Get the `.msix` (unsigned; the Store signs it):

```bash
R=<owner/repo>; C=<crate>          # Gestus: rubrion/gestus, gestus
ID=$(gh run list -R $R --workflow desktop.yml --branch main --status success -L 1 --json databaseId -q '.[0].databaseId')
gh run download $ID -R $R -n $C-windows-loja -D /tmp/$C-loja && ls /tmp/$C-loja
unzip -p /tmp/$C-loja/*.msix AppxManifest.xml | grep -E 'Identity|DisplayName|Resource |StartupTask|Capability'
```

(`<App>-1.0.<run>.0.msix`; artifacts expire after 90 days, re-run the workflow if gone.) When the person names a run, write the literal command with that id in the doc (`gh run download 49691769943 -R rubrion/gestus -n gestus-windows-loja -D /tmp/gestus-loja`). The identity must be the Product identity values, not the fallbacks `Rubrion.<App>` / `CN=Rubrion`. Gestus run 49691769943 → `Gestus-1.0.10.0.msix`, `Rubrion.GestusaIAdoarquiteto`, `CN=3FF24864-…`. The Tauri package holds only the exe, the manifest and three logos (`StoreLogo` 50×50, `Square44x44Logo`, `Square150x150Logo`).

Drag the file into Packages. Partner Center validates: identity name/publisher must match Product identity, DisplayName must be a reserved name, version must be higher than any previous upload and end in `.0`. Device family availability: **Windows 10/11 Desktop** only (manifest says `Windows.Desktop`). Leave "Let Microsoft decide whether to make this app available to future device families" ticked.

When the package declares `runFullTrust` (all Tauri shells do), a **Restricted capabilities** box appears here or under Submission options: answer with the text of section 9.

Updates: gradual package rollout (percentage) is available from the second submission.

## 7. Submission → Store listings (Listagens da Store) — per language

Languages come from the package (`<Resource Language>` in the manifest); each needs a listing. Gestus: pt-BR only (`Resource Language="pt-BR"`).

| Field | Limit / rule |
|---|---|
| Product name | pick one of the reserved names |
| Description (Descrição) | required, ≤10,000 chars; first lines show above the fold |
| What's new in this version (Novidades desta versão) | ≤1,500; empty on first submission is fine |
| Product features (Recursos do produto) | up to 20 bullets, ≤200 chars each |
| Screenshots (Capturas de tela) → Desktop | **required: ≥1**, up to 10 (4+ suggested); PNG; ≥1366×768 (1920×1080 or 3840×2160); ≤50 MB; caption ≤200 chars each; uploaded per language. Keep key content in the top two-thirds; no added logos or marketing text |
| Store logos → 1:1 app tile icon | 300×300 PNG; **strongly recommended** for apps; without it the Store uses the package logo (Tauri: 50×50) |
| Store logos → 1:1 box art | 1080×1080 or 2160×2160 PNG; optional for apps ("does not apply to apps"; games/Xbox) |
| Store logos → 2:3 poster art | 720×1080 or 1440×2160; optional for apps (games; required on Xbox) |
| 16:9 Super hero art | 1920×1080 or 3840×2160; optional; no text, no app UI |
| Trailers | optional, MP4/MOV 1920×1080 ≤2 GB, with a 1920×1080 PNG thumbnail |
| Short title | ≤50 chars (supplemental) |
| Sort title / Voice title | optional |
| Short description | ≤1,000 chars; shown at the top of the listing on Windows 10/11 when present |
| Additional system requirements | ≤200 per line; e.g. "Internet connection required" |
| Search terms (Termos de pesquisa) | up to **7**, each ≤30 chars; no other brands, no repeats of the name |
| Copyright and trademark info | ≤200 chars, e.g. `© 2026 Rubrion` |
| Additional license terms | optional; leave empty to use the standard Store license |
| Developed by | ≤255; optional, shows next to the publisher |

Metadata policy (Store Policies 10.1): text and images represent the app accurately; no rankings, prices, "best", keyword lists; screenshots must be the app on Windows, not phone captures or marketing composites that hide the UI.

Gestus pt-BR: Description from `gestus-app/store/listing.md` (full description, "toque" → "clique"), Product features = the six bullets of that description; Short description = the Play short description (76 chars); Search terms: `arquitetura`, `escritório de arquitetura`, `gestão de projetos`, `pranchas`, `entregáveis`, `controle de horas`, `cronograma`; Additional system requirements: "Conexão com a internet"; Copyright: `© 2026 Rubrion`. Graphics in `gestus-desktop/store/`: `tile-300.png`, `box-1080.png` (optional), `screens/1-inicio.png` … `5-agenda.png` (1920×1080: início, projeto, entregáveis, produção, agenda).

## 8. Submission → Submission options (Opções de envio)

| Field | Options | Rubrion default |
|---|---|---|
| Publishing hold options | Publish as soon as certified / Publish manually / Start publishing on a date | as soon as certified (manual for a coordinated launch) |
| Notes for certification (Observações para certificação) | ≤2,000 chars, English | see below |
| Restricted capabilities | text box, appears when the package declares `runFullTrust` | §9 |

Notes for certification, template (fill from code; password never in the file, see SKILL.md):

```
<App> is the Windows desktop app of <one-line what it is>. It is a native Win32 shell (Tauri 2, WebView2) whose content loads from https://<host>, so an internet connection is required; offline it shows a "no connection, retrying" page.

Test account (full access, paid plan active):
Email: <review email>
Password: <provided in the password field / below>
1. Launch the app and click "<Sign in label>".
2. Enter the email and password above and click "<button>".
3. <Where the main features are: menu items to open.>

Google sign-in is hidden inside the desktop app (Google blocks OAuth in embedded browsers); use email and password.
Subscriptions are sold through our own payment provider (non-game app, allowed by Store Policy 10.8); the review account already has the paid plan, no purchase is needed.

Native features beyond the website: tray icon, opens at Windows sign-in through the package StartupTask, minimized (user can turn it off in Settings > Apps > Startup), files downloaded from the app go to the Downloads folder and the folder opens, single instance, window size and position are remembered.
```

Gestus: host `app.gestus.app.br`, email `revisao@gestus.app.br`, password `REVIEW_PASSWORD` in Infisical project `cerne`, `prod:/gestus-api` (command in `gestus-app/store/play-console.md` §2.2); account "Ateliê Demonstração" on the Ateliê plan with 3 projects.

## 9. Restricted capability: runFullTrust

Question: *Why do you need the runFullTrust capability, and how will it be used in your product?* Template:

```
<App> is a desktop (Win32) application built with Tauri and the WebView2 runtime, packaged as MSIX with the Desktop Bridge. runFullTrust is required for any packaged Win32 executable (EntryPoint Windows.FullTrustApplication). The app uses it only to run its own window: a notification-area (tray) icon, saving files the user downloads into their Downloads folder, a single-instance lock and remembering window size and position. It does not install drivers or services, does not modify system settings and does not access other applications' data.
```

## 10. Store policy points (answers ready)

| Point | Answer |
|---|---|
| Payments outside Store commerce | Non-game apps may use their own payment provider for digital goods and subscriptions (Store Policies 10.8). Tick the product declaration (§4). Unlike Play and the App Store, the desktop shell keeps billing visible; the web client must not hide it for the desktop marker. |
| runFullTrust | §9. |
| Starts with Windows | Store build uses the manifest `StartupTask` (`Enabled="true"`), which the user turns off in Settings → Apps → Startup or Task Manager → Startup apps. The shell's own Run-key autostart and the tray toggle are disabled inside the package (`da_loja()`). The StartupTask launches the exe with no arguments, so the shell checks the activation kind (`AppInstance::GetActivatedEventArgs` → `ActivationKind::StartupTask`) to start minimized, like the `--ao-iniciar` flag of the direct installer. Say so in the notes. |
| Web content / "just a website" (Policy 10.1) | Name the native value (tray, startup, downloads, single instance, offline page) and that it's the same account as the web app. |
| Sign-in | Reviewer account reusable and not expiring; Google sign-in hidden in the shell, so the account must have a password. |

## 11. Submit and after

- **Submit to the Store** → status page: Pre-processing → Certification (security tests, content review) → Release. Usually up to 3 business days, first one slowest. Failures come with a report in the submission page; fix and resubmit (a new submission copies the previous one).
- **Store ID** (`9N…`, 12 chars) exists from the name reservation: Product management → Product identity. Links: `https://apps.microsoft.com/detail/<StoreID>` (web), `ms-windows-store://pdp/?productid=<StoreID>` (opens the Store app). Official badge: https://apps.microsoft.com/badge.
- **Every update**: each push touching the desktop folder builds `1.0.<run_number>.0` (always higher; last part 0). Partner Center → product → **Update** (new submission) → Packages → upload the new `.msix` and remove the previous one → Store listings → What's new → Submit. Remote content updates need no submission: only shell changes do.
- Keep the review login working (Microsoft retests updates with it).
- After it's live, put the Store link (`https://apps.microsoft.com/detail/<StoreID>`) on the download page as the first Windows option: Store installs show no SmartScreen warning. Gestus: `gestus-landing/src/pages/baixar.astro` — Store first under "Windows 10 e 11", the SmartScreen paragraph only for the direct installer, the `#sugestao` script suggests the Store on Windows, and the startup note says the Store build is turned off in Configurações → Apps → Inicialização.
