# Org skills (Claude Code)

Shared skills for Rubrion app work. Install them by symlinking into
`~/.claude/skills/`, so a `git pull` here updates every machine:

```bash
R=~/rubrion/dot-github/skills   # this folder, wherever the repo is cloned
ln -sfn $R/play-console-listing                          ~/.claude/skills/play-console-listing
ln -sfn $R/microsoft-store-listing                       ~/.claude/skills/microsoft-store-listing
ln -sfn $R/app-store-connect-listing                     ~/.claude/skills/app-store-connect-listing
ln -sfn $R/chatgpt-plugin-listing                        ~/.claude/skills/chatgpt-plugin-listing
ln -sfn $R/claude-connector-listing                      ~/.claude/skills/claude-connector-listing
ln -sfn $R/gemini-connected-apps-listing                 ~/.claude/skills/gemini-connected-apps-listing
ln -sfn $R/onboarding-promo-video                        ~/.claude/skills/onboarding-promo-video
ln -sfn $R/onboarding-promo-video/skills/onboarding-video ~/.claude/skills/onboarding-video
ln -sfn $R/onboarding-promo-video/skills/promo-video      ~/.claude/skills/promo-video
```

The video skills call their engine at `~/.claude/skills/onboarding-promo-video/`,
so that third link is required.

| Skill | Use it for |
|---|---|
| `play-console-listing` | Every Google Play Console answer (data safety, app access, content rating, listing text, release), derived from the app's code. Pairs with [`../mobile/`](../mobile/). |
| `microsoft-store-listing` | Every Microsoft Partner Center answer (name reservation, product identity → `MSIX_*` variables, age rating, packages, listing text, notes for certification, runFullTrust), derived from the app's code, plus desktop screenshots. Pairs with [`../desktop/`](../desktop/). |
| `app-store-connect-listing` | The iOS counterpart: every App Store Connect answer (New App, App Information, age rating, App Privacy, pricing, version page, App Review Information, TestFlight Test Information, review risks for a web shell) and a screenshot-size check, derived from the app's code. Pairs with [`../mobile/`](../mobile/). |
| `chatgpt-plugin-listing` | An app's MCP server in the ChatGPT plugin directory: review fixes, reviewer account, the `docs/store/chatgpt/` kit (plugin.json, mcp.json, icons, ZIP) and the dashboard steps; after every MCP change, `scripts/chatgpt-check.mjs` says whether a new ZIP is needed or OpenAI's daily scan covers it. Done for brad, Estuda PÔ and CurriClean. |
| `claude-connector-listing` | The same for Anthropic's Claude connectors directory: `docs/store/claude.md` (every portal field), icon, custom-connector test, portal steps; `scripts/claude-check.mjs` keeps the listing in step with the tools. Form verified on CurriClean's submission (2026-12-26); review outcomes recorded as they come. |
| `gemini-connected-apps-listing` | The same for Gemini (Google's Connected Apps Platform, in preview): Google's server rules, the `/.well-known/google-connected-apps` domain file, `docs/store/gemini.md` (interest form + every Connected Console field), the Developer Mode test, console steps. Published versions freeze their tools, so `scripts/gemini-check.mjs` says when an MCP change needs a new console version or would break the live one. Started with CurriClean (2026-12-26). |
| `onboarding-video` | Narrated walkthrough or how-to of a web / mobile-web app, recorded from the real app with Playwright (ElevenLabs narration, music, subtitles, desktop and mobile). |
| `promo-video` | 30–45 s ad or reel of an app, cut from takes of the real app. |

Video skills need `ffmpeg` (libass, x11grab), `Xvfb`, Python 3 with `numpy`,
Node 20+, the Inter font, Chromium for Playwright (`cd
onboarding-promo-video/scripts && npm install && npx playwright-core install
chromium`) and an ElevenLabs key in `ELEVENLABS_API_KEY` or a file named by
`ELEVENLABS_KEY_FILE`. Outputs go to `~/Videos/<app>-onboarding/`. Engine
details: `onboarding-promo-video/ENGINE.md`.

Other Rubrion skills live next to their tools: `rubrion-proposal`,
`rubrion-board-scope`, `rubrion-board-snapshot` in
[rubrion/delivery](https://github.com/rubrion/delivery) `skills/`, and
`infisical-secrets` in rubrion/infra `skills/`.
