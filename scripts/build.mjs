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
for (const f of readdirSync("assets/fonts")) if (!f.startsWith("geist")) rmSync(`assets/fonts/${f}`);
for (const f of readdirSync("assets"))
  if (/\.(webp|mp4)$/.test(f) && !(f.replace(/\.\w+$/, "") in VIDEOS) && !RECORDED.includes(f.replace(/\.\w+$/, ""))) rmSync(`assets/${f}`);

const font = async (family, w) => {
  const p = `assets/fonts/${family}-${w}.woff2`;
  if (!existsSync(p)) await save(`https://cdn.jsdelivr.net/npm/@fontsource/${family}@5/files/${family}-latin-${w}-normal.woff2`, p);
  return readFileSync(p, "base64");
};
const css = `@font-face{font-family:G;font-weight:500;src:url(data:font/woff2;base64,${await font("geist-sans", 500)})}@font-face{font-family:G;font-weight:700;src:url(data:font/woff2;base64,${await font("geist-sans", 700)})}text{font-family:G,Inter,Arial,sans-serif;font-weight:500}.b{font-weight:700}@media(prefers-reduced-motion:reduce){*{animation:none!important}.train{display:none}}`;
const UA = { headers: { "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140 Safari/537.36" } };
const day = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
let apps = [];
try {
  apps = (await (await get(`https://itunes.apple.com/lookup?id=${APPS.map((a) => a[1])}`)).json()).results;
  for (const r of apps) state[r.trackId] = { v: r.version, d: r.currentVersionReleaseDate };
} catch (e) { console.error("App Store", e.message); }

// The look: soft light panels, one black route map, one blue commit panel
const INK = "#0c0f14", GREY = "#535c6b", SOFT = "#eef1f6", BLUE = "#2f5bff";
const svg = (name, w, h, label, body, style = "", bg = SOFT, r = 32) => writeFileSync(`assets/${name}.svg`,
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}"><style>${style}${css}</style><rect width="${w}" height="${h}" rx="${r}" fill="${bg}"/>${body}</svg>`);
const t = (x, y, size, text, extra = "", fill = INK) => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${text}</text>`;
const big = (x, y, size, text, extra = "", fill = INK) => t(x, y, size, text, `class="b" ${extra}`, fill);
const end = 'text-anchor="end"', mid = 'text-anchor="middle"';

// Name, one letter at a time
const NAME = [["A", 0], ["s", 105], ["a", 190], ["d", 277], ["I", 409], ["q", 450], ["b", 545], ["a", 638], ["l", 724]];
svg("header", 880, 282, "Asad Iqbal, full stack developer, web and mobile. Three apps live on both stores.",
  `<clipPath id="c"><rect width="880" height="222"/></clipPath><g clip-path="url(#c)">${NAME.map(([c, x], i) => big(38 + x, 178, 160, c, `style="animation:up .9s cubic-bezier(.2,.8,.2,1) ${(i * 0.06).toFixed(2)}s both"`)).join("")}</g>
${t(46, 244, 25, `Full stack developer, web and mobile. <tspan fill="${GREY}">Three apps live on both stores.</tspan>`, 'letter-spacing="-.3"')}`,
  "@keyframes up{from{transform:translateY(200px)}}");

[["email", "Email", 26], ["linkedin", "LinkedIn", 39], ["upwork", "Upwork", 36], ["fiverr", "Fiverr", 27], ["portfolio", "Portfolio", 42]].forEach(([id, name, half], i) => {
  const c = i ? INK : "#fff";
  writeFileSync(`assets/link-${id}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 176 66" role="img" aria-label="${name}"><style>.a{animation:n 3s ease-in-out ${i * 0.18}s infinite}@keyframes n{0%,70%,100%{transform:none}85%{transform:translate(3px,-3px)}}${css}</style><rect x="4" y="6" width="168" height="54" rx="27" fill="${i ? SOFT : BLUE}"/>
${big(78, 39.5, 19, name, mid, c)}<path class="a" d="M${87 + half} 39l9-9m-7 0h7v7" stroke="${c}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`);
});

