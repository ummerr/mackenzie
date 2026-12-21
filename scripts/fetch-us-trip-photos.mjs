#!/usr/bin/env node
/**
 * Fetch one open-licensed Wikimedia Commons hero photograph per trip in
 * data/us-trips.json, save at 1100px wide to public/trips/photos/<slug>.jpg,
 * and write data/us-trips-photos.json with full author, license, and Commons
 * page attribution (CC0, Public Domain, CC BY, CC BY-SA only).
 *
 * Run: pnpm data:photos:us
 *      pnpm data:photos:us --only=slug1,slug2
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA = resolve(__dirname, "../data");
const PUB_PHOTOS = resolve(__dirname, "../public/trips/photos");
const OUT = resolve(DATA, "us-trips-photos.json");
const COMMONS_API = "https://commons.wikimedia.org/w/api.php";
const UA = "mackenzie/0.1 (https://github.com/ummerr; personal golf trip atlas; ummerr@gmail.com)";
const ONLY = new Set(
  (process.argv.find((a) => a.startsWith("--only="))?.slice(7) ?? "").split(",").filter(Boolean),
);
const today = new Date().toISOString().slice(0, 10);

const LICENSES = {
  "CC0": "https://creativecommons.org/publicdomain/zero/1.0/",
  "Public domain": null,
  "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
  "CC BY 2.5": "https://creativecommons.org/licenses/by/2.5/",
  "CC BY 3.0": "https://creativecommons.org/licenses/by/3.0/",
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
  "CC BY-SA 2.0": "https://creativecommons.org/licenses/by-sa/2.0/",
  "CC BY-SA 2.5": "https://creativecommons.org/licenses/by-sa/2.5/",
  "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
};

const STATE_NAMES = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California",
  CO: "Colorado", CT: "Connecticut", DE: "Delaware", FL: "Florida", GA: "Georgia",
  HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa",
  KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland",
  MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri",
  MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
  NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio",
  OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina",
  SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont",
  VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
  BC: "British Columbia", AB: "Alberta", SK: "Saskatchewan", MB: "Manitoba", ON: "Ontario",
  QC: "Quebec", NB: "New Brunswick", NS: "Nova Scotia", PE: "Prince Edward Island", NL: "Newfoundland and Labrador",
};

/** Curated scenic place & golf queries for trips where generic search misses or
 *  returns off-target archival images. */
