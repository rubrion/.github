// Capture harness: headed Chromium on an Xvfb display, recorded by ffmpeg
// x11grab, with a drawn cursor, click ripples and a timeline of subtitle cues.
//
// Import it from the project folder's take scripts (copy this file there, or
// import by absolute path). Everything project-specific comes from
// ./video.json next to the take script: base URL, format, scale.
//
//   const rec = await start("tour", { storageState: "state.json", extraCss: MASK });
//   rec.cue("home"); ... rec.cutStart(); ...wait...; rec.cutEnd(); ... await rec.stop();
//
// Writes raw/<format>/<name>.mkv and .json ({duration, cues, cuts, format}).
import { chromium } from "playwright-core";
import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export const DIR = process.env.PROMO_DIR || process.cwd();
export const CONFIG = JSON.parse(fs.readFileSync(path.join(DIR, "video.json"), "utf8"));
export const BASE = (CONFIG.baseUrl || "").replace(/\/+$/, "");
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// desktop: 1920x1080 at 1.25x (a 1536x864 CSS viewport, a laptop's view).
// mobile: 1080x1920 at 2x (a 540x960 CSS viewport, a phone's layout). Chrome
// will not make a window narrower than 500 CSS px, so 3x (360 px) cannot be had.
export const FORMATS = {
  desktop: { W: 1920, H: 1080, scale: 1.25, mobile: false },
  mobile: { W: 1080, H: 1920, scale: 2, mobile: true },
};
const MOBILE_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const root = path.join(process.env.HOME, ".cache", "ms-playwright");
  const dirs = fs.existsSync(root) ? fs.readdirSync(root).filter((d) => /^chromium-\d+$/.test(d)).sort() : [];
  if (!dirs.length) throw new Error("No Playwright Chromium found: run `npx playwright-core install chromium` or set CHROME_PATH.");
  return path.join(root, dirs[dirs.length - 1], "chrome-linux64", "chrome");
}

const CURSOR = (touch) => `
(() => {
  if (window.__cursor) return;
  window.__cursor = true;
  const install = () => {
    const c = document.createElement('div');
    c.id = '__cursor';
    c.innerHTML = ${touch}
      ? '<div style="width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:rgba(0,0,0,.18);border:2px solid rgba(255,255,255,.9)"></div>'
      : '<svg width="28" height="28" viewBox="0 0 24 24"><path d="M4 2 L4 20 L9 15.5 L12.5 22.5 L15.5 21 L12 14 L19 14 Z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    Object.assign(c.style, { position: 'fixed', left: '0', top: '0', zIndex: 2147483647, pointerEvents: 'none',
      transform: 'translate(' + (window.__cx ?? 0) + 'px,' + (window.__cy ?? 0) + 'px)', filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.35))' });
    document.documentElement.appendChild(c);
    const st = document.createElement('style');
    st.textContent = '@keyframes __rip{from{transform:translate(-50%,-50%) scale(.2);opacity:.75}to{transform:translate(-50%,-50%) scale(1);opacity:0}}' +
      '.__rip{position:fixed;width:56px;height:56px;border-radius:50%;background:rgba(0,173,239,.45);border:2px solid rgba(0,173,239,.9);pointer-events:none;z-index:2147483646;animation:__rip .55s ease-out forwards}' +
      (window.__extraCss || '');
    document.documentElement.appendChild(st);
    window.addEventListener('mousemove', (e) => { window.__cx = e.clientX; window.__cy = e.clientY;
      c.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)'; }, true);
    window.addEventListener('mousedown', (e) => { const r = document.createElement('div'); r.className = '__rip';
      r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.documentElement.appendChild(r);
      setTimeout(() => r.remove(), 700); }, true);
  };
  if (document.documentElement) install(); else document.addEventListener('DOMContentLoaded', install);
})();`;