// Route map: three lines, a stop for each project
{
  const LINES = [
    ["M44 112H648", "#4c7dff", 14], ["M44 176H648Q672 176 688 192L708 212Q724 228 724 252V262Q724 286 708 302L688 322Q672 338 648 338H512", "#ff7a45", 22],
    ["M44 296H316Q340 296 356 312L402 370Q418 390 442 390H756", "#1fc98b", 18]];
  const w = "#fff", stop = (x, y) => `<circle cx="${x}" cy="${y}" r="10" fill="${INK}" stroke="#fff" stroke-width="4.5"/>`;
  const both = (x) => `<rect x="${x - 13}" y="99" width="26" height="90" rx="13" fill="${INK}" stroke="#fff" stroke-width="4.5"/>`;
  const l = (x, y, s, a = mid) => big(x, y, 19, s, a, w);
  svg("map", 800, 456, "Route map of projects. Mobile apps: BrothersFix, QuickWorX, Allure Dispatch, RIDE. Web platforms: BrothersFix, Allure Dispatch, RIDE, Manhattan Lead, GymOS. Websites: 98 Dumpster Rental, BH General Contracting, Azlaan, Affordable SEO.",
    `<g fill="none" stroke-width="16" stroke-linecap="round">${LINES.map(([d, c]) => `<path class="d" pathLength="1" d="${d}" stroke="${c}"/>`).join("")}</g>
${LINES.map(([d, , s], i) => `<rect class="train" x="-26" y="-6" width="52" height="12" rx="6" fill="#fff"><animateMotion path="${d}" dur="${s}s" begin="-${i * 4 + 1}s" repeatCount="indefinite" rotate="auto" calcMode="spline" keyPoints=".05;.95;.05" keyTimes="0;.5;1" keySplines=".45 0 .55 1;.45 0 .55 1"/></rect>`).join("")}
${[98, 424, 610].map(both).join("")}${[[262, 112], [724, 257], [536, 338], [98, 296], [270, 296], [530, 390], [690, 390]].map((p) => stop(...p)).join("")}
${l(98, 68, "BrothersFix")}${l(262, 68, "QuickWorX")}${l(424, 68, "Allure Dispatch")}${l(610, 68, "RIDE")}${l(700, 252, "Manhattan", end)}${l(700, 275, "Lead", end)}${l(536, 312, "GymOS")}
${l(86, 336, "98 Dumpster", "")}${l(86, 359, "Rental", "")}${l(236, 336, "BH General", "")}${l(236, 359, "Contracting", "")}${l(530, 430, "Azlaan")}${l(690, 430, "Affordable SEO")}
${big(86, 226, 17, "Mobile apps", "", "#8fb0ff")}${big(200, 226, 17, "Web platforms", "", "#ff9f78")}${big(334, 226, 17, "Websites", "", "#5fe0b0")}`,
    ".d{stroke-dasharray:1 1.1;animation:d 1.8s ease-out both}@keyframes d{from{stroke-dashoffset:1.05}}", INK);
}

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
const LH = 104 + Math.ceil(rows.length / 2) * 60;
svg("live", 880, LH, rows.map((r) => r.slice(0, 4).filter(Boolean).join(", ")).join("; "),
  `${big(40, 58, 31, "Running right now", 'letter-spacing="-.8"')}${t(840, 57, 18, `Checked ${day(Date.now())}`, end, GREY)}
${rows.map(([n, , v, s, up], i) => { const half = Math.ceil(rows.length / 2), x = i < half ? 40 : 460, y = 112 + (i % half) * 60, c = up ? "#0c9a68" : "#9aa3b2";
    return `${i % half ? `<path d="M${x} ${y - 38}h380" stroke="#d5dae3"/>` : ""}<circle cx="${x + 6}" cy="${y - 6}" r="5.5" fill="${c}"/>${up ? `<circle class="p" cx="${x + 6}" cy="${y - 6}" r="5.5" fill="${c}" style="animation-delay:${i * 0.3}s"/>` : ""}${big(x + 26, y, 20, n)}${t(x + 380, y, 17, v.startsWith("v") ? `${v}, ${s.replace(/^Shipped | \d{4}$/g, "")}` : v || s, end, up ? GREY : "#b3261e")}`; }).join("\n")}`,
  ".p{transform-box:fill-box;transform-origin:center;opacity:0;animation:p 2.4s ease-out infinite}@keyframes p{from{transform:scale(1);opacity:.7}to{transform:scale(3);opacity:0}}");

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
  const month = D.slice(-30).reduce((a, d) => a + d[1], 0), today = D.slice(-7).reduce((a, d) => a + d[1], 0);
  const V = D.slice(-364), weeks = Array.from({ length: 52 }, (_, i) => V.slice(i * 7, i * 7 + 7).reduce((a, d) => a + d[1], 0)), top = Math.max(...weeks);
  const W = 800 / 52, base = 330, tx = 58 + String(total).length * 63 + (total > 999 ? 26 : 0);
  const S = [[today, "last 7 days"], [month, "last 30 days"], [active, "active days"], [`${longest} days`, "best streak, weekends off"], [best[1], `best day, ${day(best[0]).replace(/ \d{4}$/, "")}`]];
  const months = V.map(([d], i) => (d.endsWith("-01") && i < 350 && i > 6 ? t((40 + (i / 7) * W).toFixed(0), base + 28, 16, new Date(d).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }), "", "#fff") : "")).join("");
  svg("commits", 880, 456, `${total} contributions in the last year. ${S.map((s) => s.join(" ")).join(", ")}.`,
    `${big(36, 118, 108, total.toLocaleString("en-US"), 'letter-spacing="-5"', "#fff")}${big(tx, 90, 24, "contributions in the last year", "", "#fff")}${t(tx, 117, 18, "Work and personal accounts together, one bar per week", "", "#fff")}
${weeks.map((n, i) => { const h = Math.max(4, Math.round((n / top) * 166)); return `<rect class="g" x="${(40 + i * W).toFixed(1)}" y="${base - h}" width="${(W - 4).toFixed(1)}" height="${h}" rx="${Math.min(5, h / 2)}" fill="${n === top ? "#fff" : n ? "#8ea8ff" : "#5f80f5"}" style="animation-delay:${(i * 0.02).toFixed(2)}s,${(2 + i * 0.03).toFixed(2)}s"/>`; }).join("")}${months}
${S.map(([n, l], i) => { const x = [40, 176, 322, 460, 708][i]; return `${big(x, 408, 27, n, "", "#fff")}${t(x, 431, 16, l, "", "#fff")}`; }).join("")}`,
    ".g{transform-box:fill-box;transform-origin:bottom;animation:g .8s cubic-bezier(.2,.8,.2,1) both,w 6s ease-in-out infinite}@keyframes g{from{transform:scaleY(0)}}@keyframes w{0%,16%,100%{opacity:1}8%{opacity:.55}}", BLUE);
}

// Experience and education
const CV = [
  ["Associate Software Developer", "Allure Digital, full time", "Aug 2025 to now"],
  ["Web Developer", "Gellf Academy, part time", "Jul 2022 to Jan 2024"],
  ["BS Software Engineering", "University of Mianwali", "2021 to 2025"],
  ["FSc Pre-Engineering, grade A+", "Jinnah School and College", "2019 to 2021"],
];
svg("cv", 880, 282, CV.map((r) => r.join(", ")).join("; "),
  CV.map(([a, c, d], i) => { const x = 40 + (i % 2) * 420, y = 44 + (i > 1) * 120; return `<path d="M${x} ${y - 6}h380" stroke="${INK}" stroke-width="3"/>${big(x, y + 24, 21, a)}${t(x, y + 50, 18, c, "", GREY)}${t(x, y + 75, 18, d, "", GREY)}`; }).join(""));

writeFileSync(cache, JSON.stringify(state));
