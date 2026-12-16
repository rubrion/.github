# Capacitor store-app pipeline (Codemagic)

Part of the [Rubrion app standard](../webapp/): the mobile app is a thin shell
over the production web app.

A copy-paste **template** for shipping a Capacitor app to Google Play (Android
AAB) and TestFlight (iOS IPA) from Codemagic.

Codemagic has no cross-repo include, so this is a **copy**, not a live shared
config — when the canonical pipeline changes, re-sync this file.

- **Canonical live reference (Capacitor):** `rubrion/gestus/codemagic.yaml`
- **Flutter apps:** there is no Flutter template here — copy
  `rubrion/avilink-monorepo/codemagic.yaml` instead (same publish pattern, Flutter
  build steps).

## Use it

1. Copy `codemagic.yaml` to the new repo **root**.
2. Replace every `CHANGE_ME_*`:
   - `CHANGE_ME_app_id` — the app id (`ai.rubry`, `br.com.yourapp`); used for the
     Android package, iOS bundle id, and the Play publish.
   - `CHANGE_ME_app_dir` — the Capacitor app folder (`rubry-app`), as
     `working_directory`.
   - `CHANGE_ME_env_group` — the per-app Codemagic env group.
   - `CHANGE_ME_app_name` — display name in the workflow titles.
   - `CHANGE_ME_tag_prefix` — the release engine's tag prefix (`gestus-app-v`,
     `app-v`), the same `tag-prefix` as in the repo's release workflow.
3. In Codemagic, create the env group with the secure variable
   `GCLOUD_SERVICE_ACCOUNT_CREDENTIALS` (the Play service-account JSON, with access
   to the app in Play Console). The `rubrion-release` keystore is team-level
   (shared).