// Downloads stay in the page: the app's own anchor click is caught and its
// file name logged ("DOWNLOAD <name>"). Otherwise Chrome's download bubble,
// showing Playwright's GUID-named temp files, covers the recording.
const SWALLOW_DOWNLOADS = `(() => {
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.hasAttribute('download')) { console.log('DOWNLOAD ' + this.download); return; }
    return click.call(this);
  };
})();`;

/**
 * @param name  take name: raw/<name>.mkv
 * @param opts.storageState  a Playwright storage state file (a signed-in session)
 * @param opts.extraCss      CSS injected into every page (blur other people's data here)
 * @param opts.format        "desktop" | "mobile" (default: video.json "format")
 * @param opts.browserBar    true to keep the tab and address bar in the frame (default false)
 * @param opts.locale        e.g. "pt-BR" (default: video.json "locale" or "en-US")
 * @param opts.args          extra Chromium flags
 * @param opts.mirror        record a local server under production hostnames (default: video.json "mirror"):
 *                           { port: 4399, domains: ["example.com"], hosts: ["app.example.com", "shop.example.com"] }.
 *                           Chromium maps *.<domain> to 127.0.0.1:<port>, never upgrades to https (an upgrade
 *                           would land on production), treats the hosts as secure origins (clipboard, geolocation),
 *                           and the take aborts on any https request to those domains.
 * @param opts.userAgentSuffix  appended to the user agent (default: video.json "userAgentSuffix"), e.g. a
 *                           store app's WebView token so the server renders the app variant
 */
// A take killed from outside leaves its x11grab and Xvfb running: the next take
// on the same display then records into the same file twice. Clear them first.
function clearStale(display) {
  const me = String(process.pid);
  const out = execSync("ps -eo pid=,args=", { encoding: "utf8" });
  for (const line of out.split("\n")) {
    const m = line.trim().match(/^(\d+)\s+(.*)$/);
    if (!m || m[1] === me) continue;
    const args = m[2];
    if ((/^ffmpeg .*-f x11grab/.test(args) && args.includes(`-i ${display}.0`)) || args.startsWith(`Xvfb ${display} `)) {
      try { process.kill(Number(m[1]), "SIGKILL"); console.log(`killed stale ${args.split(" ")[0]} (${m[1]})`); } catch {}
    }
  }
}

