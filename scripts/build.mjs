// Builds everything the profile README shows. Runs daily from GitHub Actions.
// To replace a project video: delete its files in assets/, change the source below, push.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const CDN = "https://fiverr-res.cloudinary.com/video/upload/t_fiverr_hd/v1/video-attachments/project_item/attachment/";
// name: [source, phone video?]
const VIDEOS = {
  "allure-dispatch": ["c2311046b77866ec5aefa525470fb881-1797292703036/allure-dispatch-web-promo"],
  brothersfix: ["0c38bdba86c0e91ecff2486aad778ed5-1797294272933/brothersfix-erp-promo"],
  quickworx: ["ba2f86827b98ef0867919a8ebe2292c6-1797294773819/quickworx-app-promo", true],
  gymos: ["378782894783290fbd2d0140e1dfb466-1797294884363/gymos-promo"],
  ride: ["e1e55c42d85c983ab26be7acd012f0e1-1797294932712/ride-app-promo", true],
  "manhattan-lead": ["3c9759533227095ebc2cad278b5b5fb7-1797295143371/manhattan-lead-promo"],
  "affordable-seo": ["7d722ea9031ba82c84b063f39104856c-1797295353489/affordable-seo-website-promo"],
};
const RECORDED = ["98-dumpster-rental", "bh-website", "azlaan"]; // made by record.mjs
const APPS = [["BrothersFix", 6756797086], ["QuickWorX", 6756424360]];
const SITES = [
  ["Allure Dispatch", "Web platform", "https://dispatch.alluredigital.net"],
  ["Manhattan Lead", "Web platform", "https://app.manhattanlead.com"],
  ["98 Dumpster Rental", "Website", "https://98dumpsterrental.com", "https://98dumpsterrental.com/page-sitemap.xml"],
  ["BH General Contracting", "Website and CMS", "https://bhgeneralcontractor.com"],
];
// Store screenshots in the header: [app, screenshot number]
const SHOTS = [[6756797086, 3], [6756424360, 0], [6756797086, 4]];

const missing = Object.keys(VIDEOS).filter((n) => !existsSync(`assets/${n}.webp`) || !existsSync(`assets/${n}.mp4`));
if (process.argv.includes("--needs-media")) process.exit(missing.length ? 0 : 1);
mkdirSync("assets/fonts", { recursive: true });

