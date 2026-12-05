// Look at pages before scripting a take: their text, their controls (with the
// ids and accessible names a take script needs) and a screenshot each.
//
//   node probe.mjs <path>[,<path>...] [storageState.json]
// Writes probe/<page>.png and prints, per page, the visible text and controls.
// Read the screenshots: untranslated labels, real people's names, broken
// states and placeholder data all show up here, before they show up on video.
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { DIR, CONFIG, BASE, FORMATS } from "./lib.mjs";

const F = FORMATS[process.env.PROMO_FORMAT || CONFIG.format || "desktop"];
const paths = (process.argv[2] || "/").split(",");
const state = process.argv[3];
const root = path.join(process.env.HOME, ".cache", "ms-playwright");
const chrome = process.env.CHROME_PATH || path.join(root, fs.readdirSync(root).filter((d) => /^chromium-\d+$/.test(d)).sort().pop(), "chrome-linux64", "chrome");
// Same local mirror as the takes (video.json "mirror"): production hostnames served by the local server.
const m = CONFIG.mirror;
const args = m ? [
  "--disable-features=HttpsUpgrades,HttpsFirstBalancedModeAutoEnable,HttpsFirstModeV2ForEngagedSites",
  `--host-resolver-rules=${m.domains.map((d) => `MAP *.${d}:80 127.0.0.1:${m.port}, MAP ${d}:80 127.0.0.1:${m.port}`).join(", ")}`,
] : [];
const b = await chromium.launch({ executablePath: chrome, args });
const ctx = await b.newContext({
  viewport: { width: Math.round(F.W / F.scale), height: Math.round(F.H / F.scale) }, deviceScaleFactor: 1,
  isMobile: F.mobile, hasTouch: F.mobile, locale: CONFIG.locale || "en-US", ...(state ? { storageState: path.resolve(DIR, state) } : {}),
});
const p = await ctx.newPage();
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("response", (r) => { if (r.status() >= 400 && /\/api\//.test(r.url())) errors.push(`${r.status()} ${r.url()}`); });
fs.mkdirSync(path.join(DIR, "probe"), { recursive: true });
for (const route of paths) {
  await p.goto(route.startsWith("http") ? route : BASE + route);
  await p.waitForLoadState("networkidle").catch(() => {});
  await p.waitForTimeout(2500);
  const shot = path.join(DIR, "probe", (route.replace(/\W+/g, "_") || "root") + ".png");
  await p.screenshot({ path: shot });
  const controls = await p.evaluate(() => [...new Set([...document.querySelectorAll("button,a,select,input,textarea,[role=tab],[role=button]")]
    .filter((e) => e.offsetParent !== null)
    .map((e) => `${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}[${(e.getAttribute("aria-label") || e.innerText || e.getAttribute("placeholder") || "").trim().replace(/\s+/g, " ").slice(0, 50)}]`))]);
  console.log(`===== ${route} -> ${p.url()}\n${shot}`);
  console.log((await p.locator("body").innerText()).replace(/\n{2,}/g, "\n").slice(0, 2500));
  console.log("--- controls:\n" + controls.join("\n"));
}
if (errors.length) console.log("--- errors:\n" + [...new Set(errors)].join("\n"));
await b.close();
