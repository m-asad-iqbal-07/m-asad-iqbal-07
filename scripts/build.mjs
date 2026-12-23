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
const APPS = [["BrothersFix", 6756797086], ["QuickWorX", 6756424360], ["Allure Dispatch", 6815831551]];
const SITES = [
  ["Manhattan Lead", "Web platform", "https://app.manhattanlead.com"],
  ["98 Dumpster Rental", "Website", "https://98dumpsterrental.com", "https://98dumpsterrental.com/page-sitemap.xml"],
  ["BH General Contracting", "Website and CMS", "https://bhgeneralcontractor.com"],
];
// Store screenshots in the header: [app, screenshot number]
const SHOTS = [[6756797086, 3], [6756424360, 0], [6815831551, 0]];

const cache = "assets/live.json";
const state = existsSync(cache) ? JSON.parse(readFileSync(cache, "utf8")) : {};
const MEDIA = 2; // raise this to rebuild every preview
const missing = [...Object.keys(VIDEOS), ...RECORDED].filter((n) =>
  state.media !== MEDIA || !existsSync(`assets/${n}.webp`) || !existsSync(`assets/${n}.mp4`));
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
    const [src, phone] = VIDEOS[n] ?? [], mp4 = `assets/${n}.mp4`;
    if (!existsSync(mp4)) { if (!src) continue; await save(CDN + src, mp4); }
    const cut = (t) => ["-ss", String(t), "-t", src ? "9" : "20", "-i", mp4];
    const end = "fps=12,scale=840:-2:flags=lanczos";
    const args = phone
      ? [...cut(1.6), ...cut(4.6), ...cut(8.6), "-filter_complex",
         `[0:v][1:v][2:v]hstack=3,pad=1280:720:(ow-iw)/2:0:0x07070b,${end}`]
      : [...cut(src ? 0.9 : 0), "-vf", src ? end : `setpts=PTS/1.6,${end}`];
    execFileSync("ffmpeg", ["-v", "error", "-y", ...args, "-an", "-c:v", "libwebp_anim",
      "-q:v", src ? "76" : "66", "-compression_level", "5", "-loop", "0", `assets/${n}.webp`]);
  } catch (e) { console.error(n, e.message); }
}
state.media = MEDIA;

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
let apps = [];
try {
  apps = (await (await get(`https://itunes.apple.com/lookup?id=${APPS.map((a) => a[1])}`)).json()).results;
  for (const r of apps) state[r.trackId] = { v: r.version, d: r.currentVersionReleaseDate };
} catch (e) { console.error("App Store", e.message); }

const BG = "#17191e", RED = "#ff3b3f", LINE = "#2c2f37", SOFT = "#c6c8ce", DIM = "#9a9da6";
const svg = (name, w, h, label, body) => writeFileSync(`assets/${name}.svg`,
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}"><style>${css}</style>${body}</svg>`);
const t = (x, y, size, fill, text, extra = "") => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${text}</text>`;

// Header, with the screenshots that are on the App Store today
try {
  const imgs = [];
  for (const [id, n] of SHOTS) {
    const src = apps.find((a) => a.trackId === id)?.screenshotUrls?.[n];
    if (src) imgs.push(Buffer.from(await (await get(src.replace(/\/\d+x\d+bb/, "/460x998bb"))).arrayBuffer()).toString("base64"));
  }
  if (imgs.length || !existsSync("assets/header.svg")) svg("header", 1200, 380, "Asad Iqbal, full stack developer, web and mobile",
    `<defs><clipPath id="c"><rect width="1200" height="380" rx="14"/></clipPath><clipPath id="s"><rect width="158" height="342" rx="16"/></clipPath></defs>
