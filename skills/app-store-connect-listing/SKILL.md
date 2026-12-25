---
name: app-store-connect-listing
description: Generate every answer App Store Connect asks for when registering and publishing an iOS app (New App form, App Information, age rating, App Privacy, Pricing and Availability, version page text and screenshots, App Review Information, TestFlight Test Information, review-risk notes for a web shell), derived from the app's own code, as a copy-paste file `<app-dir>/store/app-store-connect.md` plus a check of the screenshot sizes. Use when asked to "fill App Store Connect", "prepare the App Store listing", "what do I put in App Privacy / age rating / App Review Information", "TestFlight test information", "App is missing required Beta App Information", or when a Capacitor/iOS app is about to be submitted. iOS counterpart of `play-console-listing`; pairs with the rubrion/.github `mobile` pipeline.
---

# App Store Connect answers from the code

The person fills App Store Connect by hand: Apple's API cannot create the app record, and the listing, App Privacy and age rating are easiest in the web forms. Your job is the answers. Derive each one from the repo, never invent: a wrong App Privacy label or a missing demo account gets the build rejected, and a shell over a website starts from a weak position (guideline 4.2).

Field-by-field catalog, limits and option lists: `reference/fields.md`. Read it before writing. Pipeline background: `rubrion/.github` `mobile/README.md` ("iOS, once per app" and "Before the first App Store review").

If the app also ships on Android, `<app-dir>/store/play-console.md` (from `play-console-listing`) already holds most facts: data collected, reviewer account, deletion URL, description. Reuse them so the two stores say the same thing; only the form changes.

## 1. Gather facts (read, don't ask)

| Fact | Where |
|---|---|
| Bundle id, app name | `<app-dir>/capacitor.config.ts` (`appId`, `appName`); `CFBundleDisplayName` in `ios/App/App/Info.plist` |
| iPhone only or iPad too | `TARGETED_DEVICE_FAMILY` in `ios/App/App.xcodeproj/project.pbxproj` (`1` = iPhone, `1,2` = iPhone + iPad) |
| Primary language | `CFBundleDevelopmentRegion` in Info.plist, i18n dictionaries |
| Permissions and purpose strings | `NS*UsageDescription` keys in Info.plist |
| Export compliance | `ITSAppUsesNonExemptEncryption` in Info.plist |
| What loads in the app | `server.url`, `allowNavigation`, `errorPath` (offline screen) in capacitor.config |
| Shell marker | `appendUserAgent` in capacitor.config and the web client code that reads it (e.g. `src/app/lib/appLoja.ts`): what it hides (plans, checkout, Google sign-in) |
| Sign-in methods | the auth code (sign-in page, `src/lib/auth*`): password, email code, SMS, OAuth; which ones the shell hides |
| What data is stored | DB schema (users, profiles, content, uploads), analytics/ads/crash SDKs in `package.json` (web and mobile) |
| Third parties | email provider, payments, analytics, AI APIs, hosting (grep the env/secrets list and `fetch(` hosts) |
| Purchases in the app | whether billing is hidden inside the shell and refused by the API for it |
| Account deletion | in-app path and a public web URL |
| Privacy policy, support page | public URLs on the marketing site; check they load |
| Copyright holder | marketing-site footer (`©`) |
| Reviewer access | the review account (pattern `revisao@<domain>` / `review@<domain>`), its secret name in Infisical, what demo data it owns |
| Release notes | `<app-dir>/store/whatsnew/<locale>.txt` (shared by both stores) |
| Pipeline | `codemagic.yaml` workflow `ios-appstore`: env group, Preflight, the Publish step (what submits to App Store review) |
| Existing graphics | `ls <app-dir>/store/` and `file <app-dir>/store/*.png` |

Ask only what code can't tell you: Apple developer account (individual or organization; the seller name shown in the store comes from it), countries, price if not free, whether the person is a "trader" in the EU (Digital Services Act), and who is the review contact (name and phone).

## 2. Close the gaps before writing

Missing pieces block submission or review. Build or flag them:
- **Reviewer login.** Apple's reviewers can't receive email or SMS, create accounts or pay. If sign-in uses one-time codes, add a fixed, reusable, non-expiring credential for one review account (rate-limited, stored as a secret in Infisical and the runtime). Give that account realistic demo content and every paid feature unlocked. The same account serves App Review, TestFlight beta review and Google Play.
- **Account deletion inside the app** (5.1.1(v)), not only a web form.
- **Privacy policy** in the app's language, naming the data you will list in App Privacy.
- **Support URL**: a public page with a way to contact (a contact page, or the site with a visible email). Apple rejects a support URL that is a bare homepage with no contact.
- **Info.plist**: the purpose strings, `ITSAppUsesNonExemptEncryption = false`, `UIRequiredDeviceCapabilities = arm64`. The pipeline's Preflight fails the build without them; fix them before the first build, not after.
- **Release notes wording**: `store/whatsnew/*.txt` goes to TestFlight on every build and to "What's New" from the second App Store version on. It must not say "Android" (or "iOS"): write platform-neutral notes.
- **Screenshots**: iPhone 6.9" always, iPad 13" when `TARGETED_DEVICE_FAMILY` includes `2`. Play's 1080×1920 shots are not accepted by Apple (section 4 below).

