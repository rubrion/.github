---
name: onboarding-video
description: Produce a narrated onboarding video of a web or mobile-web application — either a full walkthrough (first access through every feature) or a focused guide to one flow (e.g. how to sign in and how an admin gives access) — by driving the real app with Playwright, with explainer animations for steps outside the app, ElevenLabs narration, music, burned subtitles plus .srt/.vtt, desktop and/or mobile. Makes no ad or promo cut. Use when asked for an onboarding video, tutorial, how-to, product tour, walkthrough or guide of an app, or to re-record one. For a short ad or reel, use promo-video instead.
---

# Onboarding video

An instructional video: it teaches someone to do something in the app. No ad,
no reel; if the user also wants one, that is the promo-video skill, run
separately.

Everything technical — setup, recording rules, takes, narration, music, build,
QA — is in `~/.claude/skills/onboarding-promo-video/ENGINE.md`. Read it first
and follow it; this file only says what an onboarding video is.

## What to ask (AskUserQuestion, before anything else)

- **Format**: desktop, mobile or both (ENGINE.md, "What to ask").
- **Language(s)** of narration and subtitles (default: the app's language).
- **Scope**, when the request doesn't say: the whole product, or one flow.
- **Reusability**, for a flow other companies will also follow: record a
  neutral build (generic brand, `empresa.com.br`/`example.com` people) rather
  than one client's look and data.

## Two kinds

1. **Full walkthrough**: every flow a new user meets, in the app's order,
   free and paid (ENGINE.md, "Plan the story").
2. **Flow guide**: one task end to end, for the person who has to do it.
   - Open on the problem it solves, in one line.
   - Show each step on screen, in order, with the exact labels the app uses.
   - Say **who** can do each step (role, permission) and where it lives.
   - Name the **limitations** the viewer may hit and why: things outside the
     app (corporate mail filters, an IT policy blocking third-party sign-in,
     admin consent) get an explainer animation (`scene.html`) recreating the
     screen they would see, generically, with the real reason. Then show the
     way around it inside the app.
   - End on the result (the person signed in, the change visible) and a
     one-line recap card.

## Tone

Calm and clear, second person, one instruction per line. Instructional, not
selling: no hooks, no superlatives, no call to action beyond "now you can…".
About 14 characters per second of narration (ENGINE.md, "Script").

## Privacy and reuse

- Blur every email address and person on screen (`extraCss` blur, or
  placeholder people from a generic domain).
- No client names, logos or data unless the user asked for that client's
  version.

## Deliverables

The narrated video, the silent one, and `srt/` subtitles per language, in
`~/Videos/<app>-onboarding/<name>/out/<format>/`. Report what was verified and
what was not (you cannot watch or hear it).
