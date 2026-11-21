# Play Console: every step and field

Order follows the console (Dashboard → "Set up your app" checklist). pt-BR labels in parentheses. "EdgeLetter" lines show a filled example (`rubrion/edgeletter`, `mobile/store/play-console.md`).

## 0. Before the console

- **Developer account**: personal or organization. Personal accounts created after 13 Nov 2023 must run a **closed test with ≥12 opted-in testers for 14 consecutive days** before applying for production access. Organization accounts skip it.
- **Service account for CI** (fastlane supply / Codemagic): a Google Cloud service account JSON with the Android Publisher API enabled, invited in Play Console → Users and permissions with Release manager rights on the app. Stored as `GCLOUD_SERVICE_ACCOUNT_CREDENTIALS` in the Codemagic env group.
- **Upload keystore**: Codemagic team keystore (`rubrion-release`). Play App Signing holds the app signing key.

## 1. Create app (Criar app)

| Field | Limit / options | EdgeLetter |
|---|---|---|
| App name (Nome do app) | 30 chars | `EdgeLetter` |
| Default language (Idioma padrão) | locale list | English (United States) – en-US |
| App or game (App ou jogo) | App / Game | App |
| Free or paid (Gratuito ou pago) | **can't change from free to paid later** | Free |
| Declarations | Developer Program Policies; US export laws; (Play App Signing terms) | tick all |

The package name is fixed by the first AAB uploaded (`appId` in capacitor.config, e.g. `blog.edgeletter`). It can never change.

## 2. App content (Conteúdo do app) — Policy section

### Privacy policy (Política de privacidade)
- Public URL, no login, not a PDF, names the developer, the data collected and how to request deletion. EdgeLetter: `https://edgeletter.blog/privacy`.

### App access (Acesso ao app)
- Options: *All functionality is available without special access* / *All or some functionality is restricted*.
- Restricted → **Add instructions** (Adicionar instruções), one entry per login ("Conta de usuário"):

| Field | Limit | Notes |
|---|---|---|
| Name (Nome) | 60 | e.g. "Demo account" |
| Username, email or phone (Nome de usuário, e-mail ou telefone) | 100 | phone with country code |
| Password (Senha) | 100 | must be reusable, never expiring |
| Any other information (Qualquer outra informação necessária) | 500 | English; step-by-step; 2FA/OTP/QR bypass |
| Checkbox: allow Android to use these credentials for performance/compatibility testing | — | tick |
| Declaration: full access including premium/subscription features | — | tick only if true |

Reviewers can't create accounts, use their own, use free trials, receive email/SMS or contact you. Credentials must work from any country.

EdgeLetter: email = `REVIEW_EMAIL`, password = `REVIEW_CODE` (fixed 10-digit code; worker secrets + Infisical `prod:/worker`), other info:
```
EdgeLetter has no passwords: users sign in with a one-time code sent by email. This demo account instead accepts a fixed, reusable code that never expires (the "password" above).

1. Open the app, enter the email above and tap "Email me a sign-in link".
2. On the next screen, type the password above in the "Sign-in code" field and tap "Sign in".

The account owns a demo publication ("Field Notes", Pro plan) with posts, subscribers and stats. Demo subscribers use example.com addresses and are suppressed, so publishing never sends real email.
```
The demo publication is on the paid plan so the premium declaration is true.

### Ads (Anúncios)
- Does your app contain ads? Yes/No. Includes third-party ad SDKs and house ads for other apps. EdgeLetter: No.

### Content rating (Classificação do conteúdo) — IARC questionnaire
1. Email for IARC contact.
2. Category: *Reference, News, or Educational* / *Social Networking, Forums, Blogs and UGC Sharing* / *Content Aggregators* / *Shopping/Commerce* / *Utility, Productivity, Communication, or Other* / *Game* / *Entertainment*.
3. Questions (Yes/No each): violence, fear, sexuality, nudity, offensive language, controlled substances (drugs, alcohol, tobacco), crude humor, gambling (real and simulated), **user interaction**: users can interact/exchange content, share UGC publicly, share location, **digital purchases**, browser/unrestricted internet access.
4. Review → Submit → ratings per region (ESRB, PEGI, USK, ClassInd…).

EdgeLetter: Utility/Productivity/Communication; no violence/sex/language/drugs/gambling; users publish UGC to the public (Yes); no location sharing; no digital purchases in the app.

### Target audience and content (Público-alvo e conteúdo)
- Age groups: 5 and under, 6–8, 9–12, 13–15, 16–17, 18 and over (multi-select). Choosing any under-13 group brings in Families policy + Teacher Approved questions.
- "Could the app unintentionally appeal to children?" when not selected.
- EdgeLetter: 18 and over.

### News apps (Apps de notícias)
- Is it a news app? Yes requires publisher contact info and sources. EdgeLetter: No (users publish their own newsletters).

### COVID-19 contact tracing and status apps
- Shown on some accounts. Answer: not a contact-tracing or status app.

### Data safety (Segurança dos dados)
Step 1 – Overview. Step 2 – Data collection and security:
- Does the app collect or share any required user data types? Yes/No.
- Is all collected data encrypted in transit? Yes/No.
- Account creation methods: username+password / username+other auth (e.g. OTP) / OAuth / other / app doesn't allow account creation.
- **Delete account URL** (required when accounts exist; public page explaining how to delete). EdgeLetter: `https://app.edgeletter.blog/delete-account`.
- Can users request that some data be deleted without deleting the account? Yes/No.
- (Optional) Independent security review (MASA); UPI; Families policy commitment.

