// A take script: drives the real app and marks where each narration line starts.
// Copy to the project folder (e.g. tour.mjs), then: node tour.mjs [scene,scene...]
// With scene names it records a test take (raw/<format>/<name>-test.*) of just those.
//
// Rules that keep a take usable:
// - rec.cue(id) where a subs.json line should start. Ids not in subs.json just
//   continue the line before (useful markers for "cap" in video.json).
// - Wrap every wait you don't want on screen in rec.cutStart()/rec.cutEnd():
//   a slow job, an email code, a page reload.
// - Never hide a broken feature to make the video work: fix the app, or ask.
import fs from "node:fs";
import path from "node:path";
const L = process.env.PROMO_LIB || `${process.env.HOME}/.claude/skills/onboarding-promo-video/scripts/lib.mjs`;
const { BASE, DIR, start, click, type, hover, moveTo, scroll, drag, sweep, untilStill, sleep } = await import(L);

// Other people's data never appears legibly. Blur lists of members, emails,
// authors; unblur the demo account's own row. Native <select> popups cannot be
// styled: don't open one that lists people; pick with selectOption() instead.
const MASK = `
/* .member-list .email, .activity li { filter: blur(7px); } */
`;

const only = process.argv[2] ? process.argv[2].split(",") : null;
const rec = await start(only ? "tour-test" : "tour", { storageState: path.join(DIR, "state.json"), extraCss: MASK });
const { page } = rec;
const settle = async (ms = 1500) => { await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {}); await sleep(ms); };

// Waiting on a value only a person can give (an email code): the take pauses,
// the wait is cut, and the person runs:  ! echo 123456 > <project>/code.txt
async function waitForCode() {
  const file = path.join(DIR, "code.txt");
  rec.cutStart();
  fs.rmSync(file, { force: true });
  console.log(`WAITING for code in ${file}`);
  let code = "";
  while (!/^\d{4,8}$/.test(code)) { await sleep(1000); try { code = fs.readFileSync(file, "utf8").trim(); } catch {} }
  rec.cutEnd();
  return code;
}

// Charts drawn on canvas: the plot is usually the largest canvas, not the first.
async function plotOf(container) {
  const boxes = [];
  for (const cv of await container.locator("canvas").all()) { const b = await cv.boundingBox(); if (b) boxes.push(b); }
  const bb = boxes.sort((a, b) => b.width * b.height - a.width * a.height)[0];
  return (fx, fy) => [bb.x + bb.width * fx, bb.y + bb.height * fy];
}

const scenes = {
  async home() {
    await page.goto(`${BASE}/`);
    await settle(2500);
    rec.cue("home");
    await sleep(4000);
  },

  // async signup() { ... rec.cue("join"); ... const code = await waitForCode(); ... }
  // async feature() { rec.cue("feature"); await click(page, page.getByRole("button", { name: "Run" })); rec.cutStart(); ...; rec.cutEnd(); }
  // Reopening a saved item "as a later visit": cut a reload, then pick it from the list.

  async end() {
    rec.cue("end");
    await sleep(4000);
  },
};

if (only && !only.includes("home")) { await page.goto(`${BASE}/`); await settle(2000); }
for (const [name, fn] of Object.entries(scenes)) {
  if (only && !only.includes(name)) continue;
  try { await fn(); } catch (e) {
    console.log(`SCENE ${name} FAILED: ${e.message.split("\n")[0]}`);
    await page.screenshot({ path: path.join(DIR, `fail-${name}.png`) });
  }
}
await rec.stop();
console.log("DONE");