4. iOS: follow [iOS, once per app](#ios-once-per-app) below. The Apple
   credentials go into the same env group through
   [`store-secrets/`](../store-secrets/), never by hand.

## Releases are tags on `main`

There is no `production` branch. `main` is production:

1. A `fix:`/`feat:` commit that touches the app folder lands on `main`.
2. The release engine (**Mobile release** workflow, `AUTO_RELEASE=true`) bumps
   `package.json`, commits, and pushes the tag `<tag-prefix><version>`.
3. Codemagic builds that tag (`triggering: tag_patterns`) and publishes:

| Build | Android | iOS |
|---|---|---|
| release tag | production track | TestFlight **and** App Store review (released when Apple approves) |
| manual build, any branch (Codemagic UI) | internal track | TestFlight (internal at once, external after beta review) |

A web deploy alone already updates the app, so the stores only see a release
when the shell changes. Notes for both stores come from
`store/whatsnew/<locale>.txt`; the iOS step leaves "What's New" out of the app's
first version, because Apple refuses it there.

**Turning it on in a repo that has no tag yet:** push the baseline tag
(`git tag <prefix><current version> && git push origin <tag>`) *before* the
first commit that adds the `triggering` block. Otherwise the engine's first run
creates that tag itself and Codemagic releases the current version to
production.

The **first** App Store version still needs its listing filled once in App
Store Connect (skill `app-store-connect-listing`): description, keywords,
support URL, screenshots (6.9" iPhone, plus 13" iPad unless
`TARGETED_DEVICE_FAMILY` is iPhone only), App Privacy, age rating, price, App
Review Information. Later versions reuse it. Same for Play
(`play-console-listing`).

## Versioning is separate (already standardized)

The version **name** comes from `package.json` `"version"`, auto-bumped from
Conventional Commits by the shared GitHub Actions engine — add the **Mobile
release** workflow template (`workflow-templates/mobile-release.yml`) to the repo.
This pipeline only reads the name and sets the build number to the store's
latest + 1.

## Before the first PRODUCTION release (Play Console, one-time per app)

- **App access** — depends on whether login is required:
  - **Core app works without login** (optional sign-in): mark the main app as
    *available without special access*. For any **login-gated** features, declare
    *some functionality is restricted* and give a **demo account** (+ a way past
    phone/email OTP) so reviewers can test them. Not a hard blocker.
  - **App behind a login wall**: you **must** give a demo account + OTP bypass
    (reviewers can't receive your SMS/WhatsApp/email code) or review fails.
- **Data safety** — declare the PII collected by sign-up, even when optional
  (e.g. phone number, email).
- **Account deletion** — if the app can create accounts (even optional), provide
  an in-app or web account-deletion path.
- Organization developer accounts are **exempt** from the closed-testing gate,
  but the **first** production release may need to be created manually as a draft;
  after that the scripted `completed` releases work.

## iOS, once per app

The `ios-appstore` workflow signs with the App Store Connect API key and
`CERTIFICATE_PRIVATE_KEY` from the env group (no Codemagic UI integration, no
certificates uploaded by hand) and uploads to TestFlight. A **Preflight** step
stops the build in seconds when one of the problems below is present.

1. **Native project.** `npm i @capacitor/ios@<same version as @capacitor/core>`,
   `npx cap add ios`, `npx capacitor-assets generate --ios`. Keep every
   `@capacitor/*` package on the same version (`cap sync` pins
   `capacitor-swift-pm` to `@capacitor/ios`).
2. **Info.plist** (`ios/App/App/Info.plist`), all checked by Preflight:
   - `NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`,
     `NSMicrophoneUsageDescription`, in the app's language. A web shell gets
     `<input type=file>` (camera, photos) and maybe `getUserMedia`; without
     the texts iOS kills the app the moment the reviewer taps "attach".
   - `ITSAppUsesNonExemptEncryption` = `false` (HTTPS only), or every
     TestFlight build waits on an export-compliance question.
   - `UIRequiredDeviceCapabilities` = `arm64` (the Capacitor template still
     says `armv7`).
   - `CFBundleShortVersionString` = `$(MARKETING_VERSION)`, `CFBundleVersion` =
     `$(CURRENT_PROJECT_VERSION)` (template default; the build sets both).
   - `CFBundleDevelopmentRegion` = the app's language.
3. **Secrets.** One command, see [`store-secrets/`](../store-secrets/): it
   registers the bundle id with Apple and fills the env group. The Apple
   account's `CERTIFICATE_PRIVATE_KEY` is **one per Apple account** (Infisical
   `infra · prod · /apple`): reuse it for every app, never generate a second.
4. **App Store Connect app record**, a manual step (Apple's API cannot
   create apps): https://appstoreconnect.apple.com/apps → **+** → New App,
   with the bundle id from step 3.
5. **TestFlight → Test Information** (`https://appstoreconnect.apple.com/apps/<apple id>/testflight/test-info`),
   once per app, before the first build: Feedback Email, Beta App Review
   contact (first/last name, phone, email), sign-in required + the reviewer
   demo account, review notes. Without it the upload works but
   `submit_to_testflight` fails ("App is missing required Beta App
   Information") and the build only reaches internal testers.
6. Start `ios-appstore` in Codemagic → the build lands in TestFlight.

### Before the first App Store review

- **4.2 Minimum functionality** is the usual rejection for a shell over a
  website. Show app-like behaviour (offline screen, microphone, attachments,
  native share or notifications) and say in the review notes what the app is
  for and who uses it.
- **3.1.1 In-app purchase**: no digital purchases inside the app. The shell
  adds a marker to the user agent; the web client hides plans and checkout for
  it and the API refuses them (same as Google Play). People who pay on the web
  can sign in normally (3.1.3(b)).
- **5.1.1(v) Account deletion** inside the app, if the app can create accounts.
- **4.8 Sign in with Apple**: only required when the app offers another
  third-party sign-in. Google sign-in is hidden inside the shell (Google blocks
  OAuth in web views), so it usually is not.
- **App Review Information**: a demo account and a way past any e-mail/SMS
  code, as for Google Play.
- **App Privacy** questionnaire: the same data as Play's Data safety.
