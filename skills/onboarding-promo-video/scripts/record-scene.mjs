// Record an explainer animation (templates/scene.html, copied into the project
// and edited) as a take. Each step stays on screen for its narration plus a
// breath, so list its id in video.json "noSpeed": build.py then never speeds it up.
//
//   node record-scene.mjs [scene.html] [take-name]
import fs from "node:fs";
import path from "node:path";
import { DIR, CONFIG, start, sleep } from "./lib.mjs";

const file = path.resolve(DIR, process.argv[2] || "scene.html");
const take = process.argv[3] || path.basename(file, ".html");
const subs = JSON.parse(fs.readFileSync(path.join(DIR, "subs.json"), "utf8"));
const lang = CONFIG.lang || "en";
const meta = path.join(DIR, "voice", lang, "durations.json");
const durations = fs.existsSync(meta) ? JSON.parse(fs.readFileSync(meta, "utf8")) : {};
const hold = (id) => (durations[id] ?? (subs[id]?.[lang] ?? "").length / 15) + 1.1;

const rec = await start(take, { extraCss: "#__cursor{display:none!important}" });
const { page } = rec;
await page.goto(`file://${file}`);
await page.evaluate(() => document.fonts.ready);
const steps = await page.evaluate(() => window.STEPS);
const missing = steps.filter((id) => !subs[id]);
if (missing.length) console.log(`WARNING: no subs.json line for ${missing.join(", ")}`);
await sleep(1200);
for (const [i, id] of steps.entries()) {
  rec.cue(id);
  await page.evaluate((n) => { window.go(n); }, i);   // fire and forget: the hold starts at the cue
  await sleep(hold(id) * 1000);
}
await rec.stop();
console.log(`DONE ${take}: ${steps.join(", ")}`);
