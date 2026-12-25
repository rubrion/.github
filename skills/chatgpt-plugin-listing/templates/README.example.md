# brad in the Claude and ChatGPT directories

Everything the two directories ask for, ready to paste. Texts are in English because reviewers and listings are.

| | Claude | ChatGPT |
|---|---|---|
| Where | claude.ai/directory/manage → Submit new → MCP connector | platform.openai.com/plugins → Upload new or existing plugin |
| What | the fields in [`claude.md`](claude.md) | the ZIP of [`chatgpt/`](chatgpt/) (`scripts/store-zip.sh`) |
| Test account | only if they ask by email (Verified review) | required, in Review information → Reviewer credentials |
| Demo video | no | required (`demo_recording_url`), recorded in ChatGPT |

## Ready

- MCP server `https://api.brad.app.br/mcp`, OAuth 2.1 (DCR + PKCE), scope `drafts`.
- All 20 tools carry `title` and the three hints; descriptions don't tell the model to call other tools (the workflow is in the server `instructions`).
- Privacy policy https://brad.app.br/en/privacy (has an "AI tools you connect (MCP)" section), terms https://rubrion.ai/terms, guide https://brad.app.br/en/guides/ai-tools, support hello@rubrion.ai.
- Icons: `icon-512.png`, `chatgpt/assets/` (`node scripts/store-icons.mjs` to redo; needs playwright).
- Domain check route: `https://api.brad.app.br/.well-known/openai-apps-challenge` serves the `OPENAI_APPS_CHALLENGE` var (404 until set).

## To do before submitting

1. **Reviewer account** (done): `reviewer@brad.app.br`, email + password, no MFA; password only in `~/.config/brad/reviewer.env` on the owner's machine. It owns one brand, `rubrion-demo` ("Rubrion (demo)"), separate from the real `rubrion` brand: site https://rubrion.ai crawled, brand kit copied from Rubrion, auto mode off, no connected channels (manual networks only), so nothing can be published from it. It holds two drafts pending approval, both with a passed fact-check. Demo video: ~/Videos/brad-onboarding/produto/out/desktop/brad-onboarding-en.mp4 (English walkthrough recorded on this account).
2. **ChatGPT category**: `Business & Operations` (OpenAI accepts only its fixed list: Productivity, Creativity, Developer Tools, Business & Operations, Data & Analytics, Communication, Education & Research, Security, Finance, Healthcare, Travel, Entertainment, Other). If the dashboard says a more specific one fits, try `Creativity`.
3. **Demo video** (ChatGPT): 1–3 min in ChatGPT with the reviewer account: connect, run the 5 test cases in `plugin.json`, show the draft pending approval in the dashboard. Unlisted YouTube; link in `demo_recording_url`.
4. **ZIP**: `scripts/store-zip.sh` (refuses while `plugin.json` has a TODO).
5. **Domain**: the dashboard shows a token → `OPENAI_APPS_CHALLENGE` in `workers/brad-api/wrangler.jsonc` vars → deploy brad-api.

## Careful

- Don't change the reviewer password or delete its brand while a review or listing is live.
- Keep every tool annotated and descriptions free of "call tool X" when editing `server.ts`.
- New sign-ups wait for approval: users arriving from a directory can't use the connector until approved.
