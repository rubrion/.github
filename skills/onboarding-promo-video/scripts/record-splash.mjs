// Record the opening logo splash (templates/splash.html, copied into the project
// and edited) as raw/<format>/splash.mkv. video.json "titleTake": "splash" then
// opens the video with it instead of the drawn title card ("titleSeconds" long).
//
//   node record-splash.mjs [splash.html] [seconds]
import path from "node:path";
import { DIR, start, sleep } from "./lib.mjs";

const file = path.resolve(DIR, process.argv[2] || "splash.html");
const seconds = Number(process.argv[3] || 4.6);
const rec = await start("splash", { extraCss: "#__cursor{display:none!important}", mirror: false });
const { page } = rec;
await page.goto(`file://${file}`);
await page.waitForLoadState("networkidle").catch(() => {});
await page.evaluate(() => document.fonts.ready);
await sleep(600);
rec.cue("splash");
await page.evaluate(() => window.play());
await sleep(seconds * 1000);
await rec.stop();
console.log("DONE splash");
