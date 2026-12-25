# App Store Connect: every step and field

Order follows App Store Connect for a new iOS app. pt-BR labels in parentheses (App Store Connect in Portuguese; Apple renames labels now and then, so match by position when one differs). "Gestus" lines show a filled example (`rubrion/gestus`, `gestus-app/`, a Capacitor shell over `app.gestus.app.br`, pt-BR only, iPhone + iPad).

## 0. Before App Store Connect

- **Apple Developer Program** membership: individual or organization. The seller name in the store is the account's legal name; organization accounts need a D-U-N-S number.
- **Agreements**: the Free Apps agreement is automatic. Paid apps or in-app purchases need the Paid Apps agreement, tax and banking (Business). A Rubrion web shell sells nothing inside the app, so none of that.
- **Credentials**, set by `rubrion/.github` `store-secrets/`, never by hand: App Store Connect API key (`APP_STORE_CONNECT_ISSUER_ID`, `APP_STORE_CONNECT_KEY_IDENTIFIER`, `APP_STORE_CONNECT_PRIVATE_KEY`) and `CERTIFICATE_PRIVATE_KEY` (one per Apple account, Infisical `infra · prod · /apple`, reused by every app) in the app's Codemagic env group. `store-secrets apply` also registers the bundle id. Gestus: env group `gestus`, bundle id `br.app.gestus`.
- **Info.plist** (`ios/App/App/Info.plist`), checked by the Preflight step of `ios-appstore`: `NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`, `NSMicrophoneUsageDescription` in the app's language; `ITSAppUsesNonExemptEncryption` = `false`; `UIRequiredDeviceCapabilities` = `arm64`; `CFBundleShortVersionString` = `$(MARKETING_VERSION)`; `CFBundleVersion` = `$(CURRENT_PROJECT_VERSION)`; `CFBundleDevelopmentRegion` = the app's language. On iPad, `UISupportedInterfaceOrientations~ipad` must list all four orientations (or set `UIRequiresFullScreen`), or the upload fails validation.

## 1. New App (Novo app) — Apps → +

| Field | Limit / options | Gestus |
|---|---|---|
| Platforms (Plataformas) | iOS, macOS, tvOS, visionOS | iOS |
| Name (Nome) | 30 chars, unique across the App Store | `Gestus — a IA do arquiteto` (26) |
| Primary Language (Idioma principal) | locale list; the fallback listing for countries without a localization | Portuguese (Brazil) |
| Bundle ID (ID do pacote) | dropdown of ids registered in the account; **can't change** | `br.app.gestus` |
| SKU | internal code, never shown in the store, unique in the Apple account, **can't be changed later**; letters, numbers, `-`, `_`, `.`. Convention: `<app>-ios` | `gestus-ios` |
| User Access (Acesso de usuário) | Full Access (Acesso total: every App Store Connect user of the team sees the app) / Limited Access (only users picked per app; for hiding it from agencies or clients sharing the account). Default Full Access | Full Access |

If the name is taken (even by an unpublished app), App Store Connect refuses it; the display name on the home screen (`CFBundleDisplayName`) can stay short (`Gestus`).

## 2. App Information (Informações do app) — General

| Field | Limit / options | Gestus |
|---|---|---|
| Name (localized) | 30 | as above |
| Subtitle (Subtítulo) | 30; indexed for search, so don't repeat the name | `Projetos, pranchas e prazos` (27) |
| Category (Categoria) — Primary | one from Apple's list | Business (Negócios) |
| Secondary (Secundária) | optional | Productivity (Produtividade) |
| Content Rights (Direitos de conteúdo) | "Does your app contain, show, or access third-party content?" Yes (and you have the rights) / No | No: the app shows only what the user's own office enters |
| Age Rating (Classificação etária) | questionnaire below | 4+ |
| Digital Services Act (EU) | trader / not a trader; a trader's address, phone and email are shown publicly in the EU storefronts. Needed only to distribute in the EU | Brasil only: can be skipped until EU distribution |
| License Agreement (Contrato de licença) | Apple's standard EULA by default, or a custom one | standard |

### Age rating questionnaire (current, 2025 onward: ratings 4+, 9+, 13+, 16+, 18+)

Content questions are None / Infrequent / Frequent; capability and control questions are Yes / No.

