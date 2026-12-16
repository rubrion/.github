#!/usr/bin/env node
// App Store screenshots from the real web app, as the iOS shell sees it.
//
//   cd <repo with playwright installed>   # resolves `playwright` / `@playwright/test` from here
//   REVIEW_PASSWORD="$(infisical secrets get REVIEW_PASSWORD --plain ...)" \
//     node <skill>/scripts/ios-shots.mjs shots.json
//
// shots.json (paths relative to the json file):
// {
//   "url": "https://app.example.com",          // origin; step paths are joined to it
//   "marker": "ExampleApp",                    // capacitor appendUserAgent
//   "locale": "pt-BR", "timezone": "America/Sao_Paulo",
//   "out": "../store/ios",                     // folder for the PNGs
//   "devices": ["iphone-63", "iphone-69", "ipad-13"], // keys of DEVICES below (default: these three)
//   "hide": ["[data-cookie-banner]"],          // CSS hidden before every shot (banners, toasts)
//   "login": [                                 // run once per device
//     { "goto": "/entrar" },
//     { "fill": "#email", "value": "review@example.com" },
//     { "fill": "#senha", "env": "REVIEW_PASSWORD" },  // secret only from env, never in the json
//     { "click": "button[type=submit]" },
//     { "waitForURL": "**/" }
//   ],
//   "pages": [                                 // one shot each, numbered in order
//     { "name": "inicio", "steps": [{ "goto": "/" }] },
//     { "name": "projeto", "steps": [{ "goto": "/projetos" }, { "click": "text=Casa Mirante" }] }
//   ]
// }
// Steps: goto, fill (+ value | env), click, press, waitFor (selector), waitForURL, wait (ms), scroll (px).
// Every page also waits for network idle + `settle` ms (default 1500) before the shot.
// Output: <out>/<device>-<n>-<name>.png, RGB (no alpha), size checked against the device.
// Read-only by design: use it for navigation, never for steps that save data.

import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';

const DEVICES = {
	// iPhone 6.9" (required): 1320×2868
	'iphone-69': { viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, size: [1320, 2868],
		ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' },
	// iPhone with Dynamic Island, medium display (6.3", REQUIRED since 2026: the
	// "iPhone with Dynamic Island (medium display)" slot rejects 6.9" images): 1206×2622
	'iphone-63': { viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, size: [1206, 2622],
		ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' },
	// iPhone 6.9" alt: 1290×2796
	'iphone-69-alt': { viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, size: [1290, 2796],
		ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' },
	// iPad 13" (required when TARGETED_DEVICE_FAMILY has 2): 2064×2752
	'ipad-13': { viewport: { width: 1032, height: 1376 }, deviceScaleFactor: 2, size: [2064, 2752],
		ua: 'Mozilla/5.0 (iPad; CPU OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' },
};

const cfgPath = resolve(process.argv[2] ?? 'shots.json');
const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
const base = dirname(cfgPath);
const out = resolve(base, cfg.out ?? '.');
mkdirSync(out, { recursive: true });

const req = createRequire(join(process.cwd(), 'noop.js'));
let pw;
for (const m of ['playwright', '@playwright/test']) { try { pw = req(m); break; } catch {} }
if (!pw) { console.error('playwright not found from', process.cwd(), '- run from a folder that has it installed'); process.exit(1); }
const { chromium } = pw;

const abs = (p) => (/^https?:/.test(p) ? p : new URL(p, cfg.url).toString());

async function run(page, steps) {
	for (const s of steps ?? []) {
		if (s.goto) await page.goto(abs(s.goto), { waitUntil: 'domcontentloaded' });
		else if (s.fill) {
			const v = s.env ? process.env[s.env] : s.value;
			if (v == null || v === '') throw new Error(`fill ${s.fill}: ${s.env ? `env ${s.env} is empty` : 'no value'}`);
			await page.locator(s.fill).first().fill(v);
		} else if (s.click) await page.locator(s.click).first().click();
		else if (s.press) await page.keyboard.press(s.press);
		else if (s.waitFor) await page.locator(s.waitFor).first().waitFor({ timeout: s.timeout ?? 20000 });
		else if (s.waitForURL) await page.waitForURL(s.waitForURL, { timeout: s.timeout ?? 20000 });
		else if (s.wait) await page.waitForTimeout(s.wait);
		else if (s.scroll) await page.mouse.wheel(0, s.scroll);
	}
}

// PNG header: width/height at bytes 16..23, color type at byte 25 (2 = RGB, 6 = RGBA)
const pngInfo = (buf) => ({ w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), alpha: buf[25] === 6 || buf[25] === 4 });

const browser = await chromium.launch();
let bad = 0;
try {
	for (const key of cfg.devices ?? ['iphone-63', 'iphone-69', 'ipad-13']) {
		const d = DEVICES[key];
		if (!d) throw new Error(`unknown device ${key}`);
		const ctx = await browser.newContext({
			viewport: d.viewport, deviceScaleFactor: d.deviceScaleFactor, isMobile: true, hasTouch: true,
			userAgent: `${d.ua} ${cfg.marker ?? ''}`.trim(),
			locale: cfg.locale ?? 'pt-BR', timezoneId: cfg.timezone ?? 'America/Sao_Paulo',
		});
		const page = await ctx.newPage();
		await run(page, cfg.login);
		let n = 0;
		for (const p of cfg.pages) {
			n++;
			await run(page, p.steps);
			await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
			if (cfg.hide?.length) await page.addStyleTag({ content: `${cfg.hide.join(',')}{display:none!important}` });
			await page.waitForTimeout(p.settle ?? cfg.settle ?? 1500);
			const file = join(out, `${key}-${n}-${p.name}.png`);
			// omitBackground false + white page background = no alpha in the PNG
			const buf = await page.screenshot({ path: file, omitBackground: false });
			const i = pngInfo(buf);
			const ok = i.w === d.size[0] && i.h === d.size[1] && !i.alpha;
			if (!ok) bad++;
			console.log(`${ok ? '✓' : '✗'} ${file} ${i.w}x${i.h}${i.alpha ? ' RGBA' : ' RGB'} (${page.url()})`);
		}
		await ctx.close();
	}
} finally {
	await browser.close();
}
process.exit(bad ? 1 : 0);