const CURATED_QUERIES = {
  "bc-whistler-sea-to-sky": ["Whistler Blackcomb mountains British Columbia", "Green Lake Whistler British Columbia"],
  "bc-okanagan-kelowna": ["Okanagan Lake Kelowna British Columbia", "Predator Ridge British Columbia"],
  "bc-kootenay-rockies": ["Kootenay National Park British Columbia", "Columbia Valley British Columbia Rockies"],
  "ab-banff-kananaskis-rockies": ["Banff Springs Golf Course Alberta", "Mount Rundle Banff Alberta"],
  "ab-jasper-edmonton": ["Jasper Park Lodge Lac Beauvert Alberta", "Maligne Lake Jasper Alberta"],
  "sk-saskatoon-prairie-boreal": ["Prince Albert National Park Waskesiu Lake Saskatchewan", "South Saskatchewan River Saskatoon"],
  "mb-riding-mountain-winnipeg": ["Clear Lake Riding Mountain National Park Manitoba", "Riding Mountain National Park Manitoba"],
  "on-muskoka-canadian-shield": ["Lake Muskoka Ontario", "Muskoka Lakes autumn Ontario"],
  "on-caledon-niagara": ["Niagara Gorge Ontario", "Caledon Hills Ontario"],
  "on-georgian-bay-cobble-beach": ["Georgian Bay Bruce Peninsula Ontario", "Blue Mountain Georgian Bay Ontario"],
  "qc-mont-tremblant-laurentians": ["Mont-Tremblant Quebec lake", "Laurentian Mountains Quebec"],
  "qc-charlevoix-quebec-city": ["Manoir Richelieu Charlevoix Quebec", "Charlevoix St Lawrence River Quebec"],
  "ns-cabot-cape-breton": ["Cabot Trail Cape Breton Nova Scotia", "Inverness Beach Cape Breton Nova Scotia"],
  "ns-halifax-northumberland": ["Peggy's Cove Nova Scotia", "Northumberland Strait Nova Scotia"],
  "pe-prince-edward-island": ["Prince Edward Island National Park red cliffs", "Cavendish Beach Prince Edward Island"],
  "nb-st-andrews-fundy": ["Bay of Fundy New Brunswick", "St. Andrews by-the-Sea New Brunswick"],
  "nl-humber-valley-newfoundland": ["Gros Morne National Park Newfoundland", "Humber Valley Newfoundland"],
  "anchorage-midnight-sun": ["Chugach Mountains Anchorage Alaska", "Turnagain Arm Alaska"],
  "rtj-birmingham-prattville": ["Birmingham Alabama Ruffner Mountain", "Oak Mountain State Park Alabama"],
  "phoenix-value-tour-stops": ["Papago Park Phoenix Arizona", "Camelback Mountain Scottsdale"],
  "sedona-red-rocks": ["Cathedral Rock Sedona Arizona", "Sedona Red Rocks Arizona"],
  "colorado-front-range": ["Garden of the Gods Colorado Springs", "Pikes Peak Colorado Springs"],
  "rocky-mountain-altitude-vail": ["Vail Valley Colorado mountains", "Gore Range Colorado"],
  "southeastern-connecticut": ["Mystic River Connecticut", "Long Island Sound Connecticut coast"],
  "delaware-beaches": ["Rehoboth Beach Delaware", "Cape Henlopen Delaware"],
  "streamsong-central-florida-flagship": ["Streamsong Resort Florida", "Central Florida sand dunes lake"],
  "jacksonville-ponte-vedra": ["TPC Sawgrass 17th", "Ponte Vedra Beach Florida"],
  "orlando-winter-park-classics": ["Winter Park Florida lake", "Lake Virginia Winter Park"],
  "sea-island-golden-isles-flagship": ["Jekyll Island Driftwood Beach Georgia", "St. Simons Island Georgia"],
  "lake-oconee-atlanta-public": ["Lake Oconee Georgia", "Chattahoochee River Georgia"],
  "maui-kapalua-wailea": ["Kapalua Bay Maui", "Wailea Beach Maui"],
  "central-iowa-des-moines": ["Des Moines River Iowa", "Loess Hills Iowa"],
  "chicagoland-public-gems": ["Chicago Lakefront skyline Lake Michigan", "Morton Arboretum Illinois"],
  "french-lick-southern-indiana": ["West Baden Springs Hotel Indiana", "Hoosier National Forest Indiana"],
  "flint-hills-kansas-city": ["Tallgrass Prairie National Preserve Kansas", "Flint Hills Kansas"],
  "bourbon-country-ky": ["Bluegrass Region Kentucky horse farm", "Kentucky River Palisades"],
  "new-orleans-bayou-oaks": ["New Orleans City Park live oaks", "Audubon Park New Orleans"],
  "plymouth-cape-cod": ["Cape Cod National Seashore Massachusetts", "Plymouth Harbor Massachusetts"],
  "ocean-city-chesapeake": ["Assateague Island Maryland beach", "Ocean City Maryland sunrise"],
  "petoskey-bay-harbor": ["Little Traverse Bay Petoskey Michigan", "Bay Harbor Michigan"],
  "iron-range-northwoods": ["Superior National Forest Minnesota lake", "Boundary Waters Minnesota"],
  "ozarks-big-cedar-lodge": ["Table Rock Lake Missouri Ozarks", "Ozark Mountains Missouri"],
  "mississippi-gulf-coast": ["Biloxi Beach Mississippi Gulf Coast", "Gulf Islands National Seashore Mississippi"],
  "flathead-valley-glacier": ["Flathead Lake Montana", "Glacier National Park Lake McDonald"],
  "pinehurst-sandhills-flagship": ["Pinehurst No. 2 golf", "Pinehurst North Carolina resort"],
  "asheville-blue-ridge-mountains": ["Blue Ridge Parkway Asheville North Carolina", "Blue Ridge Mountains sunset North Carolina"],
  "nebraska-sandhills-public": ["Nebraska Sandhills landscape", "Lake McConaughy Nebraska"],
  "atlantic-city-jersey-shore": ["Absecon Lighthouse Atlantic City", "Cape May New Jersey beach"],
  "santa-fe-albuquerque-high-desert": ["Sandia Mountains Albuquerque New Mexico", "Sangre de Cristo Mountains Santa Fe"],
  "lake-tahoe-south-shore": ["Emerald Bay Lake Tahoe", "Lake Tahoe Nevada shore"],
  "central-ohio-public-classics": ["Hocking Hills Ohio", "Scioto Mile Columbus Ohio"],
  "tulsa-grand-lake": ["Grand Lake O' the Cherokees Oklahoma", "Tallgrass Prairie Preserve Oklahoma"],
  "bend-high-desert": ["Three Sisters mountains Bend Oregon", "Deschutes River Bend Oregon"],
  "lancaster-eastern-pa": ["Lancaster County Pennsylvania farmland", "Susquehanna River Pennsylvania"],
  "newport-narragansett-bay": ["Newport Cliff Walk Rhode Island", "Narragansett Bay Rhode Island"],
  "hilton-head-lowcountry": ["Harbour Town Lighthouse Hilton Head", "Hilton Head Island beach South Carolina"],
  "myrtle-beach-pawleys-island-classics": ["Pawleys Island South Carolina beach", "Brookgreen Gardens South Carolina"],
  "chattanooga-cumberland-plateau": ["Lookout Mountain Chattanooga Tennessee", "Tennessee River Gorge Chattanooga"],
  "austin-hill-country": ["Texas Hill Country Austin", "Lady Bird Lake Austin Texas"],
  "san-antonio-hill-country": ["Texas Hill Country San Antonio", "Enchanted Rock Texas Hill Country"],
  "williamsburg-tidewater": ["Colonial Williamsburg Virginia", "James River Virginia"],
  "blue-ridge-virginia-highlands": ["Blue Ridge Parkway Virginia", "Shenandoah Valley Virginia"],
  "vermont-green-mountains": ["Stowe Vermont autumn mountains", "Green Mountains Vermont"],
  "central-washington-gamble-sands": ["Columbia River Gorge Washington", "Lake Chelan Washington"],
  "sand-valley-central-wisconsin": ["Wisconsin River Dells landscape", "Devil's Lake State Park Wisconsin"],
  "wisconsin-classics-value": ["Lake Mendota Madison Wisconsin", "Green Lake Wisconsin"],
};

