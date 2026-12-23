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

for (const f of readdirSync("assets")) if (/^(title-|do\.)/.test(f)) rmSync(`assets/${f}`);
for (const f of readdirSync("assets"))
  if (/\.(webp|mp4)$/.test(f) && !(f.replace(/\.\w+$/, "") in VIDEOS) && !RECORDED.includes(f.replace(/\.\w+$/, ""))) rmSync(`assets/${f}`);

const font = async (family, w) => {
  const p = `assets/fonts/${family}-${w}.woff2`;
  if (!existsSync(p)) await save(`https://cdn.jsdelivr.net/npm/@fontsource/${family}@5/files/${family}-latin-${w}-normal.woff2`, p);
  return readFileSync(p, "base64");
};
const css = `@font-face{font-family:B;src:url(data:font/woff2;base64,${await font("barlow", 500)})}@font-face{font-family:C;font-weight:700;src:url(data:font/woff2;base64,${await font("barlow-condensed", 700)})}text{font-family:B,Arial,sans-serif}.c{font-family:C,'Arial Narrow',Arial,sans-serif;font-weight:700}`;
const UA = { headers: { "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140 Safari/537.36" } };
const day = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
let apps = [];
try {
  apps = (await (await get(`https://itunes.apple.com/lookup?id=${APPS.map((a) => a[1])}`)).json()).results;
  for (const r of apps) state[r.trackId] = { v: r.version, d: r.currentVersionReleaseDate };
} catch (e) { console.error("App Store", e.message); }

