#!/usr/bin/env node
// Desktop screenshots for the Microsoft Store listing (1920×1080 by default),
// taken from the production web app on the reviewer account, with the desktop
// shell's user-agent marker so the page renders as it does inside the app.
//
//   node desktop-shots.mjs config.json
//
// config.json (keep it outside the repo; secrets come from env vars):
// {
//   "base": "https://app.example.com",
//   "out": "/abs/path/<app>-desktop/store",
//   "locale": "pt",                       // file prefix: pt-1-<name>.png
//   "marker": "ExampleDesktop",           // MARCA in src-tauri/src/lib.rs
//   "viewport": [1920, 1080],             // optional
//   "colorScheme": "light",               // optional
//   "login": [                            // optional, run once, in order
//     { "goto": "/entrar" },
//     { "fill": "input[type=email]", "env": "REVIEW_EMAIL" },
//     { "fill": "input[type=password]", "env": "REVIEW_PASSWORD" },
//     { "click": "button[type=submit]" },
//     { "waitForURL": "**/inicio" }
//   ],
//   "shots": [
//     { "name": "inicio", "path": "/inicio" },
//     { "name": "projeto", "path": "/projetos/123", "waitFor": "text=Fases", "delay": 1500 },
//     { "name": "assistente", "path": "/inicio", "steps": [ { "click": "text=Assistente" } ] }
//   ]
// }
// Run with the secret filled inline, never echoed:
//   REVIEW_PASSWORD="$(infisical secrets get REVIEW_PASSWORD --plain ...)" REVIEW_EMAIL=... node desktop-shots.mjs cfg.json

import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';

function loadChromium() {
  const roots = [
    process.cwd() + '/',
    join(homedir(), '.claude/skills/onboarding-promo-video/scripts/'),
    import.meta.url,
  ];
  for (const r of roots) {
    const req = createRequire(r);
    for (const m of ['playwright', 'playwright-core']) {
      try { return req(m).chromium; } catch {}
    }
  }
  console.error('Playwright not found. Run from a folder with playwright installed, or:\n  cd ~/.claude/skills/onboarding-promo-video/scripts && npm install && npx playwright-core install chromium');
  process.exit(1);
}

async function step(page, base, s) {
  if (s.goto) await page.goto(new URL(s.goto, base).href, { waitUntil: 'networkidle' });
  if (s.fill) {
    const v = s.env ? process.env[s.env] : s.value;
    if (v == null || v === '') throw new Error(`empty value for ${s.fill}${s.env ? ` (env ${s.env})` : ''}`);
    await page.fill(s.fill, v);
  }
  if (s.click) await page.click(s.click);
  if (s.press) await page.keyboard.press(s.press);
  if (s.waitForURL) await page.waitForURL(s.waitForURL);
  if (s.waitFor) await page.waitForSelector(s.waitFor);
  if (s.delay) await page.waitForTimeout(s.delay);
}

const cfgPath = process.argv[2];
if (!cfgPath) { console.error('usage: node desktop-shots.mjs config.json'); process.exit(1); }
const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
const [width, height] = cfg.viewport ?? [1920, 1080];
mkdirSync(cfg.out, { recursive: true });

const chromium = loadChromium();
const browser = await chromium.launch();
const probe = await browser.newPage();
const ua = (await probe.evaluate(() => navigator.userAgent)).replace('HeadlessChrome', 'Chrome') + (cfg.marker ? ` ${cfg.marker}` : '');
await probe.close();

const ctx = await browser.newContext({
  viewport: { width, height },
  deviceScaleFactor: 1,
  userAgent: ua,
  colorScheme: cfg.colorScheme ?? 'light',
  locale: cfg.locale === 'pt' ? 'pt-BR' : cfg.locale === 'en' ? 'en-US' : cfg.locale,
});
const page = await ctx.newPage();
try {
  for (const s of cfg.login ?? []) await step(page, cfg.base, s);
  let n = 0;
  for (const shot of cfg.shots) {
    n += 1;
    await page.goto(new URL(shot.path, cfg.base).href, { waitUntil: 'networkidle' });
    for (const s of shot.steps ?? []) await step(page, cfg.base, s);
    if (shot.waitFor) await page.waitForSelector(shot.waitFor);
    await page.waitForTimeout(shot.delay ?? 1000);
    const file = join(cfg.out, `${cfg.locale ?? 'pt'}-${n}-${shot.name}.png`);
    await page.screenshot({ path: file });
    console.log(file);
  }
} finally {
  await browser.close();
}
