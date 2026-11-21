---
name: play-console-listing
description: Generate every answer Google Play Console asks for when registering and publishing an Android app (create app, App content declarations, data safety, content rating, app access/reviewer login, store settings, store listing text and graphics in each language, testing and release), derived from the app's own code, as a copy-paste file `mobile/store/play-console.md` plus a check of the store graphics. Use when asked to "fill the Play Console", "prepare the Google Play listing", "what do I put in data safety / app access / content rating", "store listing text", or when a Capacitor/Android app is about to be submitted. Pairs with the rubrion/.github `templates/capacitor-store-app` pipeline.
---

# Play Console answers from the code

The person fills the Play Console by hand: the web forms have no API for App content. Your job is the answers. Derive each one from the repo, never invent: a wrong data-safety or app-access answer gets the app rejected or removed.

Field-by-field catalog, limits and option lists: `reference/fields.md`. Read it before writing.

## 1. Gather facts (read, don't ask)

| Fact | Where |
|---|---|
| Package id, app name | `mobile/capacitor.config.ts` (`appId`, `appName`) |
| Permissions | `mobile/android/app/src/main/AndroidManifest.xml` (`uses-permission`) |
| Target SDK | `mobile/android/variables.gradle` |
| What loads in the app | `server.url` / `allowNavigation` in capacitor.config |
| Sign-in methods | the auth code (`src/lib/auth*`, sign-in page): email code, password, OAuth, none |
| What data is stored | DB schema (users, profiles, content, uploads, imported contacts), analytics/ads SDKs in `package.json` (web and mobile) |
| Third parties that receive data | email provider, payments, analytics, crash reporting, AI APIs (grep the env/secrets list and `fetch(` hosts) |
| Purchases in the app | whether billing is hidden in the app (UA marker, `inApp` checks). Digital goods sold in the app must use Play Billing |
| Ads | ad SDKs, ad slots |
| Account deletion | in-app path and a public web URL (required when the app has accounts) |
| Privacy policy | public URL; check it loads and names the data you list |
| Languages | i18n dictionaries; one listing per supported locale |
| Contact | support email and website from the marketing site/footer |
| Reviewer access | a review account (e.g. `REVIEW_EMAIL`/`REVIEW_CODE` worker secrets) with full features unlocked |

Ask only what code can't tell you: developer account type (personal or organization), countries, category preference, whether the account is new (personal accounts created after Nov 2023 need a closed test with 12 testers for 14 days before production).

## 2. Close the gaps before writing

Missing pieces block submission. Build or flag them:
- **Reviewer login.** Reviewers can't receive email/SMS, create accounts or pay. If sign-in uses one-time codes, add a fixed, reusable, non-expiring credential for one review account, rate-limited, stored as secrets (Infisical + runtime). Give that account demo content and every paid feature unlocked, so "full access including premium" can be ticked.
- **Account deletion**: in-app flow plus a public URL that explains it.
- **Privacy policy** page in each listing language.
- **Graphics**: icon 512×512, feature graphic 1024×500, 2–8 phone screenshots per language (see the reference for exact rules). Screenshots come from the real app (emulator at 1080×1920 keeps the 9:16 ratio inside Play's 2:1 limit), on a demo account with realistic content, in each language.

## 3. Write `mobile/store/play-console.md`

One section per Play Console step, in the console's order, each field with its exact label (the person may use the console in Portuguese: give the pt-BR label too), the answer ready to paste, and its character count when limited. Order:

1. Create app
2. App content: privacy policy, app access, ads, content rating, target audience, news app, data safety, government, financial features, health, advertising ID, then any permission declarations the manifest triggers
3. Store settings: category, tags, contact details
4. Main store listing, per language: name, short and full description, graphics file names
5. Setup: Play App Signing, API access (service account for CI)
6. Testing → internal track, testers, first manual AAB upload, release notes
7. Production: countries, (closed-test requirement), release, review

Rules for the text:
- Secrets (review code, passwords) are never written into the file or chat. Name the secret and give the command that prints it locally (`! infisical secrets get NAME --plain ...`).
- Reviewer instructions are in English, ≤500 chars, and say step by step which fields to tap.
- Store descriptions: plain claims the app delivers; no "best", rankings, prices, emoji walls or keyword stuffing; don't mention other platforms or purchases that the app hides.
- Release notes go in `mobile/store/whatsnew/<locale>.txt` (≤500 chars each), which the pipeline turns into fastlane changelogs.

## 4. Check

- Every graphic exists with the right size: `file mobile/store/*.png` (sizes appear in the output).
- Character counts within limits (`wc -m`).
- Privacy policy and deletion URLs return 200 (`curl -sI`).
- Review login works on production: sign in with it once in a browser (don't print the code).

Then tell the person what's left that only they can do, in order (create app, fill forms from the file, invite the service account, run the pipeline, upload the first AAB by hand, send for review).
