# App video engine (shared)

The machinery behind two skills, which decide what gets made:

- **onboarding-video** (`skills/onboarding-video/SKILL.md`): a narrated
  walkthrough or a focused guide to one flow. No ad.
- **promo-video** (`skills/promo-video/SKILL.md`): a short ad. No walkthrough.

This file is the reference both follow: setup, recording, takes, narration,
music, build and QA. It is not a skill on its own. Paths stay
`~/.claude/skills/onboarding-promo-video/scripts/…`, so existing projects keep
working.

A video is made by driving the real app with Playwright and cutting the takes
with ffmpeg: one short sentence per scene, spoken to the viewer
("você"/"you"), showing the thing while the line plays.

Scripts: `scripts/` (run from the project folder). Templates: `templates/`.

## Setup (once per machine)

- `ffmpeg` (with libass and x11grab), `Xvfb`, Python 3 with `numpy`, Node ≥ 20.
- Chromium for Playwright: `cd scripts && npx playwright-core install chromium`
  (or set `CHROME_PATH`). `scripts/node_modules` holds `playwright-core`; if it
  is missing, `cd scripts && npm install`. A project folder imports the
  scripts by absolute path; symlink `scripts/node_modules` into it when a take
  script there imports `playwright-core` itself.
- The Inter font (`fonts-inter`), or set other fonts in `video.json "font"`.
- An ElevenLabs key (see [the library](#voices)).

## What to ask

With AskUserQuestion, before anything else:

- **Format**: Desktop (16:9, 1920×1080, a 1536×864 laptop viewport), Mobile
  (9:16, 1080×1920, a 540×960 phone viewport, mobile user agent) or Both (two
  sets of takes; take scripts branch on `rec.mobile`).
- **Which product**, when the codebase serves several (one video each).

Everything else is worked out from the codebase, the running app and the
conversation: features, language, brand colours and logo, how people get
access, what is free and what is paid. Narrate and subtitle only in the
languages the user names (default: the app's language). Say what you assumed
in the plan instead of asking.

## Deliverables

Decided by the calling skill: onboarding-video makes walkthroughs and guides,
promo-video makes ads. Never make the other one unasked.

## Workflow

1. **Project folder.** `~/Videos/<app>-onboarding/<product>/` — never `/tmp`.
   Copy `templates/video.json`, `templates/subs.json`,
   `templates/take.example.mjs` (as `tour.mjs`), `templates/splash.html` and,
   for steps outside the app, `templates/scene.html`. Fill `video.json`:
   `name`, `baseUrl`, `format`, `lang`, `locale`, `timezone`, brand colours
   (from the app's CSS/theme), `mirror`, `userAgentSuffix`, title and end cards.

2. **Choose where to record** — default: **the local dev server under the
   production hostnames** (`video.json "mirror"`). The video then shows the
   real addresses, codes and mail can be read from the dev server's log, and
   production is never touched. Requirements:
   - the dev server answers the production hosts (Vite/Astro `--allowed-hosts`,
     the app's own host/root list) and its links render production addresses;
   - bot checks (Turnstile, reCAPTCHA) are off in that local config: they
     challenge automated browsers;
   - local config files are backed up before any change and restored when the
     videos are done.
   `lib.mjs` then maps the domains to the local port, blocks Chrome's http→https
   upgrade (which would reach production), treats the hosts as secure origins
   (clipboard, geolocation work) and aborts the take on any https request to
   those domains. Record on production only when the user asks; then list and
   remove what you created, with the user's go-ahead.

3. **Learn the app.** Read routes, nav and README; then
   `node ~/.claude/skills/onboarding-promo-video/scripts/probe.mjs /,/page2 [state.json]`
   for each page's text, controls and a screenshot. **Read every screenshot.**
   List what would look wrong on video — untranslated labels, raw ids,
   placeholder prices, internal status text, real people's data, broken or
   empty states, features that error, layout overflow — and report it to the
   user with a recommendation before recording. Fix root causes when asked;
   never hide or disable a feature to make the video pass. Verify fixes live.

4. **Plan the story** (show it as a short list): splash → first access /
   sign-in → first setup → each feature in the app's order → settings → what
   the end customer sees → end card. Coverage rules:
   - **Every flow**, not just every screen: create, edit, confirm, the result.
   - **Paid features are shown working**: give the demo account the paid plan
     the way the app grants it (an active subscription, never a "granted by
     staff" or trial label on screen), and say "no Pro"/"on the paid plan"
     in the line that introduces them.
   - **Every setup a customer must do is shown typed in**, on camera, at the
     screen where it lives (payment keys, addresses, integrations) — not
     pre-seeded.
   - **Steps that happen outside the app** (pairing a phone, an email inbox, a
     bank app) get an explainer animation (`scene.html`), placed where the
     user would do them.
   - Show the end customer's side of each flow (booking page, payment screen,
     queue) and its effect back in the app.
   - Every line has its feature on screen. Features that depend on an
     integration the recording environment lacks (OAuth apps, messaging
     gateways, payment providers) often render nothing there: configure the
     integration, show it with an explainer animation, or leave the line out.

5. **Script** (`subs.json`: `{id: {lang: text}}`). Spoken style: short,
   active, second person, one idea per line. About **14 characters per second**
   of narration, plus ~0.8 s per line, plus splash and end card. The id of each
   line is the `rec.cue(id)` that starts it.

6. **Demo account and data.** Prefer the app's own sign-up path on camera; a
   direct DB write is fine when it mirrors what the app does. Per take:
   - reset the demo account at the start of the take script (delete its rows),
     so every take starts from the same state;
   - seed what the story needs (team, bookings, payments) **inside a cut**, via
     `fetch()` run in the page (`page.evaluate`) — that goes through Chromium's
     network and the mirror; Playwright's own request client does not;
   - wait for the app's redirect after a create step before seeding, retry a
     seed call whose page navigated, and reload after seeding so the UI picks
     it up;
   - placeholder people and an `example.com` address, never a real-looking
     name on a real company domain.
   Codes by email: read them from the dev server's mail log, searching only
   what was written after the click (track a **byte** offset; the log has
   multi-byte characters). On production, the take waits on `code.txt` and the
   user runs `! echo <code> > <folder>/code.txt`.

7. **Voice and music** — pick from the [library](#the-library-voices-and-tracks-chosen-per-video).
   `python3 scripts/narrate.py --dry-run`, then `python3 scripts/narrate.py`.
   Generate before recording animations: their steps hold for their clips.

8. **Takes.**
   - `node record-splash.mjs splash.html` — the opening (see [Splash](#splash)).
   - `node record-scene.mjs scene.html <name>` — each explainer animation.
   - `node tour.mjs` — the app. Test first (`node tour.mjs scene1,scene2,...`
     writes `<name>-test`), make a contact sheet of one frame per cue and read
     it, fix, then record the real take.
   - Run takes one at a time, in the background, waiting for them to finish.
     Never kill a take with a timeout: its recorder keeps writing. To wait,
     poll the job's PID (`while kill -0 <pid>; do sleep 20; done`), never
     `pgrep -f <name>`: the waiting shell's own command line contains the name,
     so it matches itself and never ends. `start()`
     clears stale recorders on its display and reaps its own on exit.

9. **Build.** `python3 ~/.claude/skills/onboarding-promo-video/scripts/build.py`
   (`PROMO_FORMAT=mobile`, `PROMO_LANG=<l>` per format/language). It prints the
   base speed and length; "OVER BUDGET" means shorten or merge lines (narration
   is never cut). Above ~5× the cursor rushes: trim lines instead.

10. **QA.** `python3 scripts/qa.py out/<format>/<name>-<lang>.mp4`, read the
    contact sheet, and check: no line stays on screen much longer than its
    narration (compare each .srt entry with `voice/<lang>/durations.json`;
    over ~6 s extra is a stall: cap the group, or lower `maxSeconds` so the
    build speeds the footage up), no two lines overlap (each clip ends before
    the next cue), the right line over each scene, no placeholder price or
    internal label, no personal data, no untranslated text. Loudness −16 LUFS.

11. **Deliver**: paths to the narrated video, the silent one and the `srt/`
    files; what was verified and what was not (you cannot watch or hear it —
    say so). Restore local config, stop the dev server. Offer a presentation
    message in the user's voice.

## Recording rules

- **Store-app variant.** When the product ships as a store app (a WebView
  shell that appends a user-agent token), set `video.json "userAgentSuffix"`
  to that token: the server then renders what the app shows (no in-app
  purchase prompts or prices). `lib.mjs` applies it with CDP
  `Emulation.setUserAgentOverride`.
- **Time-dependent states.** `page.clock.setSystemTime()` moves the page's
  clock (e.g. mid-afternoon, so morning appointments show as done). Anything
  the server computes from its own clock (deadlines, expiries) then disagrees
  with the page: for those scenes keep the real clock and seed relative to the
  real time.
- **Hydration**: on pages with client-side islands (React, Vue, Astro
  islands), wait until they are hydrated before typing or clicking (e.g. no
  `astro-island[ssr]` left); input typed earlier is wiped when the island mounts.
- **Optional clicks** (`.catch(() => {})` around a click) still wait the full
  locator timeout on camera when the element isn't there: check `count()`
  first and click only if it exists.
- **Toasts** cover header controls: wait for them to detach before the next
  tap on the header.
- **Prefilled fields** (autofill from an earlier step, remembered values):
  clear the field before typing.
- **Permissions** the flow needs (clipboard, geolocation with
  `context.setGeolocation`) are granted to the exact origin before the scene.
- **Downloads** are caught in the page and logged (`DOWNLOAD <file name>`);
  check the names. Inside a store-app variant, downloads usually don't exist:
  skip them.
- **Capture.** Headed Chromium on Xvfb, `--ozone-platform=x11`,
  `WAYLAND_DISPLAY` removed, `LANG`/`LANGUAGE` set to the app's locale. Only
  the page is in frame unless `browserBar: true`.
- **Privacy on screen**: blur member lists/emails with `extraCss`; don't open
  native `<select>` popups that list people.

## Splash

The video opens with an animated logo splash instead of a drawn title card
(`video.json "titleTake": "splash"`, `"titleSeconds"`): the product's own mark,
animated with the product's own CSS animation when it has one (render the
logo component with its animated classes and paste its keyframes), the
product name in the brand's display face, the tagline, and the maker's credit
small at the bottom ("feito por"/"made by" with the maker's white logo). It is
silent; the first narrated line starts on the first app screen. The end card
uses the same background.

## Build behaviour (`build.py`)

- **Narration never overlaps.** A group lasts at least its line plus 0.8 s;
  when the footage runs out first, its last frame holds.
- **Sequence** (`"sequence": [[take, [cue ids] | null], ...]`) interleaves
  takes: e.g. the app take up to a cue, an explainer animation, the app take
  again. List animation ids in `noSpeed`.
- **Seams fade**: wherever consecutive groups don't follow on in the source
  (another take, or a distant moment of the same take), the picture fades out
  and in (`"fadeSeconds"`, default 0.3; ~0.45 for ads).
- **Caps** (`"cap": {"id": seconds | "until:<cue>"}`) stop a group whose
  footage runs into the next scene's setup.
- **Subtitles** are burned in. The `.srt`/`.vtt` go to `out/<format>/srt/`:
  players auto-load subtitle files beside the video or in `subtitles/`/`subs/`
  folders, which shows them twice.
- **Machine safety**: every heavy job runs under
  `systemd-run --user --scope -p MemoryMax=3G -p CPUQuota=600% nice -n 15`;
  one piece per ffmpeg call, `-ss`/`-t` before `-i`. Never run two builds or a
  build and a take at once.
- **Audio**: fixed gain to −16 LUFS after a sidechain duck (no single-pass
  `loudnorm`); 8 ms/40 ms fades on every clip.
- **Animations** keep the bottom fifth of the frame clear for subtitles.

## The ad

A separate project folder per product (`<product>-ad/`) that reuses the full
video's takes:

- symlink `raw/<format>/<take>.{mkv,json}` (app take, splash, animations) from
  the full project;
- lines that tell one story in order, each scene leading to the next (the
  end customer books → it lands in the owner's agenda → the owner gets paid →
  the automation), never a list of unrelated screens;
- its own `subs.json` with 6–8 punchy lines keyed to existing cue ids: a hook
  ("Still booking on paper? Meet X."), the strongest features (what the end
  customer does, money, automation), the call to action on the end cue;
- `video.json`: `maxSeconds` 45, `maxSpeed` 3, `titleSeconds` ~3, `endSeconds`
  3, a `cap` of 3.5–5 s on every line, `noSpeed` for animation steps, music a
  little louder (`volume` ~0.22);
- narrate and build as usual.

## The library: voices and tracks, chosen per video

Shared across all videos in the skill's `library/` folder (`$PROMO_LIBRARY`
overrides), managed with `python3 scripts/library.py`:

- `list` / `find <words>` — voices and tracks with mood, tags and "use for".
- `add-voice <name> --id <elevenlabs id> --lang <l> --description … --use-for …`
- `compose <name> --style <s> | --prompt "…" [--minutes 3.5] --mood … --tags …`
- `import <name> <file> --mood … --tags …` (a track the user has rights to)
- `preview <name>` — a 30 s excerpt; `remove <name>`.

**Choose by context**: the app (B2B or consumer, serious or playful, the
brand's tone) and the audience; propose one voice per language and one track
with a line on why. If nothing fits, compose a new track into the library.
A project names its choices in `video.json`:

```json
"voice": { "voices": { "pt": "renato", "en": "james" } },
"music": { "track": "corporate", "volume": 0.15, "duck": 6 }
```

### Voices

- ElevenLabs `eleven_v4` (94 languages). Account: **Starter** (commercial
  license, 40,000 credits a month, shared by voice and music).
- **The user's defaults**: `renato` (pt, warm and melodic, Brazilian) and
  `james` (en, calm and gentle, British). For another language or tone,
  `narrate.py --voices` lists what the key can use; make 2–3 one-line samples,
  let the user pick, then `library.py add-voice` it.
- `narrate.py` cuts each clip right after its last spoken character, caches
  clips by text and settings, and checks the credits left.
- Each narration language is its own cut: `narrationLangs` in `video.json`;
  per language `narrate.py --lang <l>`, then `PROMO_LANG=<l> build.py`.
- Key: `$ELEVENLABS_API_KEY` or `ELEVENLABS_KEY_FILE` (a local file outside
  any repo). Never print it.

### Music

- Tracks are composed by **ElevenLabs Music** (instrumental, under a voice,
  ~800 credits a minute), 3.5 min long by default. A shorter track loops, with
  an audible seam: for a longer walkthrough, compose a track at least as long
  as the video (`--minutes`). Built-in
  styles: `corporate`, `calm`, `upbeat`, `cinematic`, `tech`
  (`scripts/styles.py`); `*-sample` tracks are for listening only.
- `python3 scripts/mix.py` redoes only the sound of a built video:
  `--track <name>`, `--style <s>` / `--prompt "…"`, `--new`, `--volume 0–1`
  (default 0.15), `--duck` (default 6), `--file`, `--synth`, `--off`, `--save`.
- Every track is levelled to −14 LUFS before `volume`.

## Other rules

- **Node ≥ 20** for Playwright, Capacitor and Wrangler; use a version
  manager's binary if the system Node is older.
- Secrets are piped, never echoed.

## Installing the two skills

They live in this repo under `skills/` and are linked into Claude Code once
per machine:

```bash
ln -s onboarding-promo-video/skills/onboarding-video ~/.claude/skills/onboarding-video
ln -s onboarding-promo-video/skills/promo-video ~/.claude/skills/promo-video
```