| Step | Questions | Gestus |
|---|---|---|
| In-App Controls | Parental controls; age assurance (age verification) | No, No |
| Capabilities | Unrestricted web access (a browser or any site inside the app; 16+); user-generated content broadly distributed; social media (feed, 13+); messaging and chat between users; shared location; advertising | No (only `allowNavigation` loads, every other link opens Safari); No (content stays inside the user's own office team, nothing public); No; No (the AI assistant talks only to its user: not chat between users); No; No |
| Mature Themes | Profanity or crude humor; horror or fear themes; alcohol, tobacco or drug use or references; dating and relationships (incl. a virtual companion in romantic/sexual exchanges, "scripted or generated": 18+) | None ×4 (a work assistant is not a companion) |
| Medical or Wellness | Medical or treatment information; health or wellness topics | None ×2 |
| Sexuality or Nudity | Mature or suggestive themes; sexual content or nudity; graphic sexual content and nudity | None ×3 |
| Violence | Cartoon or fantasy violence; realistic violence; prolonged graphic or sadistic realistic violence; guns or other weapons | None ×4 |
| Chance-Based Activities | Simulated gambling; gambling (real money); contests; loot boxes | None / No |
| Additional | Age rating override (only to rate higher); age suitability URL (optional); Made for Kids | none; none; No |

"Unrestricted web access" = Yes forces 16+. There is no separate AI/chatbot question (checked against Apple's "Age ratings values and definitions", Dec 2026): an AI assistant counts only through "Dating and Relationships" (companion) and, if users reach each other through it, "Messaging and Chat"; AI matters instead for China (AIGC, §4). A Capacitor shell with `allowNavigation` limited to the app's own domain is No. User-generated content shared publicly brings guideline 1.2 (report, block, filter) into review: answer by what users can actually see of each other.

## 3. App Privacy (Privacidade do app)

| Field | Notes | Gestus |
|---|---|---|
| Privacy Policy URL (URL da política de privacidade) | required, public, in the app's language | `https://gestus.app.br/privacidade/` |
| User Privacy Choices URL | optional (where users manage choices) | `https://gestus.app.br/excluir-conta/` (optional) |

**Data collection.** "Collect" = sent off the device and kept longer than needed to answer the request in real time, by you **or by any third-party partner** (Apple has no Play-style "service provider" exemption from disclosure: hosting, email and AI providers count as your collection). Data processed only on the device is not collected.

Step 1: "Do you or your third-party partners collect data from this app?" Yes / No.

Step 2: data types:
- Contact Info: Name, Email Address, Phone Number, Physical Address, Other User Contact Info
- Health & Fitness: Health, Fitness
- Financial Info: Payment Info, Credit Info, Other Financial Info
- Location: Precise Location, Coarse Location
- Sensitive Info
- Contacts (the device address book or a social graph)
- User Content: Emails or Text Messages, Photos or Videos, Audio Data, Gameplay Content, Customer Support, Other User Content
- Browsing History, Search History
- Identifiers: User ID, Device ID
- Purchases: Purchase History
- Usage Data: Product Interaction, Advertising Data, Other Usage Data
- Diagnostics: Crash Data, Performance Data, Other Diagnostic Data
- Surroundings: Environment Scanning; Body: Hands, Head
- Other Data Types

Step 3, per type: purposes (Third-Party Advertising, Developer's Advertising or Marketing, Analytics, Product Personalization, App Functionality, Other Purposes); **linked to the user's identity?** (Yes for anything tied to an account); **used for tracking?** (linking with other companies' data for ads, or sharing with data brokers; Yes requires the App Tracking Transparency prompt).

Then Publish (Publicar) the privacy answers. The label shows on the store page as "Data Linked to You" / "Data Not Linked to You" / "Data Used to Track You".

Map from Play's Data safety: Play's "collected" types map one to one; Play's "processed ephemerally" types are not "collected" for Apple when truly discarded, but declaring them is the safe choice; Play's "Files and docs", "Other in-app messages" and "Other user-generated content" all become User Content → Other User Content; Play's "App info and performance → Diagnostics" becomes Diagnostics → Other Diagnostic Data; the account id is Identifiers → User ID.

Gestus (all linked to the user, none used for tracking, no ATT prompt):

| Data type | Purposes | Notes |
|---|---|---|
| Contact Info → Name | App Functionality | account, team |
| Contact Info → Email Address | App Functionality | account, transactional email |
| Contact Info → Phone Number | App Functionality | optional |
| User Content → Photos or Videos | App Functionality | office logo, photographed attachments |
| User Content → Audio Data | App Functionality | voice dictation, transcribed then discarded (declared to be safe) |
| User Content → Other User Content | App Functionality | projects, sheets, documents, notes, client records, assistant questions |
| Identifiers → User ID | App Functionality | account id |
| Diagnostics → Other Diagnostic Data | App Functionality | server logs |
| Other Data Types | App Functionality | office CPF/CNPJ (optional) |

No analytics, ads, crash SDKs or device ids. Purchases are not collected in the app (billing is web-only and hidden in the shell).

## 4. Pricing and Availability (Preço e disponibilidade)

| Field | Options | Gestus |
|---|---|---|
| Price Schedule (Preço) | Free (Gratuito) or a price; changes later are allowed (unlike Play) | Free |
| Availability (Disponibilidade) | all countries or a list | Brazil (China mainland out: see below) |
| Pre-Orders | optional | No |
| App Distribution Methods | Public / Private (Apple Business Manager custom app) | Public |
| iPhone and iPad Apps on Apple Silicon Macs | make available on Mac (unmodified) | off: the Mac has its own desktop app or the website |
| Apple Vision Pro | make available (compatible) | off |
| Tax Category | default | default |

**China mainland.** With China in Availability, App Compliance shows "Security Assessment Required for China Mainland Distribution" and, for apps with AI features, "AIGC Services Declaration Required for China Mainland Distribution". They need Chinese filings (CAC). Remove China mainland from Availability unless the client really distributes there; then both stay informational and don't block "Add for Review".

## 5. Version page (iOS App → 1.0 Prepare for Submission / Preparar para envio)

| Field | Limit / rule | Gestus |
|---|---|---|
| Previews and Screenshots (Pré-visualizações e capturas de tela) | iPhone 6.9" 1320×2868 or 1290×2796 (required); iPad 13" 2064×2752 or 2048×2732 (required when the app runs on iPad); 1–10 per size per language; PNG/JPEG RGB, no alpha; previews (videos) optional, 15–30 s | `TARGETED_DEVICE_FAMILY = "1,2"`: both needed |
| Promotional Text (Texto promocional) | 170; changes without a new version; not indexed for search | `Pergunte ao assistente o que está atrasado, quem está com mais horas e o que falta entregar. A Gestus confere, organiza e avisa.` (128) |
| Description (Descrição) | 4000; plain text; changes only with a new version | the full description from `store/listing.md` (≈1,150) |
| Keywords (Palavras-chave) | 100, comma-separated, no spaces, not repeating name/subtitle words, no competitor names | `arquitetura,escritório,entregável,cronograma,agenda,horas,equipe,obra,tarefa,cliente,gestão` (91 chars, 94 bytes; projeto/prancha/prazo are already in the subtitle) |
| Support URL (URL de suporte) | required, public, a way to contact | `https://gestus.app.br` (footer has `contato@gestus.app.br`) or a contact page |
| Marketing URL (URL de marketing) | optional | `https://gestus.app.br` |
| Version (Versão) | must match the build's `CFBundleShortVersionString` (`package.json` version); App Store Connect pre-fills `1.0`, rename it or the build can't be picked | `1.0.0` |
| Copyright (Direitos autorais) | "<year> <holder>", no "©" needed; the legal holder (the seller) | `2026 RUBRION TECH LTDA` |
| Routing App Coverage File | navigation apps only | — |
| Build | first version: Build → **+** → the TestFlight build (processed, same version string); later versions: the pipeline attaches it when it submits | `1.0.0 (N)` from Codemagic |
| What's New in This Version | 4000; **not shown and refused on the first version** | — |

### App Review Information (Informações para revisão do app)

| Field | Limit | Gestus |
|---|---|---|
| Sign-in required (Credenciais necessárias) | checkbox | ticked |
| User name (Nome de usuário) | — | `revisao@gestus.app.br` |
| Password (Senha) | must be reusable, never expiring; for one-time-code sign-in, the fixed review code | `! infisical secrets get REVIEW_PASSWORD --plain --env=prod --path=/gestus-api --projectId=33315758-f78d-4db0-9892-ed496741d1b2` |
| Contact: First name, Last name, Phone, Email (Contato) | phone with country code; someone who answers during review | ask the person |
| Notes (Notas) | 4000 | text below |
| Attachment (Anexo) | optional: a short video of a hard-to-reach flow | — |

Notes must: say what the app is and who uses it (4.2), give the steps to sign in, say how to pass any email/SMS code (a fixed code for this account), list what to try, and say purchases are not offered in the app. Gestus:
```
Gestus is a project management app for architecture offices in Brazil: projects, drawing sheets, deadlines, team schedule and hours, plus an assistant that answers questions about the office's projects. Users are architects and their teams; accounts are created by the office.

Sign in: open the app, type the user name above in "E-mail" and the password in "Senha", tap "Entrar". No email or SMS code is needed for this account.

The account owns a demo office ("Ateliê Demonstração") with sample projects, sheets in every status, tasks, schedule and reports. Try: Projetos → a project; Entregáveis; Agenda; the assistant (microphone dictation); attach a photo to a document.

The app sells nothing: plans are contracted by the office outside the app, and no plan, price or payment screen is shown in the app. Account deletion: Minha conta → Excluir conta.
```

### App Store Version Release (Lançamento da versão)

- Manually release this version / Automatically release this version (after approval) / Automatically release no earlier than <date>. The pipeline submits with `AFTER_APPROVAL` (automatic).
- Phased Release for Automatic Updates (7 days): only from the second version on.

Then **Save** → **Add for Review** (Adicionar para revisão; creates a draft submission only) → **Review Submission** panel → **Submit for Review** (Enviar para revisão). The first version can only be submitted when every page above is complete; until then the pipeline's App Store step fails and only TestFlight gets the build. So the first one is by hand; from the second on the release tag submits (§7). Don't push a release tag while the hand-made submission is in review: `--cancel-previous-submissions` cancels it.

## 6. TestFlight → Test Information (Informações de teste)

URL: `https://appstoreconnect.apple.com/apps/<apple id>/testflight/test-info`. Once per app, **before the first build**. Without it the upload works but `app-store-connect publish --testflight` fails with "App is missing required Beta App Information" and the build reaches internal testers only (no external testing, no beta review).

| Field | Limit | Gestus |
|---|---|---|
| Beta App Description (Descrição do app beta) | 4000; shown to testers | a short version of the store description (2–3 sentences) |
| Feedback Email (E-mail para feedback) | required | `contato@gestus.app.br` |
| Marketing URL | optional | `https://gestus.app.br` |
| Privacy Policy URL | required for external testing | `https://gestus.app.br/privacidade/` |
| Beta App Review Information: First Name, Last Name, Phone Number, Email | required | same contact as App Review |
| Sign-in required (Login necessário) + User Name, Password | — | same reviewer account and the same Infisical command |
| Review Notes (Notas de revisão) | 4000 | same notes as App Review |
| License Agreement (Contrato de licença) | optional | leave empty: Apple's standard EULA applies |

"What to Test" per build comes from `store/whatsnew/<locale>.txt` (the pipeline sends it as beta build localizations).

Groups: internal testers (App Store Connect users, up to 100, get every build at once); external groups (up to 10,000 by email or public link) after Beta App Review of the first build of each version.

## 7. Pipeline facts the answers depend on

- Workflow `ios-appstore` in `codemagic.yaml` (copied from `rubrion/.github` `mobile/codemagic.yaml`): env group with the credentials set by `store-secrets/`, a **Preflight** step (env vars, Info.plist keys) that fails in seconds, signing by the App Store Connect API key, build number = App Store Connect's latest + 1, version = `package.json`.
- Every build goes to TestFlight. The App Store submission (`--app-store --release-type AFTER_APPROVAL --cancel-previous-submissions`) happens only on the release trigger: a version tag on `main` (`triggering.tag_patterns` + `$CM_TAG` in the Publish step). Manual builds from the Codemagic UI go to TestFlight only.
- Approval releases the version at once (no manual release step).
- "What's New" is sent only when a version is already live (`READY_FOR_SALE`): Apple refuses it on the first version.
- Every App Store version needs a version string higher than the last released one (Conventional Commits bump via the Mobile release workflow).

## 8. Review risks for a web shell

| Guideline | Risk | What to do and say |
|---|---|---|
| 4.2 Minimum functionality | "Your app is a repackaged website" | Show app-like behaviour: offline screen (`errorPath`), microphone, camera/photo attachments, native share or notifications if present. Review notes start with what the app is for and who uses it; screenshots show the work, not a landing page. Never let the shell open the marketing site. |
| 2.3.3 / 2.3.10 Accurate metadata | screenshots or text that don't match the app, or mention Android | shots from the real app on iOS-sized viewports; platform-neutral text |
| 3.1.1 In-app purchase | digital goods/subscriptions sold or linked inside the app | the shell's `appendUserAgent` marker makes the web client hide plans, prices, invoices and checkout links, and the API refuses plan changes for it. Store text never mentions prices or plans. |
| 3.1.3(b) Multiplatform services | users who paid on the web | allowed to sign in and use what they bought; say "plans are contracted outside the app" in the notes, no call to action to buy |
| 5.1.1(v) Account deletion | app creates accounts but can't delete them | in-app path (give it in the notes), plus the public URL |
| 5.1.1 Purpose strings | camera/mic/photos used without a clear reason | `NS*UsageDescription` in the app's language, saying what the feature does |
| 4.8 Login services | third-party sign-in (Google, Facebook) without Sign in with Apple | not needed when the shell hides Google sign-in (Google blocks OAuth in web views) and offers only email/password or email code. If the shell shows any third-party login, add Sign in with Apple or hide it. |
| 2.1 App completeness | demo account fails, empty demo data, crash on iPad | test the reviewer login on production; the account has content; check the layout at iPad size when `TARGETED_DEVICE_FAMILY` has `2` |
| Export compliance | every build waits on the encryption question | `ITSAppUsesNonExemptEncryption = false` (HTTPS only); App Information → App Encryption Documentation stays empty |
| 1.2 User-generated content | public UGC without report/block | only when users see strangers' content |

## 9. Screenshot sizes (Apple, current)

| Display | Portrait px | Required | Playwright (viewport × scale) |
|---|---|---|---|
| iPhone 6.9" | 1320×2868 (or 1290×2796) | yes | 440×956 × 3 (430×932 × 3) |
| iPhone 6.5" | 1284×2778 or 1242×2688 | only if no 6.9" | 428×926 × 3 |
| iPad 13" | 2064×2752 (or 2048×2732) | when the app runs on iPad | 1032×1376 × 2 (1024×1366 × 2) |

Smaller devices reuse the largest set. 1 to 10 per size per language, PNG or JPEG, RGB, no transparency. Play's 1080×1920 shots match none of these.

Playwright: `scripts/ios-shots.mjs <config.json>` does `browser.newContext({ viewport, deviceScaleFactor, isMobile: true, hasTouch: true, userAgent: <iOS Safari UA> + ' ' + <appendUserAgent marker>, locale })`, runs the login steps (password from env), shoots each page and checks size and alpha; flatten if needed (`magick in.png -background white -alpha remove -alpha off out.png`). Gestus marker: `GestusApp`; files: `store/ios/iphone-69-1-inicio.png` … `iphone-69-5-agenda.png`, `ipad-13-1-inicio.png` …; its config is inline in `gestus-app/store/app-store-connect.md` §9.

## 9b. Creative assets (iOS 27+, since Oct 2026)

App Store Connect asks for two optional images per app (Apple Help → "Creative assets specifications"); they show only on iOS/iPadOS 27+ and don't block review. People see the slots and expect them filled: make them with the screenshots.

| Asset | Size | Format | Art safe area (always visible) |
|---|---|---|---|
| Product page header | 3840×1646 (21:9) | PNG (Apple lists PNG only) | 1646×661 at (1097, 493) |
| Search results | 3:2, 1920×1280 to 3840×2560 | PNG/JPEG | 2168×1030 at (836, 765) on 3840×2560 |
| Universal (one for both, optional) | 5244×2950 (16:9) | PNG | 1402×962 at (1921, 660) |

No alpha/transparency. Optional videos: same ratios, 5–30 s, 30/60 fps, .mov/.m4v/.mp4. Keep logo, name and tagline inside the safe area; decoration (app screenshots in simple phone frames, no Apple device art) may be cropped outside it. No prices, URLs, other platforms, Apple awards; 4+ content. Build them as HTML (brand colors, logo, font, real screenshots as data URIs) rendered by Playwright at the exact viewport with `deviceScaleFactor: 1`, then check `file` says RGB and look at a preview with the safe area outlined. Example: `avilink-monorepo/docs/app-store/creative/creative.mjs`. Spec numbers were read from Apple's page via summary in Dec 2026: confirm against the live page if an upload is refused.

## After launch, every update

- The review account must keep working (Apple reuses App Review Information).
- App Privacy must be updated when data handling changes (it is per app, not per version).
- Promotional text can change any time; description, keywords and screenshots only with a new version.
- Apple raises the minimum Xcode/SDK every spring: Codemagic `xcode: latest` follows it.