// The look: a shipping label. White stock, black ink, one red stamp.
const INK = "#111", GREY = "#5c5c5c", RED = "#d9202a";
const svg = (name, w, h, label, body) => writeFileSync(`assets/${name}.svg`,
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}"><style>${css}</style><rect x="2" y="2" width="${w - 4}" height="${h - 4}" fill="#fff" stroke="${INK}" stroke-width="4"/>${body}</svg>`);
const t = (x, y, size, text, extra = "", fill = INK) => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${text}</text>`;
const big = (x, y, size, text, extra = "", fill = INK) => t(x, y, size, text, `class="c" ${extra}`, fill);
const rule = (d, w = 4) => `<path d="${d}" stroke="${INK}" stroke-width="${w}" fill="none"/>`;
const end = 'text-anchor="end"';

// QR code for m-asad-iqbal.vercel.app
const QR = "M0 0h7v1h-7zM8 0h1v1h-1zM10 0h1v1h-1zM16 0h3v1h-3zM20 0h1v1h-1zM22 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h1v1h-1zM11 1h1v1h-1zM13 1h1v1h-1zM16 1h1v1h-1zM18 1h1v1h-1zM22 1h1v1h-1zM28 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM13 2h2v1h-2zM16 2h1v1h-1zM20 2h1v1h-1zM22 2h1v1h-1zM24 2h3v1h-3zM28 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM10 3h1v1h-1zM13 3h1v1h-1zM15 3h3v1h-3zM19 3h2v1h-2zM22 3h1v1h-1zM24 3h3v1h-3zM28 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM9 4h1v1h-1zM13 4h5v1h-5zM19 4h2v1h-2zM22 4h1v1h-1zM24 4h3v1h-3zM28 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM9 5h1v1h-1zM11 5h1v1h-1zM16 5h2v1h-2zM20 5h1v1h-1zM22 5h1v1h-1zM28 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h7v1h-7zM11 7h1v1h-1zM14 7h3v1h-3zM18 7h1v1h-1zM20 7h1v1h-1zM1 8h1v1h-1zM6 8h6v1h-6zM13 8h1v1h-1zM17 8h1v1h-1zM19 8h1v1h-1zM21 8h1v1h-1zM27 8h2v1h-2zM0 9h3v1h-3zM4 9h2v1h-2zM7 9h1v1h-1zM11 9h3v1h-3zM15 9h2v1h-2zM18 9h2v1h-2zM23 9h2v1h-2zM26 9h2v1h-2zM0 10h1v1h-1zM3 10h1v1h-1zM6 10h2v1h-2zM9 10h6v1h-6zM17 10h2v1h-2zM20 10h3v1h-3zM26 10h1v1h-1zM2 11h2v1h-2zM5 11h1v1h-1zM7 11h2v1h-2zM15 11h2v1h-2zM20 11h1v1h-1zM22 11h4v1h-4zM0 12h4v1h-4zM5 12h2v1h-2zM8 12h1v1h-1zM10 12h3v1h-3zM14 12h3v1h-3zM19 12h4v1h-4zM25 12h1v1h-1zM27 12h1v1h-1zM5 13h1v1h-1zM9 13h2v1h-2zM13 13h4v1h-4zM18 13h2v1h-2zM22 13h1v1h-1zM24 13h2v1h-2zM28 13h1v1h-1zM0 14h4v1h-4zM5 14h4v1h-4zM11 14h2v1h-2zM14 14h1v1h-1zM18 14h1v1h-1zM20 14h1v1h-1zM23 14h1v1h-1zM0 15h1v1h-1zM2 15h1v1h-1zM11 15h1v1h-1zM13 15h1v1h-1zM16 15h1v1h-1zM21 15h2v1h-2zM24 15h5v1h-5zM0 16h3v1h-3zM6 16h1v1h-1zM11 16h1v1h-1zM15 16h1v1h-1zM17 16h1v1h-1zM19 16h1v1h-1zM23 16h1v1h-1zM25 16h3v1h-3zM0 17h3v1h-3zM7 17h1v1h-1zM9 17h6v1h-6zM19 17h6v1h-6zM28 17h1v1h-1zM0 18h3v1h-3zM4 18h1v1h-1zM6 18h1v1h-1zM9 18h2v1h-2zM13 18h7v1h-7zM23 18h1v1h-1zM26 18h1v1h-1zM28 18h1v1h-1zM0 19h1v1h-1zM3 19h3v1h-3zM7 19h2v1h-2zM10 19h2v1h-2zM13 19h2v1h-2zM19 19h1v1h-1zM21 19h3v1h-3zM25 19h1v1h-1zM27 19h2v1h-2zM0 20h1v1h-1zM5 20h3v1h-3zM12 20h2v1h-2zM15 20h1v1h-1zM17 20h1v1h-1zM20 20h5v1h-5zM26 20h1v1h-1zM28 20h1v1h-1zM8 21h2v1h-2zM12 21h1v1h-1zM14 21h2v1h-2zM18 21h1v1h-1zM20 21h1v1h-1zM24 21h4v1h-4zM0 22h7v1h-7zM8 22h1v1h-1zM11 22h1v1h-1zM15 22h2v1h-2zM18 22h3v1h-3zM22 22h1v1h-1zM24 22h1v1h-1zM0 23h1v1h-1zM6 23h1v1h-1zM9 23h6v1h-6zM16 23h1v1h-1zM18 23h3v1h-3zM24 23h2v1h-2zM27 23h1v1h-1zM0 24h1v1h-1zM2 24h3v1h-3zM6 24h1v1h-1zM11 24h1v1h-1zM13 24h1v1h-1zM16 24h1v1h-1zM19 24h6v1h-6zM27 24h1v1h-1zM0 25h1v1h-1zM2 25h3v1h-3zM6 25h1v1h-1zM10 25h1v1h-1zM13 25h1v1h-1zM19 25h2v1h-2zM23 25h1v1h-1zM25 25h3v1h-3zM0 26h1v1h-1zM2 26h3v1h-3zM6 26h1v1h-1zM13 26h3v1h-3zM19 26h6v1h-6zM27 26h1v1h-1zM0 27h1v1h-1zM6 27h1v1h-1zM8 27h4v1h-4zM16 27h1v1h-1zM18 27h1v1h-1zM22 27h1v1h-1zM24 27h1v1h-1zM26 27h1v1h-1zM28 27h1v1h-1zM0 28h7v1h-7zM9 28h1v1h-1zM11 28h5v1h-5zM17 28h3v1h-3zM21 28h2v1h-2zM24 28h1v1h-1zM26 28h1v1h-1z", QN = 29;
svg("header", 1200, 430, "Asad Iqbal, full stack developer, web and mobile. Ships to the App Store, Google Play and the web.",
  `${big(36, 196, 208, "ASAD IQBAL", 'textLength="800" lengthAdjust="spacingAndGlyphs"')}
