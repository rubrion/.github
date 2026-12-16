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
//   "locale": "pt",                       // browser locale (pt → pt-BR)
//   "prefix": "",                         // optional file prefix; default "<locale>-" (pt-1-<name>.png); "" → 1-<name>.png
//   "playwright": "/abs/path/project/",   // optional: folder whose node_modules has playwright
//   "loginPath": "/entrar",               // optional: abort if a shot lands here (session lost)
//   "marker": "ExampleDesktop",           // MARCA in src-tauri/src/lib.rs
//   "viewport": [1920, 1080],             // optional
//   "colorScheme": "light",               // optional
//   "login": [                            // optional, run once, in order
//     { "goto": "/entrar" },
//     { "fill": "input[type=email]", "env": "REVIEW_EMAIL" },
//     { "fill": "input[type=password]", "env": "REVIEW_PASSWORD" },
//     { "click": "button[type=submit]" },
//     { "waitForURL": "re:^(?!.*/entrar)" }  // "re:" = regex; else a glob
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

function loadChromium(extra) {
  const roots = [
    ...(extra ? [extra.endsWith('/') ? extra : extra + '/'] : []),
    ...(process.env.PLAYWRIGHT_DIR ? [process.env.PLAYWRIGHT_DIR + '/'] : []),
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
  console.error('Playwright not found. Set "playwright" in the config (or PLAYWRIGHT_DIR) to a folder with playwright in node_modules, or:\n  cd ~/.claude/skills/onboarding-promo-video/scripts && npm install && npx playwright-core install chromium');
  process.exit(1);
}

// networkidle never settles on pages that poll or stream; fall back to load.
async function go(page, url) {
  try { await page.goto(url, { waitUntil: 'networkidle', timeout: 20000 }); }
  catch (e) {
    if (!/Timeout/.test(String(e))) throw e;
    await page.waitForLoadState('load');
  }
}

const urlMatcher = (v) => v.startsWith('re:') ? new RegExp(v.slice(3)) : v;

async function step(page, base, s) {
  if (s.goto) await go(page, new URL(s.goto, base).href);
  if (s.fill) {
    const v = s.env ? process.env[s.env] : s.value;
    if (v == null || v === '') throw new Error(`empty value for ${s.fill}${s.env ? ` (env ${s.env})` : ''}`);
    await page.fill(s.fill, v);
  }
  if (s.click) await page.click(s.click);
  if (s.press) await page.keyboard.press(s.press);
  if (s.waitForURL) await page.waitForURL(urlMatcher(s.waitForURL), { timeout: 30000 });
  if (s.waitFor) await page.waitForSelector(s.waitFor);
  if (s.delay) await page.waitForTimeout(s.delay);
}

const cfgPath = process.argv[2];
if (!cfgPath) { console.error('usage: node desktop-shots.mjs config.json'); process.exit(1); }
const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
const [width, height] = cfg.viewport ?? [1920, 1080];
mkdirSync(cfg.out, { recursive: true });

const chromium = loadChromium(cfg.playwright);
let browser;
try { browser = await chromium.launch(); }
catch (e) {
  // the playwright package and the downloaded browser must be the same revision
  console.error(String(e).split('\n')[0] + '\nInstall the matching browser: cd <that folder> && npx playwright install chromium');
  process.exit(1);
}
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
    await go(page, new URL(shot.path, cfg.base).href);
    for (const s of shot.steps ?? []) await step(page, cfg.base, s);
    if (shot.waitFor) await page.waitForSelector(shot.waitFor);
    await page.waitForTimeout(shot.delay ?? 1500);
    if (cfg.loginPath && new URL(page.url()).pathname.startsWith(cfg.loginPath))
      throw new Error(`${shot.name}: landed on ${page.url()} (not signed in); no screenshot taken`);
    const prefix = cfg.prefix ?? `${cfg.locale ?? 'pt'}-`;
    const file = join(cfg.out, `${prefix}${n}-${shot.name}.png`);
    await page.screenshot({ path: file });
    console.log(file);
  }
} finally {
  await browser.close();
}
