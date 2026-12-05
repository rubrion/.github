---
name: promo-video
description: Produce a short promotional video (an ad or reel, 30–45 s) of a web or mobile-web application — a hook, the strongest features as one story, a call to action — cut from takes of the real app recorded with Playwright, with ElevenLabs narration, music and burned subtitles, desktop and/or mobile. Makes no full walkthrough. Use when asked for a promo, ad, reel, teaser or social-media video of an app. For a tutorial or walkthrough, use onboarding-video instead.
---

# Promo video

A short ad, and only that. A walkthrough or how-to is the onboarding-video
skill, run separately.

Everything technical — setup, recording rules, takes, narration, music, build,
QA — is in `~/.claude/skills/onboarding-promo-video/ENGINE.md`. Read it first
and follow it; this file only says what a promo is.

## What to ask (AskUserQuestion, before anything else)

- **Format**: desktop 16:9, mobile 9:16 or both.
- **Language(s)**.
- **Takes**: reuse an existing onboarding project's takes when one exists for
  this app (`~/Videos/<app>-onboarding/<product>/raw/`), or record new,
  shorter ones of only the features the ad shows.

## Building the ad

Follow ENGINE.md, "The ad":

- a project folder `<product>-ad/` that symlinks the takes it reuses;
- 6–8 lines that tell one story in order (the end customer does X → it lands
  in the owner's app → the owner gets the result), never a list of screens;
- a hook first, the call to action on the end card;
- `maxSeconds` 45, `maxSpeed` 3, a `cap` of 3.5–5 s per line, music a little
  louder (`volume` ~0.22), fades ~0.45 s.

## Deliverables

The narrated ad, the silent one and `srt/` per language, in the ad project's
`out/<format>/`. Report what was verified and what was not.