${t(40, 256, 37, "Full stack developer, web and mobile")}
${rule("M2 296H874M874 2V428M326 296V428M632 296V428")}
${t(40, 334, 21, "Ships to", "", GREY)}${big(40, 370, 32, "App Store, Google Play")}${big(40, 404, 32, "and the web")}
${t(348, 334, 21, "Contents", "", GREY)}${big(348, 370, 32, "React Native, Next.js,")}${big(348, 404, 32, "Node.js, PostgreSQL")}
${t(654, 334, 21, "Handled at", "", GREY)}${big(654, 370, 32, "Allure Digital")}${big(654, 404, 32, "since Aug 2025")}
<g transform="translate(912 40) scale(${250 / QN})"><path d="${QR}" fill="${INK}"/></g>
${t(1037, 330, 24, "Scan for my portfolio", 'text-anchor="middle"')}
<g transform="translate(1037 384) rotate(-4)"><rect x="-136" y="-29" width="272" height="56" fill="#fff" stroke="${RED}" stroke-width="5"/>${big(0, 14, 40, "3 APPS IN STORES", 'text-anchor="middle"', RED)}</g>`);

for (const [id, name, sub] of [
  ["email", "Email", "masadiqbal385@gmail.com"], ["linkedin", "LinkedIn", "asadiqbal-dev"], ["upwork", "Upwork", "Hire me hourly"],
  ["fiverr", "Fiverr", "m_asad_iqbal"], ["portfolio", "Portfolio", "m-asad-iqbal.vercel.app"],
]) svg(`link-${id}`, 240, 84, `${name}: ${sub}`, `${big(16, 40, 33, name)}${t(16, 66, 17.5, sub, "", GREY)}<path d="M208 34l14-14m-12 0h12v12" stroke="${INK}" stroke-width="3.5" fill="none"/>`);

// Live status
const rows = APPS.filter(([, id]) => state[id]).map(([n, id]) => [n, "App Store, Google Play", `v${state[id].v}`, `Shipped ${day(state[id].d)}`, true]);
for (const [n, kind, url, map] of SITES) {
  let up = false;
  for (let i = 0; i < 3 && !up; i++) up = await get(url, UA).then((r) => r.status < 500, () => false);
  if (map) try {
    const c = (await (await get(map, UA)).text()).match(/<loc>/g).length;
    if (c > 1) state[n] = c;
  } catch (e) { console.error(n, e.message); }
  rows.push([n, kind, state[n] ? `${state[n]} pages` : "", up ? "Online" : "No response", up]);
}
const LH = 76 + rows.length * 54;
svg("live", 1200, LH, rows.map((r) => r.slice(0, 4).filter(Boolean).join(", ")).join("; "),
  `<rect width="1200" height="64" fill="${INK}"/>${big(36, 45, 36, "In use today", "", "#fff")}${t(1164, 42, 22, `Checked ${day(Date.now())}`, end, "#fff")}