const get = (url, opt = {}) => fetch(url, { signal: AbortSignal.timeout(60000), ...opt });
const save = async (url, path) => {
  const r = await get(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  writeFileSync(path, Buffer.from(await r.arrayBuffer()));
};

// Project previews: made once, then kept in this repo.
for (const n of missing) {
  try {
    const [src, phone] = VIDEOS[n], mp4 = `assets/${n}.mp4`;
    if (!existsSync(mp4)) await save(CDN + src, mp4);
    const cut = (t) => ["-ss", String(t), "-t", "11", "-i", mp4];
    const end = "fps=10,scale=560:315:flags=lanczos";
    const args = phone
      ? [...cut(1.6), ...cut(4.6), ...cut(8.6), "-filter_complex",
         `[0:v][1:v][2:v]hstack=3,pad=1280:720:(ow-iw)/2:0:0x07070b,${end}`]
      : [...cut(0.9), "-vf", end];
    execFileSync("ffmpeg", ["-v", "error", "-y", ...args, "-an", "-c:v", "libwebp_anim",
      "-q:v", "50", "-compression_level", "5", "-loop", "0", `assets/${n}.webp`]);
  } catch (e) { console.error(n, e.message); }
}

for (const f of readdirSync("assets"))
  if (/\.(webp|mp4)$/.test(f) && !(f.replace(/\.\w+$/, "") in VIDEOS) && !RECORDED.includes(f.replace(/\.\w+$/, ""))) rmSync(`assets/${f}`);

const font = async (w) => {
  const p = `assets/fonts/inter-tight-${w}.woff2`;
  if (!existsSync(p)) await save(`https://cdn.jsdelivr.net/npm/@fontsource/inter-tight@5/files/inter-tight-latin-${w}-normal.woff2`, p);
  return `@font-face{font-family:T;font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(p, "base64")})}`;
};
const css = (await font(500)) + (await font(800)) +
  "text{font-family:T,'Segoe UI',Helvetica,Arial,sans-serif;font-weight:500}.b{font-weight:800}";
const UA = { headers: { "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140 Safari/537.36" } };
const day = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const cache = "assets/live.json";
const state = existsSync(cache) ? JSON.parse(readFileSync(cache, "utf8")) : {};
let apps = [];
try {
  apps = (await (await get(`https://itunes.apple.com/lookup?id=${APPS.map((a) => a[1])}`)).json()).results;
  for (const r of apps) state[r.trackId] = { v: r.version, d: r.currentVersionReleaseDate };
} catch (e) { console.error("App Store", e.message); }

// Header, with the screenshots that are on the App Store today
try {
  const imgs = [];
  for (const [id, n] of SHOTS) {
    const src = apps.find((a) => a.trackId === id)?.screenshotUrls?.[n];
    if (src) imgs.push(Buffer.from(await (await get(src)).arrayBuffer()).toString("base64"));
  }
  if (imgs.length || !existsSync("assets/header.svg")) writeFileSync("assets/header.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 360" role="img" aria-label="Asad Iqbal, full stack developer for web and mobile apps">
<style>${css}</style><defs><clipPath id="c"><rect width="1200" height="360" rx="12"/></clipPath><clipPath id="s"><rect width="146" height="330" rx="14"/></clipPath></defs>
<g clip-path="url(#c)"><rect width="1200" height="360" fill="#17191e"/>
<text class="b" x="52" y="180" font-size="98" letter-spacing="-3" fill="#fff">Asad Iqbal</text>
<text x="56" y="232" font-size="29" fill="#c6c8ce">Full stack developer, web and mobile</text>
${imgs.map((b, i) => `<g transform="translate(${1148 - 162 * (imgs.length - i) + 16} ${i % 2 ? 76 : 40})"><g clip-path="url(#s)"><image width="146" height="330" preserveAspectRatio="xMidYMin slice" href="data:image/jpeg;base64,${b}"/></g></g>`).join("\n")}
</g></svg>`);
} catch (e) { console.error("header", e.message); }

// Live status
const rows = APPS.filter(([, id]) => state[id]).map(([n, id]) => [n, "App Store and Google Play", `${state[id].v}, released ${day(state[id].d)}`, true]);
for (const [n, kind, url, map] of SITES) {
  let up = false;
  for (let i = 0; i < 3 && !up; i++) up = await get(url, UA).then((r) => r.status < 500, () => false);
  if (map) try {
    const c = (await (await get(map, UA)).text()).match(/<loc>/g).length;
    if (c > 1) state[n] = c;
  } catch (e) { console.error(n, e.message); }
  rows.push([n, state[n] ? `${kind}, ${state[n]} pages` : kind, up ? "Online" : "No response", up]);
}
writeFileSync(cache, JSON.stringify(state));
const H = 88 + rows.length * 54;
writeFileSync("assets/live.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 ${H}" role="img" aria-label="${rows.map((r) => r.slice(0, 3).join(", ")).join("; ")}">
<style>${css}</style><rect width="1200" height="${H}" rx="12" fill="#17191e"/>
<text class="b" x="52" y="54" font-size="28" fill="#fff">Live right now</text>
<text x="1148" y="54" font-size="23" fill="#9a9da6" text-anchor="end">Checked ${day(Date.now())}</text>
${rows.map(([n, a, b, up], i) => { const y = 112 + i * 54; return `<path d="M52 ${y - 34}H1148" stroke="#2c2f37"/><circle cx="59" cy="${y - 8}" r="7" fill="${up ? "#3fb950" : "#6e7681"}"/><text class="b" x="84" y="${y}" font-size="25" fill="#fff">${n}</text><text x="440" y="${y}" font-size="25" fill="#c6c8ce">${a}</text><text x="1148" y="${y}" font-size="25" fill="#c6c8ce" text-anchor="end">${b}</text>`; }).join("\n")}
</svg>`);
