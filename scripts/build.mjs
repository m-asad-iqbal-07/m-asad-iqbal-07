// Builds everything the profile README shows. Runs daily from GitHub Actions.
// To replace a project video: delete its files in assets/, change the source below, push.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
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
  "bh-contracting": ["94dd722f0fcd81e324caf6ae4977a870-1797295240718/bh-general-contracting-website-promo"],
  "affordable-seo": ["7d722ea9031ba82c84b063f39104856c-1797295353489/affordable-seo-website-promo"],
};
const APPS = [["QuickWorX", 6756424360], ["BrothersFix", 6756797086]];
const SITES = [
  ["Allure Dispatch", "https://dispatch.alluredigital.net"],
  ["Manhattan Lead", "https://app.manhattanlead.com"],
];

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

const font = async (w) => {
  const p = `assets/fonts/inter-tight-${w}.woff2`;
  if (!existsSync(p)) await save(`https://cdn.jsdelivr.net/npm/@fontsource/inter-tight@5/files/inter-tight-latin-${w}-normal.woff2`, p);
  return `@font-face{font-family:T;font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(p, "base64")})}`;
};
const css = (await font(500)) + (await font(800)) +
  "text{font-family:T,'Segoe UI',Helvetica,Arial,sans-serif;font-weight:500}.b{font-weight:800}";
const glow = `<radialGradient id="g"><stop stop-color="#ff5a2c" stop-opacity=".5"/><stop offset="1" stop-color="#ff5a2c" stop-opacity="0"/></radialGradient>`;

// Header
const roles = ["Mobile apps on both stores", "Web platforms and dashboards", "APIs, data and releases"];
writeFileSync("assets/header.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 360" role="img" aria-label="Asad Iqbal, full stack developer for web and mobile apps">
<style>${css}
.r{opacity:0;animation:r 12s infinite}@keyframes r{0%{opacity:0;transform:translateY(14px)}4%,30%{opacity:1;transform:none}34%,to{opacity:0;transform:translateY(-14px)}}
.o{animation:o 14s ease-in-out infinite alternate}@keyframes o{to{transform:translate(-120px,50px)}}
@media(prefers-reduced-motion:reduce){.r,.o{animation:none}.r0{opacity:1}}</style>
<defs>${glow}<clipPath id="c"><rect width="1200" height="360" rx="20"/></clipPath></defs>
<g clip-path="url(#c)"><rect width="1200" height="360" fill="#08080d"/><ellipse class="o" cx="1080" cy="120" rx="460" ry="320" fill="url(#g)"/>
<text class="b" x="60" y="176" font-size="128" letter-spacing="-4" fill="#fff">Asad Iqbal</text>
<text x="64" y="232" font-size="32" fill="#c9c9d2">Full stack developer for web and mobile apps</text>
${roles.map((t, i) => `<text class="r r${i} b" x="64" y="298" font-size="32" fill="#ff7a50" style="animation-delay:${i * 4}s">${t}</text>`).join("\n")}
</g></svg>`);

// Live status, straight from the App Store and the running sites
const day = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const cache = "assets/live.json";
const state = existsSync(cache) ? JSON.parse(readFileSync(cache, "utf8")) : {};
try {
  const { results } = await (await get(`https://itunes.apple.com/lookup?id=${APPS.map((a) => a[1])}`)).json();
  for (const r of results) state[r.trackId] = { v: r.version, d: r.currentVersionReleaseDate };
} catch (e) { console.error("App Store", e.message); }
const rows = APPS.filter(([, id]) => state[id]).map(([n, id]) => [n, `Version ${state[id].v}`, `Released ${day(state[id].d)}`, true]);
for (const [n, url] of SITES) {
  let up = false;
  for (let i = 0; i < 3 && !up; i++) up = await get(url).then((r) => r.status < 500, () => false);
  rows.push([n, "Web platform", up ? "Online" : "No response", up]);
}
writeFileSync(cache, JSON.stringify(state));
const H = 100 + rows.length * 58;
writeFileSync("assets/live.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 ${H}" role="img" aria-label="${rows.map((r) => r.slice(0, 3).join(", ")).join("; ")}">
<style>${css}.p{animation:p 2.4s ease-in-out infinite}@keyframes p{50%{opacity:.35}}@media(prefers-reduced-motion:reduce){.p{animation:none}}</style>
<rect width="1200" height="${H}" rx="20" fill="#08080d"/>
<text class="b" x="60" y="58" font-size="30" fill="#fff">In production now</text>
<text x="1140" y="58" font-size="24" fill="#9a9aa6" text-anchor="end">Checked ${day(Date.now())}</text>
${rows.map(([n, a, b, up], i) => { const y = 122 + i * 58; return `<path d="M60 ${y - 37}H1140" stroke="#24242e"/><circle ${up ? 'class="p"' : ""} cx="69" cy="${y - 9}" r="8" fill="${up ? "#3ddc84" : "#6b6b76"}"/><text class="b" x="98" y="${y}" font-size="27" fill="#fff">${n}</text><text x="520" y="${y}" font-size="27" fill="#c9c9d2">${a}</text><text x="1140" y="${y}" font-size="27" fill="#c9c9d2" text-anchor="end">${b}</text>`; }).join("\n")}
</svg>`);