${rows.map(([n, a, v, s, up], i) => { const y = 104 + i * 54; return `${i ? rule(`M36 ${y - 37}H1164`, 1.5) : ""}${big(36, y, 34, n)}${t(420, y - 1, 25, a)}${big(760, y, 30, v)}${t(1164, y - 1, 25, s, end, up ? INK : RED)}`; }).join("\n")}`);

// Commit record: both of my accounts, every day of the last year
const USERS = ["masadiqbal-alluredigital", "m-asad-iqbal-07"];
const calendar = async (user) => {
  if (process.env.GITHUB_TOKEN) try {
    const r = await (await get("https://api.github.com/graphql", { method: "POST", headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}` },
      body: JSON.stringify({ query: `{user(login:"${user}"){contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}` }) })).json();
    return r.data.user.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays.map((d) => [d.date, d.contributionCount]));
  } catch (e) { console.error("graphql", user, e.message); }
  const html = await (await get(`https://github.com/users/${user}/contributions`, UA)).text();
  const tips = Object.fromEntries([...html.matchAll(/<tool-tip[^>]*\bfor="([^"]+)"[^>]*>\s*(\d+|No)/g)].map((m) => [m[1], +m[2] || 0]));
  const days = [...html.matchAll(/<td[^>]*data-date[^>]*>/g)].map(([td]) => [td.match(/data-date="([^"]+)"/)[1], tips[td.match(/\bid="([^"]+)"/)?.[1]] ?? 0]);
  if (days.length < 300) throw new Error(`only ${days.length} days`);
  return days;
};
try {
  const sum = {};
  for (const u of USERS) for (const [d, c] of await calendar(u)) sum[d] = (sum[d] ?? 0) + c;
  state.days = Object.entries(sum).sort().slice(-365);
} catch (e) { console.error("commits", e.message); }
if (state.days) {
  const D = state.days, total = D.reduce((a, d) => a + d[1], 0), active = D.filter((d) => d[1]).length;
  const best = D.reduce((a, d) => (d[1] > a[1] ? d : a)), last = D.at(-1)[0];
  // Weekends off do not break a streak, and neither does today before the first commit
  let run = 0, longest = 0;
  for (const [d, c] of D) {
    const wd = new Date(d).getUTCDay();
    if (c) longest = Math.max(longest, ++run); else if (wd % 6 && d !== last) run = 0;
  }
  const month = D.slice(-30).reduce((a, d) => a + d[1], 0);
  const X = 36, W = 1128 / D.length, top = 176, tall = 168;
  let bars = "", months = "";
  D.forEach(([d, c], i) => {
    const x = X + i * W;
    if (c) bars += `<rect x="${x.toFixed(2)}" y="${top}" width="${Math.min(W, 0.9 + c * 0.45).toFixed(2)}" height="${tall}" fill="${d === best[0] ? RED : INK}"/>`;
    if (d.endsWith("-01") && i < D.length - 12) months += t(x.toFixed(1), top + tall + 28, 20, new Date(d).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }), "", GREY);
  });
  const S = [[month, "in the last 30 days"], [active, "active days"], [`${longest} days`, "longest streak, weekends off"], [best[1], `busiest day, ${day(best[0]).replace(/ \d+$/, "")}`]];
  const L = D.slice(-14), y0 = 508, TX = 60 + String(total).length * 55 + (total > 999 ? 26 : 0);
  svg("commits", 1200, 612, `${total} contributions in the last year. ${S.map((s) => s.join(" ")).join(", ")}.`,
    `${big(34, 128, 128, total.toLocaleString("en-US"))}${t(TX, 88, 30, "contributions in the last year")}${t(TX, 124, 23, "Work and personal accounts together. Each bar is a day, thicker means more.", "", GREY)}
${bars}${months}
${rule("M2 394H1198M2 498H1198")}
${S.map(([n, l], i) => `${i ? rule(`M${i * 300} 394V498`) : ""}${big(24 + i * 300, 446, 46, n)}${t(24 + i * 300, 478, 20, l, "", GREY)}`).join("")}
${L.map(([d, c], i) => { const x = i * (1200 / 14), m = x + 600 / 14, dt = new Date(d); return `${c ? `<rect x="${x + (i ? 0 : 2)}" y="500" width="${1200 / 14 - (i > 12 ? 2 : 0)}" height="108" fill="${INK}"/>` : ""}${i ? `<path d="M${x} 500V608" stroke="${c && L[i - 1][1] ? "#fff" : INK}" stroke-width="2"/>` : ""}${t(m, y0 + 26, 18, dt.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }) + " " + dt.getUTCDate(), 'text-anchor="middle"', c ? "#fff" : GREY)}${big(m, y0 + 78, 46, c, 'text-anchor="middle"', c ? "#fff" : "#b5b5b5")}`; }).join("")}`);
}

// Experience and education
const CV = [
  ["Aug 2025 to now", "Associate Software Developer", "Allure Digital, full time"],
  ["Jul 2022 to Jan 2024", "Web Developer", "Gellf Academy, part time"],
  ["2021 to 2025", "BS Software Engineering", "University of Mianwali"],
  ["2019 to 2021", "FSc Pre-Engineering, A+", "Jinnah School and College"],
];
svg("cv", 1200, 20 + CV.length * 66, CV.map((r) => r.join(", ")).join("; "),
  CV.map(([when, what, where], i) => { const y = 54 + i * 66; return `${i ? rule(`M36 ${y - 44}H1164`, 1.5) : ""}${t(36, y - 1, 25, when, "", GREY)}${big(330, y, 36, what)}${t(1164, y - 1, 25, where, end)}`; }).join(""));

writeFileSync(cache, JSON.stringify(state));