## 3. Write `<app-dir>/store/app-store-connect.md`

Same folder and style as `play-console.md`. **At the top, an "Unable to Add for Review" checklist**: one row per blocker the version page shows (or will show), with the verbatim error, where to click and what to enter (table below), plus the steps the error list leaves out (build, screenshots, App Review Information, version release, price, Add for Review → Submit for Review). The person usually opens the file while staring at that red banner. Then a status table (reviewer account, deletion, privacy URL, support URL, screenshots, Test Information done or not), then one section per App Store Connect page, in the console's order, each field with its exact label (the person may use App Store Connect in Portuguese: give the pt-BR label too), the answer ready to paste, and its character count when limited. Order:

1. **New App** (Apps → +): platforms, name (≤30), primary language, bundle id (must be registered first in developer.apple.com → Identifiers, or the dropdown is empty: give the steps), SKU and user access — each with a one-line explanation of what it is, not only the value (people never know these two)
2. **App Information**: subtitle (≤30), category and secondary category, content rights, age rating questionnaire (current Apple questionnaire, every question with its answer), EU Digital Services Act trader status, license agreement (Apple standard EULA)
3. **App Privacy**: privacy policy URL, data collection (each data type, its purposes, linked to the user, used for tracking), derived like Play's Data safety
4. **Pricing and Availability**: price, countries (China mainland out unless the client is registered there: AI apps need an AIGC filing), distribution (public), Mac/Vision Pro availability
5. **Version page** (iOS App → version): screenshots per size, promotional text (≤170), description (≤4000), keywords (≤100), support URL, marketing URL, version, copyright, build, App Review Information (sign-in required, user name, password, contact, notes), version release option
6. **TestFlight → Test Information**: beta app description, feedback email, marketing URL, privacy policy URL, Beta App Review contact, sign-in required + demo account, review notes; license agreement left empty (Apple standard EULA applies)
7. **Pipeline**: what each push does and what the person runs to submit
8. **Review risks**: 4.2, 3.1.1 / 3.1.3(b), 5.1.1(v), 4.8, export compliance; what the app does about each and what the review notes say
9. **Graphics check**: sizes present, sizes missing, how to generate them
10. **Creative assets (iOS 27+)**: product page header and search results art (optional, not a review blocker, shown on iOS 27+ only). Always make them, with the screenshots: see `reference/fields.md` §9b for sizes and safe areas

### "Unable to Add for Review": blocker → fix

App Store Connect lists these (verbatim) when "Add for Review" is pressed with pages incomplete. The checklist answers each one:

| Error text | Where | Fix |
|---|---|---|
| "You must respond to the required age ratings questions" | General → App Information → Age Rating → Edit | every question of the current questionnaire (fields.md §2), Save |
| "You must set up Content Rights Information in App Information" | App Information → Content Rights → Set Up | "contain, show, or access third-party content?" No (or Yes + rights), Save |
| "Before you can submit this app for review, an Admin must provide information about the app's privacy practices in the App Privacy section" | Trust & Safety → App Privacy → Get Started (Admin or Account Holder only) | data types, purposes, linked = Yes, tracking = No, then **Publish** (saving is not enough) |
| "You must select a primary category" | App Information → Category | primary (+ secondary), Save |
| "You must enter a Privacy Policy URL in App Privacy" | App Privacy → Privacy Policy → Edit | the public policy URL (it lives in App Privacy, not on the version page) |
| Description / Keywords / Support URL required | version page, per localization | the texts; also promotional text, marketing URL, copyright |
| Build missing (often not in the list until the rest is fixed) | version page → Build → **+** | the TestFlight build whose version equals the page's version string (`1.0.0` ≠ `1.0`: rename the version if the "+" shows nothing) and that finished processing |
| Screenshots missing | version page → Previews and Screenshots, one tab per required display | §4 sizes |

Not blockers but on the same screen:
- **"Security Assessment Required for China Mainland Distribution"** and **"AIGC Services Declaration Required for China Mainland Distribution"** (App Compliance). They apply only if China mainland is in Availability; the AIGC one appears when the app has AI features. For a Rubrion app not targeting China: Pricing and Availability → Availability → remove China mainland (or limit to the real countries). Then they stay informational and don't block. Never fill them for an app with an AI assistant unless the client has a Chinese CAC registration.
- The **Digital Services Act** trader status blocks only EU distribution.

Final steps, in order: version page **Save** → **Add for Review** (only creates a draft submission) → the **Review Submission** panel (or App Review → Submissions) → **Submit for Review**. Version Release "Automatically release this version" matches what the pipeline uses later.