export async function start(name, opts = {}) {
  const format = opts.format || process.env.PROMO_FORMAT || CONFIG.format || "desktop";
  const F = FORMATS[format];
  if (!F) throw new Error(`unknown format ${format}`);
  const locale = opts.locale || CONFIG.locale || "en-US";
  const lang = locale.replace("-", "_");
  const SPARE = 400; // room above the page for the browser bar
  const display = process.env.PROMO_DISPLAY || ":99";
  clearStale(display);
  const mirror = opts.mirror ?? CONFIG.mirror ?? null;
  const features = ["Translate", "TranslateUI"];
  const mirrorArgs = [];
  if (mirror) {
    features.push("HttpsUpgrades", "HttpsFirstBalancedModeAutoEnable", "HttpsFirstModeV2ForEngagedSites");
    mirrorArgs.push(`--host-resolver-rules=${mirror.domains.map((d) => `MAP *.${d}:80 127.0.0.1:${mirror.port}, MAP ${d}:80 127.0.0.1:${mirror.port}`).join(", ")}`);
    if (mirror.hosts?.length) mirrorArgs.push(`--unsafely-treat-insecure-origin-as-secure=${mirror.hosts.map((h) => `http://${h}`).join(",")}`);
  }
  const xvfb = spawn("Xvfb", [display, "-screen", "0", `${F.W}x${F.H + SPARE}x24`, "-nolisten", "tcp"], { stdio: "ignore" });
  await sleep(800);
  // X11, not Wayland: under Wayland Chromium renders where x11grab can't see (black video).
  const env = Object.fromEntries(Object.entries({ ...process.env, DISPLAY: display })
    .filter(([k]) => k !== "WAYLAND_DISPLAY").concat([["LANG", `${lang}.UTF-8`], ["LANGUAGE", lang]]));
  const browser = await chromium.launch({
    headless: false,
    executablePath: chromePath(),
    env,
    args: [`--window-size=${Math.round(F.W / F.scale)},${Math.round((F.H + SPARE) / F.scale)}`, "--window-position=0,0",
      `--disable-features=${features.join(",")}`, "--disable-translate", "--test-type", "--ozone-platform=x11",
      "--disable-gpu", "--hide-scrollbars", "--disable-infobars", "--no-first-run",
      `--force-device-scale-factor=${F.scale}`, `--lang=${locale}`, ...mirrorArgs, ...(opts.args || [])],
  });
  const context = await browser.newContext({
    viewport: null, locale, colorScheme: opts.colorScheme || "light", timezoneId: opts.timezoneId || CONFIG.timezone || "UTC",
    ...(F.mobile ? { userAgent: MOBILE_UA } : {}),
    ...(opts.storageState ? { storageState: opts.storageState } : {}),
  });
  await context.addInitScript(`window.__extraCss = ${JSON.stringify(opts.extraCss || "")};` + CURSOR(F.mobile));
  await context.addInitScript(SWALLOW_DOWNLOADS);
  const page = await context.newPage();
  if (mirror) {
    const prod = new RegExp(`^https://([^/]*\\.)?(${mirror.domains.map((d) => d.replace(/\./g, "\\.")).join("|")})(/|:|$)`);
    page.on("request", (r) => {
      if (prod.test(r.url())) { console.log(`PRODUCTION REQUEST, aborting take: ${r.url()}`); process.exit(3); }
    });
  }
  const suffix = opts.userAgentSuffix ?? CONFIG.userAgentSuffix;
  if (suffix) {
    // Emulation, not an extra header: the header route doesn't reach every request.
    const cdp = await context.newCDPSession(page);
    const ua = await page.evaluate(() => navigator.userAgent);
    await cdp.send("Emulation.setUserAgentOverride", { userAgent: `${ua} ${suffix}` });
  }
  page.on("console", (m) => { if (m.text().startsWith("DOWNLOAD ")) console.log(m.text()); });
  await page.goto("about:blank");
  await sleep(500);

  // Size the window so the page area is exactly W x H, then record only that
  // area (from y = bar height), unless the browser bar is wanted in frame.
  const cdp = await context.newCDPSession(page);
  const { windowId } = await cdp.send("Browser.getWindowForTarget");
  const bar = await page.evaluate(() => window.outerHeight - window.innerHeight);
  const barPx = Math.round(bar * F.scale);
  await cdp.send("Browser.setWindowBounds", {
    windowId, bounds: { left: 0, top: 0, width: Math.round(F.W / F.scale), height: Math.round((F.H + barPx) / F.scale) },
  });
  await sleep(400);
  const grabY = opts.browserBar ? 0 : barPx;
  const inner = await page.evaluate(() => [innerWidth, innerHeight]);
  if (Math.abs(inner[0] * F.scale - F.W) > 2 || Math.abs(inner[1] * F.scale - F.H) > 2) {
    console.log(`WARNING: page is ${inner[0] * F.scale}x${inner[1] * F.scale}, not ${F.W}x${F.H}`);
  }

  const file = path.join(DIR, "raw", format, `${name}.mkv`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "x11grab", "-draw_mouse", "0", "-framerate", "30",
    "-video_size", `${F.W}x${F.H}`, "-i", `${display}.0+0,${grabY}`, "-c:v", "libx264", "-preset", "veryfast", "-crf", "14",
    "-pix_fmt", "yuv420p", file], { stdio: ["pipe", "inherit", "inherit"] });
  const reap = () => { try { ff.kill("SIGKILL"); } catch {} try { xvfb.kill("SIGKILL"); } catch {} };
  process.once("exit", reap);
  for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"]) process.once(sig, () => { reap(); process.exit(130); });
  const t0 = Date.now() + 250;
  const cues = [];
  const cuts = [];
  const now = () => (Date.now() - t0) / 1000;

  let cur = null;
  return {
    page, context, browser, now, format, mobile: F.mobile,
    /** A subtitle starts here. Ids not in subs.json just extend the previous one. */
    cue(id) {
      if (cur) cur.end = now();
      cur = { id, start: now() };
      cues.push(cur);
      console.log(`[${now().toFixed(1)}] ${id}`);
    },
    /** Drop what follows from the video (waiting on a code, a slow job...). */
    cutStart() { cuts.push({ start: now() }); },
    cutEnd() { cuts[cuts.length - 1].end = now(); },
    async stop() {
      if (cur) cur.end = now();
      if (cuts.length && cuts[cuts.length - 1].end === undefined) cuts[cuts.length - 1].end = now();
      const duration = now();
      if (ff.exitCode === null) {
        ff.stdin.write("q"); ff.stdin.end();
        await new Promise((r) => ff.on("close", r));
      } else {
        console.log(`WARNING: ffmpeg had already exited (${ff.exitCode}); the take was not recorded.`);
      }
      await browser.close();
      xvfb.kill();
      fs.writeFileSync(path.join(DIR, "raw", format, `${name}.json`), JSON.stringify({ duration, cues, cuts, format }, null, 2));
    },
  };
}