const BAD_TITLE_RE =
  /map|logo|seal|flag|sign|plaque|portrait|diagram|chart|historic|19\d\d|18\d\d|ISS\d|ISS-|oil on canvas|painting|museum|library|depot|excavation|trophy|cyberbullying|LCCN|DPLA|NARA|highway|terminus|pizza|tractor|boarded up|carillon|building with windows/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJson = (p, fb) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : fb);

function stripHtml(s) {
  return String(s ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeLicense(shortName) {
  const raw = String(shortName ?? "").trim();
  if (/^cc0/i.test(raw)) return "CC0";
  if (/public domain/i.test(raw) || /^pd/i.test(raw)) return "Public domain";
  for (const key of Object.keys(LICENSES)) {
    if (raw.toLowerCase() === key.toLowerCase()) return key;
  }
  const m = raw.match(/CC[- ]BY(-SA)?[- ]([234]\.[05])/i);
  if (m) {
    const norm = `CC BY${m[1] ? "-SA" : ""} ${m[2]}`;
    if (norm in LICENSES) return norm;
  }
  return null;
}

async function fetchRetry(url, tries = 3) {
  let lastErr = null;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA } });
      if (res.ok) return res;
      lastErr = new Error(`HTTP ${res.status}`);
    } catch (e) {
      lastErr = e;
    }
    await sleep(800 * (i + 1));
  }
  throw lastErr;
}

async function searchCommons(query) {
  const url = new URL(COMMONS_API);
  url.searchParams.set("action", "query");
  url.searchParams.set("generator", "search");
  url.searchParams.set("gsrnamespace", "6");
  url.searchParams.set("gsrsearch", `${query} filetype:bitmap`);
  url.searchParams.set("gsrlimit", "15");
  url.searchParams.set("prop", "imageinfo");
  url.searchParams.set("iiprop", "url|size|mime|extmetadata");
  url.searchParams.set("iiurlwidth", "1100");
  url.searchParams.set("format", "json");
  const res = await fetchRetry(url);
  const data = await res.json();
  await sleep(300);
  const pages = Object.values(data?.query?.pages ?? {});
  const candidates = [];
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii) continue;
    if (ii.mime !== "image/jpeg") continue;
    if (!ii.width || !ii.height) continue;
    const ratio = ii.width / ii.height;
    if (ii.width < 900 || ratio < 1.2 || ratio > 2.8) continue;
    const title = String(p.title ?? "");
    if (BAD_TITLE_RE.test(title)) continue;
    const meta = ii.extmetadata ?? {};
    const lic = normalizeLicense(meta.LicenseShortName?.value);
    if (!lic) continue;
    const author = stripHtml(
      meta.Artist?.value || meta.Credit?.value || "Wikimedia Commons contributor",
    ).slice(0, 120);
    if (!author) continue;
    candidates.push({
      title,
      page: ii.descriptionurl,
      thumbUrl: ii.thumburl || ii.url,
      width: ii.thumbwidth || ii.width,
      height: ii.thumbheight || ii.height,
      author,
      license: lic,
      licenseUrl: LICENSES[lic],
      taken: meta.DateTimeOriginal?.value ? stripHtml(meta.DateTimeOriginal.value).slice(0, 10) : null,
      score:
        (ratio >= 1.35 && ratio <= 2.1 ? 10 : 0) +
        Math.min(ii.width / 500, 8) +
        (/golf|fairway|green|links/i.test(title) ? 6 : 0),
    });
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0] ?? null;
}