**First submission by hand, later ones by the pipeline.** The first version is always submitted here by hand, with the build the pipeline already put on TestFlight: Apple refuses an API submission until every page is complete. From then on `ios-appstore` on a release tag (e.g. `<app>-v*` on `main`) runs `app-store-connect publish ... --app-store --release-type AFTER_APPROVAL --cancel-previous-submissions`: it creates the version, attaches the build and submits it. Say in the file: don't push a release tag while the hand-made submission is in review (`--cancel-previous-submissions` cancels it). Listing, App Privacy, age rating and screenshots stay manual.

Rules for the text:
- Secrets (review password or code) are never written into the file or chat. Name the secret and give the command that prints it locally (`! infisical secrets get NAME --plain --env=prod --path=... --projectId=...`).
- Review notes (App Review and TestFlight) are in English, step by step, naming the fields and buttons as they appear in the app (in its language), and say what the app is for and who uses it (this is the 4.2 answer). App Review notes allow 4000 chars; keep them under ~1500.
- Store text: plain claims the app delivers; no "best", rankings, prices, plans or "free trial"; don't mention Android, other platforms, or purchases the app hides (3.1.1); no other apps' names.
- Keywords: comma-separated, no spaces after commas, singular forms, no words already in the name or subtitle (Apple indexes those already), no competitor or trademark names, no category name. Count both characters and bytes (`wc -m` and `wc -c`) and keep bytes ≤100 when the language has accents.
- Promotional text can change without a new version; description, keywords and screenshots only with a new version. Say so in the file so the person knows which text to tweak freely.
- "What's New" is empty on the first version (Apple refuses it there; the pipeline already leaves it out).

## 4. Check

- Screenshot sizes: `file <app-dir>/store/*.png`. List what exists per size and what is missing:
  - iPhone 6.9": 1320×2868 or 1290×2796 (portrait; landscape swapped), 1 to 10 per language. Required.
  - iPad 13": 2064×2752 (or 2048×2732), 1 to 10. Required when `TARGETED_DEVICE_FAMILY` includes `2`.
  - PNG or JPEG, RGB, no alpha (the `file` output must not say RGBA).
  - Play's 1080×1920 shots are **not** valid for Apple (wrong size and ratio). Don't resize them: stretched shots get rejected (2.3.3) and look wrong.
- Generate missing shots from the real production app with `scripts/ios-shots.mjs`, on the reviewer account, through the same user agent marker as the shell (so billing and Google sign-in are hidden as in the app). It takes a JSON config (URL, marker, login steps, pages, CSS to hide), reads the password only from an env var, and checks size and alpha of every PNG:
  ```
  cd <repo with playwright>   # npx playwright --version; npx playwright install chromium if the browser is missing
  export REVIEW_PASSWORD="$(infisical secrets get REVIEW_PASSWORD --plain --env=prod --path=... --projectId=...)"
  node <skill>/scripts/ios-shots.mjs /path/to/shots.json   # keep the config outside the repo (scratchpad) or inline in the .md
  ```
  Recipe built in (`isMobile`, `hasTouch`, iOS Safari UA + marker, pt-BR, America/Sao_Paulo):
  - iPhone 6.9": viewport 440×956, `deviceScaleFactor: 3` → 1320×2868 (alt `iphone-69-alt`: 430×932 × 3 → 1290×2796)
  - iPad 13": viewport 1032×1376, `deviceScaleFactor: 2` → 2064×2752
  - output `<app-dir>/store/ios/<device>-<n>-<screen>.png` (`iphone-69-1-inicio.png`, `ipad-13-1-inicio.png`), same screens and order as the Play shots.
  - Navigate by URL (`goto`) rather than clicks where possible (master-detail lists change URL by query string, not path). Only navigation: no step that saves data on the production account. Hide first-run cards, cookie banners and toasts with `hide` selectors instead of dismissing them, unless dismissing is client-only (localStorage).
  - Then look at a contact sheet of the shots: real content (not the login page), no billing, no banners, and demo data with current dates (a demo seeded months ago shows "0 h this week" and overdue deadlines: tell the person to refresh the seed).
- The app icon comes from the build (`ios/App/App/Assets.xcassets/AppIcon.appiconset`, 1024×1024): `file` must say RGB, not RGBA (App Store rejects icons with alpha). Nothing to upload in the listing.
- Character counts within limits (`wc -m`; keywords also `wc -c`).
- Privacy policy, support, marketing and deletion URLs return 200 (`curl -sI`).
- Review login works on production: sign in with it once in a browser (don't print the password).
- `whatsnew/*.txt` is platform-neutral.

Then tell the person what's left that only they can do, in order: create the app record (New App), fill Test Information, run `ios-appstore` once (TestFlight), fill App Information / App Privacy (Publish) / Pricing and Availability (no China mainland) / version page from the file, upload the screenshots, select the build, App Review contact, then **Add for Review → Submit for Review** by hand for the first version; later versions go through the pipeline's release tag.
