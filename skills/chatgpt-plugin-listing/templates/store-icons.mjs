// Store icons for docs/store: the app's mark in white on a brand-colour tile at
// 512×512 (Claude icon, ChatGPT logo), plus the bare mark on transparent for
// light and dark composers. Set the four constants, then from the repo root:
//   node scripts/store-icons.mjs   (needs playwright resolvable from here)
// Read the PNGs afterwards.
const SVG_PATH = "../workers/brad-web-client/public/favicon.svg"; // the app's mark, relative to this script
const MARK_COLOR = "#c14d83"; // the colour the SVG strokes/fills with
const TILE = ["#e98bb6", "#c14d83", "#8f2f5d"]; // highlight, gradient start, gradient end
const DARK_MARK = "#e98bb6"; // mark colour on dark composers
import { chromium } from "playwright";
import { readFileSync } from "node:fs";

const svg = readFileSync(new URL(SVG_PATH, import.meta.url), "utf8");
const mark = (color, px) =>
  svg.replaceAll(MARK_COLOR, color).replace("<svg", `<svg style="width:${px}px;height:${px}px"`);
const tile = (px) => `<div style="width:${px}px;height:${px}px;display:grid;place-items:center;
  background: radial-gradient(120% 90% at 20% 0%, ${TILE[0]} 0%, transparent 60%), linear-gradient(160deg, ${TILE[1]} 0%, ${TILE[2]} 100%)">${mark("#fff", Math.round(px * 0.78))}</div>`;
const bare = (px, color) => `<div style="width:${px}px;height:${px}px;display:grid;place-items:center">${mark(color, Math.round(px * 0.92))}</div>`;
const out = (f) => new URL(`../docs/store/${f}`, import.meta.url).pathname;

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 512, height: 512 } });
const shot = async (html, file, transparent = false) => {
  await p.setContent(`<html><body style="margin:0;background:transparent">${html}</body></html>`);
  await p.screenshot({ path: out(file), omitBackground: transparent });
};
await shot(tile(512), "icon-512.png");
await shot(tile(512), "chatgpt/assets/logo.png");
await shot(bare(512, MARK_COLOR), "chatgpt/assets/icon.png", true);
await shot(bare(512, DARK_MARK), "chatgpt/assets/icon-dark.png", true);
await b.close();
