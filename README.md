# rubrion/.github

Org-wide defaults and the standard for building Rubrion apps: one web app, with
mobile and desktop shells that load it, so a single web deploy updates every
surface.

| Folder | What's in it |
|---|---|
| [`webapp/`](webapp/) | **Start here.** Standard architecture of a product: repo layout, stack, Cloudflare settings, deploy, secrets, tests, store hooks, new-product checklist |
| [`mobile/`](mobile/) | Capacitor shell → Google Play / TestFlight through Codemagic (`codemagic.yaml` template) |
| [`desktop/`](desktop/) | Tauri shell → Windows / macOS / Linux installers on `baixar.<domain>` and an MSIX for the Microsoft Store (app template + GitHub Actions workflow) |
| [`store-secrets/`](store-secrets/) | One folder + one command for every store credential (Apple API key, iOS signing key, Developer ID, Microsoft Store identity) → Codemagic, GitHub, Infisical, Apple; nothing typed into web forms, nothing printed |
| [`skills/`](skills/) | Claude Code skills: Play Console answers, onboarding and promo videos |
| [`workflow-templates/`](workflow-templates/) | GitHub Actions templates offered to every org repo (mobile versioning, Pages deploy, board snapshot) |
| `.github/workflows/` | Shared reusable workflows those templates call |

Reference implementation: `rubrion/gestus`.