export async function moveTo(page, x, y, ms = 650) {
  const from = await page.evaluate(() => [window.__cx ?? innerWidth / 2, window.__cy ?? innerHeight / 2]);
  const steps = Math.max(12, Math.round(ms / 16));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    await page.mouse.move(from[0] + (x - from[0]) * e, from[1] + (y - from[1]) * e);
    await sleep(ms / steps);
  }
}

async function center(locator) {
  await locator.scrollIntoViewIfNeeded();
  const b = await locator.boundingBox();
  if (!b) throw new Error("no box for locator");
  return [b.x + b.width / 2, b.y + b.height / 2];
}

export async function hover(page, locator, ms) {
  const [x, y] = await center(locator);
  await moveTo(page, x, y, ms);
  await sleep(250);
}

export async function click(page, locator, { pause = 500, ms } = {}) {
  const [x, y] = await center(locator);
  await moveTo(page, x, y, ms);
  await sleep(180);
  await page.mouse.down(); await sleep(70); await page.mouse.up();
  await sleep(pause);
}

export async function type(page, locator, text, delay = 55) {
  await click(page, locator, { pause: 200 });
  await locator.pressSequentially(text, { delay });
  await sleep(300);
}

export async function scroll(page, dy, ms = 1200, selector = null) {
  await page.evaluate(([dy, sel]) => {
    const el = sel ? document.querySelector(sel) : (document.scrollingElement || document.documentElement);
    el.scrollBy({ top: dy, behavior: "smooth" });
  }, [dy, selector]);
  await sleep(ms);
}

/** Press, glide, release: drawing on a chart, dragging a card or a slider. */
export async function drag(page, from, to, ms = 900) {
  await moveTo(page, ...from, 600);
  await page.mouse.down();
  await sleep(120);
  await moveTo(page, ...to, ms);
  await sleep(150);
  await page.mouse.up();
}

/** Glide across an element at one height: shows a chart's tooltip moving. */
export async function sweep(page, locator, from = 0.15, to = 0.92, ms = 3500, yf = 0.5) {
  const b = await locator.boundingBox();
  if (!b) return;
  await moveTo(page, b.x + b.width * from, b.y + b.height * yf, 600);
  const steps = 60;
  for (let i = 0; i <= steps; i++) {
    await page.mouse.move(b.x + b.width * (from + (to - from) * i / steps), b.y + b.height * yf);
    await sleep(ms / steps);
  }
}

/** Wait until the page stops changing: a streamed answer, a slow render. */
export async function untilStill(page, { checks = 4, maxSeconds = 120 } = {}) {
  let last = -1, still = 0;
  for (let i = 0; i < maxSeconds && still < checks; i++) {
    await sleep(1000);
    const n = await page.evaluate(() => document.body.innerText.length);
    still = n === last ? still + 1 : 0;
    last = n;
  }
}
