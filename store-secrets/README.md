# Store secrets

One folder per app with everything the stores need, filled by a person, and one
command that sends each value to its place. Nobody copies a key into a web form,
and no value is ever printed (values travel on stdin and in API request bodies).

| Value | Goes to |
|---|---|
| App Store Connect API key (Issuer ID, Key ID, `.p8`) | Codemagic env group (iOS signing + TestFlight upload); GitHub secrets `APPLE_API_*` (macOS notarization); Infisical `infra · prod · /apple` |
| `CERTIFICATE_PRIVATE_KEY` (generated) | Codemagic env group; Infisical `infra · prod · /apple`. **One per Apple account**, reused by every app |
| Developer ID Application certificate (generated key + CSR, `.cer` from Apple) | GitHub secrets `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD` (random), `APPLE_SIGNING_IDENTITY`; Infisical |
| Apple Team ID | GitHub secret `APPLE_TEAM_ID`; Infisical |
| iOS bundle id | registered at Apple (API) |
| Microsoft Store identity (`MSIX_*`) | GitHub repository variables; Infisical `<app project> · prod · /stores` |
| Codemagic API token | Infisical `<app project> · prod · /stores` |

## Use it

Needs Node 20+, `openssl`, `gh` signed in, and the Infisical helper
(`~/.claude/skills/infisical-secrets`) signed in.

```bash
S=~/rubrion/dot-github/store-secrets/store-secrets.mjs
node $S init ~/store-secrets/gestus --name Gestus --bundle br.app.gestus \
  --repo rubrion/gestus --codemagic gestus --group gestus --infisical gestus-b76l
```

`init` writes `secrets.env` (with a link next to every field), generates
`certificate-private-key.pem` (skipped, with a warning, if Infisical already has
the account's key: export that one into the folder instead) and the Developer ID
key + `devid.csr`.

Then:

1. Fill `secrets.env`; drop `AuthKey_<KEY ID>.p8` and
   `developerID_application.cer` into the folder.
2. `node $S check <dir>` shows what is filled and what each step will do.
3. `node $S apply <dir>`. Every step is an upsert: fix what failed and run it
   again. `--only apple,github,codemagic,infisical` runs some steps.
4. Delete the folder once Infisical has everything.

Leave a section empty to skip it (an app with no desktop build needs no
Developer ID or `MSIX_*`).

## The one thing it cannot do

Create the app record in App Store Connect: Apple's API has no endpoint for it.
`apply` says so when it is missing: https://appstoreconnect.apple.com/apps → **+**
→ New App, with the bundle id.