async function downloadFile(url, destPath) {
  const res = await fetchRetry(url);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 8000) throw new Error("Downloaded image too small");
  writeFileSync(destPath, buf);
  await sleep(250);
}

mkdirSync(PUB_PHOTOS, { recursive: true });
const us = readJson(resolve(DATA, "us-trips.json"), null);
if (!us) throw new Error("data/us-trips.json missing");
const courseBySlug = new Map(us.courses.map((c) => [c.slug, c]));
const existing = readJson(OUT, { licenses: LICENSES, photos: [] });
const byTrip = new Map();
for (const ph of existing.photos ?? []) {
  if (ph.of?.kind === "trip" && ph.role === "hero") byTrip.set(ph.of.slug, ph);
}

function save() {
  const photos = [...byTrip.values()].sort((a, b) => a.file.localeCompare(b.file));
  writeFileSync(
    OUT,
    JSON.stringify(
      {
        _README: [
          "Open-licensed Wikimedia Commons hero photographs for the 49-state national golf trips.",
          "Every file lives in public/trips/photos/ at ~1100px width with full author, license,",
          "and Commons page attribution. Only CC0, Public Domain, CC BY, and CC BY-SA are allowed.",
        ],
        licenses: LICENSES,
        photos,
      },
      null,
      2,
    ) + "\n",
  );
}

let kept = 0, fetched = 0, missed = 0;

for (const t of us.trips) {
  const fname = `${t.slug}.jpg`;
  const dest = resolve(PUB_PHOTOS, fname);
  if (ONLY.size > 0 && !ONLY.has(t.slug)) {
    kept++;
    continue;
  }
  if (ONLY.size === 0 && byTrip.has(t.slug) && existsSync(dest)) {
    kept++;
    continue;
  }
  const stateName = STATE_NAMES[t.state] ?? t.state;
  const firstCourse = courseBySlug.get(t.courses[0]);
  const locality = firstCourse?.locality ?? "";
  const queries = [
    ...(CURATED_QUERIES[t.slug] ?? []),
    `${firstCourse?.name ?? ""} golf`,
    `${locality} ${stateName} landscape`,
    `${stateName} state park landscape`,
  ].filter((q) => q.trim().length > 4);

  let hit = null;
  let matchedQuery = "";
  for (const q of queries) {
    try {
      hit = await searchCommons(q);
      if (hit) {
        matchedQuery = q;
        break;
      }
    } catch {
      // try next query
    }
  }

  if (!hit) {
    console.log(`  MISS  [${t.state}] ${t.slug}`);
    missed++;
    continue;
  }

  try {
    await downloadFile(hit.thumbUrl, dest);
    const caption =
      /golf/i.test(matchedQuery) && /golf/i.test(hit.title)
        ? `${firstCourse?.name ?? t.title}, ${stateName}`
        : `${matchedQuery.split(" ").slice(0, 4).join(" ")} · ${stateName}`;
    byTrip.set(t.slug, {
      file: fname,
      of: { kind: "trip", slug: t.slug },
      role: "hero",
      caption,
      width: hit.width,
      height: hit.height,
      source: {
        title: hit.title,
        page: hit.page,
        author: hit.author,
        license: hit.license,
        licenseUrl: hit.licenseUrl,
        taken: hit.taken && /^\d{4}-\d{2}-\d{2}$/.test(hit.taken) ? hit.taken : null,
        fetched: today,
      },
    });
    fetched++;
    console.log(`  OK    [${t.state}] ${t.slug} (${hit.license}) — ${hit.title}`);
    if (fetched % 8 === 0) save();
  } catch (err) {
    console.log(`  ERR   [${t.state}] ${t.slug}: ${err.message}`);
    missed++;
  }
}

save();
console.log(`\n  kept ${kept} · fetched ${fetched} · missed ${missed} → data/us-trips-photos.json`);
