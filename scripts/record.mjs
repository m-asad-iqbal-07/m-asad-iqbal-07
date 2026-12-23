// Records the real websites in Chrome: open a page, scroll it, move to the next one.
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright-core";

const SITES = {
  "98-dumpster-rental": [
    ["https://98dumpsterrental.com/", 2600],
    ["https://98dumpsterrental.com/service-areas/", 1500],
    ["https://98dumpsterrental.com/miami-dade-county/dumpster-rentals-coral-gables/", 1500],
  ],
  "bh-website": [["https://bhgeneralcontractor.com/", 4200]],
  azlaan: [["http://127.0.0.1:3000/", 4200]],
};
const todo = Object.keys(SITES).filter((n) => !existsSync(`assets/${n}.webp`));
if (!todo.length) process.exit(0);

const FPS = 15;
const browser = await chromium.launch({ channel: "chrome", args: ["--no-sandbox"] });
for (const name of todo) {
  const dir = `/tmp/rec-${name}`;
  try {
    mkdirSync(dir, { recursive: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
    let f = 0;
    const shot = () => page.screenshot({ path: `${dir}/${String(f++).padStart(4, "0")}.jpg`, type: "jpeg", quality: 88 });
    for (const [url, dist] of SITES[name]) {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
      await page.waitForTimeout(5000);
      // Load lazy images first, then go back to the top
      for (let y = 0; y < dist + 900; y += 400) { await page.mouse.wheel(0, 400); await page.waitForTimeout(150); }
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
      await page.evaluate(() => { history.scrollRestoration = "manual"; document.documentElement.style.scrollBehavior = "auto"; scrollTo(0, 0); });
      await page.waitForTimeout(6000);
      for (let i = 0; i < FPS; i++) await shot();
      const n = Math.round((dist / 520) * FPS);
      for (let i = 1; i <= n; i++) {
        const t = i / n, e = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2;
        await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), Math.round(dist * e));
        await shot();
      }
      for (let i = 0; i < FPS / 2; i++) await shot();
    }
    await page.close();
    const input = ["-v", "error", "-y", "-framerate", String(FPS), "-i", `${dir}/%04d.jpg`];
    execFileSync("ffmpeg", [...input, "-c:v", "libx264", "-crf", "25", "-pix_fmt", "yuv420p", "-movflags", "+faststart", `assets/${name}.mp4`]);
    execFileSync("ffmpeg", [...input, "-vf", "fps=10,scale=560:315:flags=lanczos", "-c:v", "libwebp_anim", "-q:v", "45", "-compression_level", "5", "-loop", "0", `assets/${name}.webp`]);
  } catch (e) { console.error(name, e.message); }
  rmSync(dir, { recursive: true, force: true });
}
await browser.close();