Step 3 – Data types (check every one collected *or* shared):
- Location: approximate, precise
- Personal info: name, email address, user IDs, address, phone number, race/ethnicity, political/religious beliefs, sexual orientation, other info
- Financial info: payment info, purchase history, credit score, other
- Health and fitness: health info, fitness info
- Messages: emails, SMS/MMS, other in-app messages
- Photos and videos: photos, videos
- Audio: voice/sound recordings, music files, other audio
- Files and docs
- Calendar events
- Contacts
- App activity: app interactions, in-app search history, installed apps, other UGC, other actions
- Web browsing history
- App info and performance: crash logs, diagnostics, other performance data
- Device or other IDs

Step 4 – For each type: collected? shared? processed ephemerally? required or optional? purposes (App functionality, Analytics, Developer communications, Advertising or marketing, Fraud prevention/security/compliance, Personalization, Account management).
"Shared" excludes transfers to service providers processing on your behalf, user-initiated transfers and legal requests.

EdgeLetter: Email address (collected, required; account management + app functionality); Name (optional; app functionality); Photos (uploaded images; optional; app functionality); Other user-generated content (posts; app functionality); Contacts / Other personal info = subscriber emails imported by the user (app functionality). Nothing shared, no tracking, no device IDs, encrypted in transit, deletion yes.

Step 5 – Preview → Submit.

### Government apps (Apps governamentais) — No.
### Financial features (Recursos financeiros) — none / list (banking, loans, crypto, payments…).
### Health apps (Apps de saúde) — none / list of health features.
### Advertising ID (ID de publicidade) — required for target SDK ≥33: does the app use advertising ID? EdgeLetter: No (only `INTERNET` permission, no `AD_ID`).

### Conditional declarations (appear when the manifest/code triggers them)
- Sensitive permissions: SMS/Call log, All files access, Query all packages, Exact alarm, Accessibility, VPN, Photo and video (READ_MEDIA_*), Foreground service types (video demo required), Background location, Health Connect.
- Data deletion for apps without accounts: none.

## 3. Store settings (Configurações da loja / Configurar a página da loja)

| Field | Notes | EdgeLetter |
|---|---|---|
| App category | one from list | Productivity (alt: News & Magazines) |
| Tags | up to 5 from Google's list | Newsletter, Blogging, Writing, Productivity, Email |
| Email address | required, public | hello@rubrion.ai |
| Phone | optional, public | — |
| Website | optional | https://edgeletter.blog |
| External marketing | opt in/out of Google promo outside Play | default |

## 4. Main store listing (Página principal da loja) — per language

| Field | Limit / rule |
|---|---|
| App name | 30 chars |
| Short description (Breve descrição) | 80 chars |
| Full description (Descrição completa) | 4000 chars |
| App icon | 512×512 PNG 32-bit with alpha, ≤1 MB |
| Feature graphic | 1024×500 JPG or 24-bit PNG (no alpha), ≤15 MB |
| Phone screenshots | 2–8; JPG or 24-bit PNG; each side 320–3840 px; long side ≤ 2× short side; ≥4 at 1080 px+ (9:16) for promotion eligibility |
| 7-inch tablet screenshots | up to 8, optional (needed for tablet featuring) |
| 10-inch tablet screenshots | up to 8, optional |
| Chromebook / Android XR / TV / Wear | optional, only if targeted |
| Video | YouTube URL, public or unlisted, no ads, optional |

Translations: Store presence → Main store listing → Manage translations → add language → fill the same fields; graphics can be per language.

Metadata policy: no ranking/price/promotional claims ("#1", "best", "free for a limited time"), no keyword lists, no third-party brands, no misleading screenshots.

EdgeLetter files: `mobile/store/icon-512.png`, `feature-1024x500.png`, `en-1-overview.png` … `en-6-signin.png`, `pt-1-*` … `pt-6-*` (1080×1920).

## 5. Setup (Configuração)

- **App integrity → Play App Signing**: accept on first upload (Google holds signing key; you keep the upload key).
- **Users and permissions**: invite the CI service account email (Release manager / Admin for that app).
- **Advanced settings**: app availability, (managed publishing on/off).

## 6. Testing (Teste)

- **Internal testing**: create email list of testers (≤100) → Create release → upload AAB (first one by hand: the API can't create an app's first release) → Release name (auto = versionName) → Release notes per language (≤500 chars, `<en-US>…</en-US>`) → Save → Review → Start rollout.
- **Closed testing** (needed for new personal accounts: 12 testers × 14 days): track, countries, testers list or Google Group, feedback URL/email.
- **Pre-launch report**: runs automatically; uses App access credentials.

## 7. Production (Produção)

- **Countries/regions**: select (or all).
- **Create release** → AAB (or promote from testing) → release notes → staged rollout % → **Send for review** (Publishing overview; with managed publishing on, publish after approval).
- Review time: hours to ~7 days; first submission slowest.

## After launch, every update

- App access credentials must keep working (Google reuses them).
- Data safety must be updated when data handling changes.
- `targetSdkVersion` must meet Play's yearly requirement (API level within one year of the latest Android release).