<g clip-path="url(#c)"><rect width="1200" height="380" fill="${BG}"/><rect x="52" y="78" width="56" height="7" fill="${RED}"/>
${t(48, 186, 100, "#fff", "Asad Iqbal", 'class="b" letter-spacing="-3"')}
${t(52, 240, 30, "#fff", "Full stack developer, web and mobile")}
${t(52, 288, 24, SOFT, "Three apps live on the App Store and Google Play")}
${imgs.map((b, i) => `<g transform="translate(${1148 - 174 * (imgs.length - i) + 16} ${i % 2 ? 84 : 48})" clip-path="url(#s)"><image width="158" height="342" preserveAspectRatio="xMidYMin slice" href="data:image/jpeg;base64,${b}"/></g>`).join("\n")}</g>`);
} catch (e) { console.error("header", e.message); }

// Contact buttons
for (const [id, mark, name, sub, color] of [
  ["email", "@", "Email", "masadiqbal385@gmail.com", RED],
  ["linkedin", "in", "LinkedIn", "asadiqbal-dev", "#0a66c2"],
  ["upwork", "Up", "Upwork", "Hire me by the hour", "#148a00"],
  ["fiverr", "fi", "Fiverr", "m_asad_iqbal", "#11845b"],
  ["portfolio", "AI", "Portfolio", "m-asad-iqbal.vercel.app", "#4a4e59"],
]) svg(`link-${id}`, 380, 84, `${name}: ${sub}`, `<rect width="380" height="84" rx="14" fill="${BG}"/><rect x="16" y="16" width="52" height="52" rx="10" fill="${color}"/>
${t(42, 50, 24, "#fff", mark, 'class="b" text-anchor="middle"')}${t(86, 39, 24, "#fff", name, 'class="b"')}${t(86, 64, 18, SOFT, sub)}`);

// Section titles
for (const [id, title, side] of [
  ["do", "What I do", "From first screen to store release"],
  ["apps", "Apps and platforms", "Previews play on their own, click one for the full video"],
  ["sites", "Websites", ""],
  ["more", "More work", ""],
  ["cv", "Experience and education", ""],
]) svg(`title-${id}`, 1200, 92, title, `<rect width="1200" height="92" rx="14" fill="${BG}"/><rect y="24" width="7" height="44" fill="${RED}"/>
${t(40, 59, 36, "#fff", title, 'class="b" letter-spacing="-.5"')}${t(1160, 57, 22, DIM, side, 'text-anchor="end"')}`);

// What I do
const DO = [
  ["Mobile apps", "React Native, Expo, TypeScript, Redux, Firebase"],
  ["Store releases", "EAS Build, App Store Connect, Play Console, reviews and updates"],
  ["Web platforms", "React and Next.js dashboards, ERPs, client portals and custom CMS"],
  ["Backend and data", "Node.js, Express, NestJS, PostgreSQL, MongoDB, Redis, AWS"],
  ["Business websites", "WordPress, Elementor and Bricks, with on-page SEO built in"],
];
svg("do", 1200, 36 + DO.length * 66, DO.map((r) => r.join(": ")).join("; "), `<rect width="1200" height="${36 + DO.length * 66}" rx="14" fill="${BG}"/>
${DO.map(([a, c], i) => { const y = 60 + i * 66; return `${i ? `<path d="M40 ${y - 42}H1160" stroke="${LINE}"/>` : ""}${t(40, y, 27, "#fff", a, 'class="b"')}${t(350, y, 25, SOFT, c)}`; }).join("\n")}`);

// Experience and education
const CV = [
  ["Aug 2025 to now", "Associate Software Developer", "Allure Digital, full time", "Mobile apps, store releases, AWS and API integrations, WordPress"],
  ["Jul 2022 to Jan 2024", "Web Developer", "Gellf Academy, part time", "Responsive sites in React and JavaScript, page speed, on-page SEO"],
  ["2021 to 2025", "BS Software Engineering", "University of Mianwali", ""],
  ["2019 to 2021", "FSc Pre-Engineering", "Jinnah School and College, grade A+", ""],
];
let y = 62, cv = "", end = 0;
CV.forEach(([when, what, where, note], i) => {
  cv += `<circle cx="332" cy="${y - 9}" r="8" fill="${i ? BG : RED}" stroke="${i ? DIM : RED}" stroke-width="3"/>${t(296, y, 23, i ? DIM : "#fff", when, 'text-anchor="end"')}${t(368, y, 29, "#fff", what, 'class="b"')}${t(368, y + 33, 24, SOFT, where)}${note ? t(368, y + 65, 22, DIM, note) : ""}`;
  end = y - 9; y += note ? 124 : 92;
});
svg("cv", 1200, y - 32, CV.map((r) => r.filter(Boolean).join(", ")).join("; "), `<rect width="1200" height="${y - 32}" rx="14" fill="${BG}"/><path d="M332 53V${end}" stroke="${LINE}" stroke-width="3"/>${cv}`);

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
<style>${css}</style><rect width="1200" height="${H}" rx="14" fill="#17191e"/>
<text class="b" x="52" y="54" font-size="28" fill="#fff">Live right now</text>
<text x="1148" y="54" font-size="23" fill="#9a9da6" text-anchor="end">Checked ${day(Date.now())}</text>
${rows.map(([n, a, b, up], i) => { const y = 112 + i * 54; return `<path d="M52 ${y - 34}H1148" stroke="#2c2f37"/><circle cx="59" cy="${y - 8}" r="7" fill="${up ? "#3fb950" : "#6e7681"}"/><text class="b" x="84" y="${y}" font-size="25" fill="#fff">${n}</text><text x="440" y="${y}" font-size="25" fill="#c6c8ce">${a}</text><text x="1148" y="${y}" font-size="25" fill="#c6c8ce" text-anchor="end">${b}</text>`; }).join("\n")}
</svg>`);
