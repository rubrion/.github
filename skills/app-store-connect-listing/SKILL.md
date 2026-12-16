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

Same folder and style as `play-console.md`: a status table first (reviewer account, deletion, privacy URL, support URL, screenshots, Test Information done or not), then one section per App Store Connect page, in the console's order, each field with its exact label (the person may use App Store Connect in Portuguese: give the pt-BR label too), the answer ready to paste, and its character count when limited. Order:

1. **New App** (Apps → +): platforms, name (≤30), primary language, bundle id, SKU, user access
2. **App Information**: subtitle (≤30), category and secondary category, content rights, age rating questionnaire (current Apple questionnaire, every question with its answer), EU Digital Services Act trader status, license agreement (Apple standard EULA)
3. **App Privacy**: privacy policy URL, data collection (each data type, its purposes, linked to the user, used for tracking), derived like Play's Data safety
4. **Pricing and Availability**: price, countries, distribution (public), Mac/Vision Pro availability
5. **Version page** (iOS App → version): screenshots per size, promotional text (≤170), description (≤4000), keywords (≤100), support URL, marketing URL, version, copyright, build, App Review Information (sign-in required, user name, password, contact, notes), version release option
6. **TestFlight → Test Information**: beta app description, feedback email, marketing URL, privacy policy URL, Beta App Review contact, sign-in required + demo account, review notes; license agreement left empty (Apple standard EULA applies)
7. **Pipeline**: what each push does and what the person runs to submit
8. **Review risks**: 4.2, 3.1.1 / 3.1.3(b), 5.1.1(v), 4.8, export compliance; what the app does about each and what the review notes say
9. **Graphics check**: sizes present, sizes missing, how to generate them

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
- Generate missing shots from the real app with Playwright on the reviewer account, through the same user agent marker as the shell (so billing and Google sign-in are hidden as in the app):
  - iPhone 6.9": viewport 440×956, `deviceScaleFactor: 3`, `isMobile: true`, `hasTouch: true` → 1320×2868
  - (alt) 430×932 × 3 → 1290×2796
  - iPad 13": viewport 1032×1376, `deviceScaleFactor: 2`, `isMobile: true`, `hasTouch: true` → 2064×2752
  - user agent: an iOS Safari UA with the `appendUserAgent` marker added; same screens and order as the Play shots; name them `ios-<locale>-<n>-<screen>.png` and `ipad-<locale>-<n>-<screen>.png` in `<app-dir>/store/`. Flatten to RGB if the capture has alpha.
- The app icon comes from the build (`ios/App/App/Assets.xcassets/AppIcon.appiconset`, 1024×1024): `file` must say RGB, not RGBA (App Store rejects icons with alpha). Nothing to upload in the listing.
- Character counts within limits (`wc -m`; keywords also `wc -c`).
- Privacy policy, support, marketing and deletion URLs return 200 (`curl -sI`).
- Review login works on production: sign in with it once in a browser (don't print the password).
- `whatsnew/*.txt` is platform-neutral.

Then tell the person what's left that only they can do, in order: create the app record (New App), fill Test Information, run `ios-appstore` once (TestFlight), fill App Information / App Privacy / Pricing / version page from the file, upload the screenshots, then trigger the App Store submission the pipeline uses (or "Add for Review" by hand for the first version).
