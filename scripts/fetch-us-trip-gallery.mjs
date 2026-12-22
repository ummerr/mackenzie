#!/usr/bin/env node
/**
 * Add open-licensed Wikimedia Commons course photographs (role: "course") and
 * scenic "Off the Course" gallery photographs (role: "gallery") to
 * data/us-trips-photos.json while preserving all existing hero photos.
 *
 * Strict rules:
 *   - Only CC0, Public Domain, CC BY (2.0–4.0), and CC BY-SA (2.0–4.0)
 *   - Landscape JPEGs only (width >= 900, 1.22 <= aspect <= 2.4)
 *   - Zero duplicate Commons titles across the entire dataset
 *   - Course photos require a strict name-token match in the Commons filename
 *     so we never attach an unrelated course
 *   - Every trip receives up to 2 scenic gallery photos ("Off the Course")
 *     in addition to any matched per-course photos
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

const GALLERY_QUERIES = {
  "bandon-dunes-pilgrimage": ["Bandon Beach Oregon coast rocks", "Coquille River Lighthouse Bandon Oregon"],
  "pinehurst-sandhills-flagship": ["Pinehurst Village North Carolina", "Longleaf pine forest Sandhills North Carolina"],
  "ns-cabot-cape-breton": ["Cape Breton Highlands Nova Scotia coast", "Cabot Trail ocean cliffs Nova Scotia"],
  "kohler-erin-hills": ["Lake Michigan shoreline Sheboygan Wisconsin", "Kettle Moraine Wisconsin hills"],
  "sand-valley-central-wisconsin": ["Wisconsin River Dells sandstone", "Devil's Lake Wisconsin bluffs"],
  "kiawah-charleston-coast-flagship": ["Historic Charleston South Carolina", "Kiawah Island beach South Carolina"],
  "streamsong-central-florida-flagship": ["Central Florida cypress lake sunset", "Bok Tower Gardens Lake Wales Florida"],
  "ab-banff-kananaskis-rockies": ["Bow Valley Banff National Park Alberta", "Kananaskis Country mountains Alberta"],
  "northern-michigan-dunes": ["Sleeping Bear Dunes Lake Michigan", "Traverse City Grand Traverse Bay Michigan"],
  "long-island-public-legends": ["Montauk Point Lighthouse Long Island", "Long Island Atlantic beach New York"],
  "southern-pines-ross-classics": ["Southern Pines North Carolina historic", "Weymouth Woods Sandhills North Carolina"],
  "maui-kapalua-wailea": ["Makena Beach Maui Hawaii", "West Maui Mountains Kapalua"],
  "puget-sound-chambers-bay": ["Puget Sound Mount Rainier Tacoma", "Tacoma Narrows Puget Sound Washington"],
  "st-george-red-rock": ["Snow Canyon State Park Utah red rocks", "Zion National Park Utah canyon"],
  "hilton-head-lowcountry": ["Lowcountry salt marsh Hilton Head South Carolina", "Calibogue Sound Hilton Head"],
  "sea-island-golden-isles-flagship": ["St. Simons Lighthouse Georgia", "Jekyll Island marsh sunset Georgia"],
  "bc-whistler-sea-to-sky": ["Sea to Sky Highway Howe Sound British Columbia", "Alta Lake Whistler British Columbia"],
  "ozarks-big-cedar-lodge": ["Table Rock Lake Branson Missouri", "Ozark hills autumn Missouri"],
  "chattanooga-cumberland-plateau": ["Tennessee River Gorge Chattanooga", "Sewanee Cumberland Plateau Tennessee"],
  "french-lick-southern-indiana": ["French Lick Springs Hotel Indiana", "Hoosier National Forest autumn Indiana"],
  "scottsdale-desert-classics": ["McDowell Sonoran Preserve Scottsdale Arizona", "Saguaro desert sunset Scottsdale"],
  "jacksonville-ponte-vedra": ["St. Augustine historic coast Florida", "Ponte Vedra Atlantic sunrise Florida"],
  "myrtle-beach-pawleys-island-classics": ["Pawleys Island marsh South Carolina", "Huntington Beach State Park South Carolina"],
  "on-muskoka-canadian-shield": ["Muskoka Lakes granite shoreline Ontario", "Algonquin Park autumn lake Ontario"],
  "bend-high-desert": ["Smith Rock State Park Oregon", "Sparks Lake Three Sisters Oregon"],
  "central-washington-gamble-sands": ["Lake Chelan Washington mountains", "Columbia River Brewster Washington"],
  "wisconsin-classics-value": ["Wisconsin State Capitol Lake Mendota", "Green Lake Wisconsin shoreline"],
  "big-island-kohala-coast": ["Hapuna Beach Kohala Coast Hawaii", "Mauna Kea sunset Big Island Hawaii"],
  "las-vegas-desert-drama": ["Red Rock Canyon Nevada", "Valley of Fire State Park Nevada"],
  "lake-tahoe-south-shore": ["Sand Harbor Lake Tahoe Nevada", "Cave Rock Lake Tahoe sunset"],
  "colorado-front-range": ["Red Rocks Park Colorado", "Pikes Peak Garden of the Gods Colorado"],
  "greenbrier-mountain-state": ["New River Gorge West Virginia", "Allegheny Mountains West Virginia autumn"],
  "blue-ridge-virginia-highlands": ["Blue Ridge Parkway autumn Virginia", "Shenandoah Valley Virginia mountains"],
  "pe-prince-edward-island": ["Greenwich Dunes Prince Edward Island", "North Shore red cliffs Prince Edward Island"],
  "petoskey-bay-harbor": ["Mackinac Bridge Lake Michigan", "Tunnel of Trees Harbor Springs Michigan"],
  "laurel-highlands-western-pa": ["Ohiopyle Falls Laurel Highlands Pennsylvania", "Laurel Highlands autumn Pennsylvania"],
  "ab-jasper-edmonton": ["Athabasca River Jasper National Park Alberta", "Pyramid Lake Jasper Alberta"],
  "bc-kootenay-rockies": ["Windermere Lake Invermere British Columbia", "Purcell Mountains British Columbia"],
  "bc-okanagan-kelowna": ["Okanagan Valley vineyards Kelowna", "Kalamalka Lake British Columbia"],
  "nebraska-sandhills-public": ["Nebraska Sandhills prairie sunset", "Niobrara River Nebraska"],
  "rtj-birmingham-prattville": ["Alabama River Montgomery", "Red Mountain Birmingham Alabama"],
  "rocky-mountain-altitude-vail": ["Maroon Bells Colorado Rockies", "Vail Pass Colorado mountains"],
  "coeur-dalene-north-idaho": ["Lake Coeur d'Alene Idaho", "Lake Pend Oreille Sandpoint Idaho"],
  "santa-fe-albuquerque-high-desert": ["Santa Fe adobe plaza New Mexico", "Sandia Crest sunset New Mexico"],
  "iron-range-northwoods": ["North Shore Lake Superior Minnesota", "Vermilion Lake Minnesota"],
  "on-caledon-niagara": ["Niagara-on-the-Lake vineyards Ontario", "Cheltenham Badlands Caledon Ontario"],
  "qc-mont-tremblant-laurentians": ["Lac Tremblant village Quebec", "Laurentian mountains autumn Quebec"],
  "williamsburg-tidewater": ["Yorktown Beach Virginia", "Colonial Williamsburg autumn Virginia"],
  "atlantic-city-jersey-shore": ["Cape May Victorian beach New Jersey", "Barnegat Lighthouse New Jersey"],
  "berkshires-pioneer-valley": ["Mount Greylock Berkshires Massachusetts", "Berkshire Hills autumn Massachusetts"],
  "austin-hill-country": ["Mount Bonnell Austin Texas", "Pedernales Falls Texas Hill Country"],
  "san-antonio-hill-country": ["San Antonio River Walk Texas", "Guadalupe River Texas Hill Country"],
  "lake-oconee-atlanta-public": ["Lake Lanier Georgia sunset", "Piedmont Park Atlanta skyline"],
  "chicagoland-public-gems": ["Chicago skyline Lake Michigan", "Lake Michigan sunrise Illinois"],
  "mississippi-gulf-coast": ["Ocean Springs beach Mississippi", "Ship Island Mississippi Gulf Coast"],
  "ocean-city-chesapeake": ["Chesapeake Bay Bridge Maryland sunset", "Assateague wild ponies beach Maryland"],
  "plymouth-cape-cod": ["Chatham Lighthouse Cape Cod", "Nauset Beach Cape Cod Massachusetts"],
  "wasatch-park-city-mountain": ["Park City Main Street Utah", "Wasatch Mountains Utah autumn"],
  "phoenix-value-tour-stops": ["Camelback Mountain Phoenix sunrise", "Desert Botanical Garden Phoenix"],
  "sedona-red-rocks": ["Bell Rock Sedona Arizona", "Oak Creek Canyon Sedona Arizona"],
  "flathead-valley-glacier": ["Going-to-the-Sun Road Glacier National Park", "Whitefish Lake Montana"],
  "jackson-hole-tetons": ["Grand Teton Snake River Overlook Wyoming", "Jenny Lake Grand Teton Wyoming"],
  "central-ohio-public-classics": ["Old Man's Cave Hocking Hills Ohio", "Scioto River Columbus Ohio"],
  "badlands-prairie-links": ["Theodore Roosevelt National Park Medora North Dakota", "Little Missouri River Badlands North Dakota"],
  "asheville-blue-ridge-mountains": ["Craggy Gardens Blue Ridge Parkway", "Biltmore Estate Asheville mountains"],
  "orlando-winter-park-classics": ["Park Avenue Winter Park Florida", "Chain of Lakes Winter Park Florida"],
  "new-orleans-bayou-oaks": ["French Quarter New Orleans architecture", "Louisiana bayou cypress trees"],
  "maine-mountains-lakes": ["Acadia National Park Maine coast", "Moosehead Lake Maine mountains"],
  "qc-charlevoix-quebec-city": ["Old Quebec Chateau Frontenac", "Baie-Saint-Paul Charlevoix Quebec"],
  "ns-halifax-northumberland": ["Halifax Waterfront Nova Scotia", "Lunenburg Harbour Nova Scotia"],
  "on-georgian-bay-cobble-beach": ["Tobermory Georgian Bay Ontario", "Collingwood Georgian Bay shoreline"],
  "sk-saskatoon-prairie-boreal": ["Waskesiu Lake Saskatchewan", "Meewasin Valley Saskatoon Saskatchewan"],
  "portland-public-classics": ["Multnomah Falls Columbia River Gorge", "Mount Hood Portland Oregon"],
  "ann-arbor-mackenzie-heartland": ["Huron River Ann Arbor Michigan", "University of Michigan campus Ann Arbor"],
  "northwest-illinois-mississippi-river": ["Galena historic downtown Illinois", "Mississippi Palisades State Park Illinois"],
  "upstate-central-ny": ["Finger Lakes Seneca Lake New York", "Watkins Glen State Park New York"],
  "white-mountains-lakes": ["Mount Washington White Mountains New Hampshire", "Lake Winnipesaukee New Hampshire"],
  "vermont-green-mountains": ["Smugglers' Notch Vermont autumn", "Lake Champlain Burlington Vermont"],
  "southeastern-connecticut": ["Mystic Seaport Connecticut", "Stonington Harbor Connecticut"],
  "newport-narragansett-bay": ["Newport Harbor Rhode Island", "Beavertail Lighthouse Rhode Island"],
  "delaware-beaches": ["Cape Henlopen Lighthouse Delaware", "Lewes Beach Delaware"],
  "lancaster-eastern-pa": ["Susquehanna River Valley Pennsylvania", "Lancaster County covered bridge Pennsylvania"],
  "flint-hills-kansas-city": ["Flint Hills prairie sunset Kansas", "Konza Prairie Kansas"],
  "central-iowa-des-moines": ["Iowa State Capitol Des Moines", "Ledges State Park Iowa"],
  "black-hills-rapid-city": ["Custer State Park Needles Highway South Dakota", "Sylvan Lake Black Hills South Dakota"],
  "bourbon-country-ky": ["Lexington Kentucky bluegrass horse farm", "Kentucky bourbon distillery rickhouse"],
  "hot-springs-ozarks": ["Hot Springs National Park Bathhouse Row Arkansas", "Lake Ouachita Arkansas"],
  "tulsa-grand-lake": ["Gathering Place Tulsa Oklahoma", "Arkansas River Tulsa Oklahoma"],
  "nb-st-andrews-fundy": ["Hopewell Rocks Bay of Fundy New Brunswick", "Algonquin Resort St Andrews New Brunswick"],
  "nl-humber-valley-newfoundland": ["Western Brook Pond Gros Morne Newfoundland", "Bay of Islands Corner Brook Newfoundland"],
  "mb-riding-mountain-winnipeg": ["Clear Lake Wasagaming Manitoba", "The Forks Winnipeg Manitoba"],
  "anchorage-midnight-sun": ["Flattop Mountain Anchorage Alaska", "Portage Lake Alaska"],
};

const BAD_TITLE_RE =
  /map|logo|seal|flag|sign|plaque|portrait|headshot|diagram|chart|historic|19\d\d|18\d\d|ISS\d|ISS-|oil on canvas|painting|museum|library|depot|excavation|trophy|cyberbullying|LCCN|DPLA|NARA|highway|terminus|pizza|tractor|boarded up|carillon|building with windows|grave|cemetery|obituary|newspaper|document|letter|stamp|coin|medal|certificate|airport|terminal|accident|flood|fire|hurricane|tornado|protest|rally|parade|wedding|funeral|selfie|screenshot|menu|receipt|courthouse|hospital|prison|jail/i;

const COURSE_STOP_WORDS = new Set([
  "golf", "club", "course", "resort", "links", "country", "the", "at", "of", "and", "in",
  "public", "municipal", "park", "state", "national", "championship", "north", "south",
  "east", "west", "old", "new", "upper", "lower", "blue", "red", "black", "gold", "green",
  "white", "silver", "river", "lake", "valley", "mountain", "mountains", "hill", "hills",
  "creek", "ridge", "point", "bay", "island", "beach", "harbor", "harbour", "pines", "oaks",
  "woods", "forest", "dunes", "prairie", "desert", "canyon", "rock", "rocks", "springs",
]);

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
      if (res.status === 429) await sleep(2000 * (i + 1));
      lastErr = new Error(`HTTP ${res.status}`);
    } catch (e) {
      lastErr = e;
    }
    await sleep(600 * (i + 1));
  }
  throw lastErr;
}

async function searchCommonsList(query, limit = 15, width = 960) {
  const url = new URL(COMMONS_API);
  url.searchParams.set("action", "query");
  url.searchParams.set("generator", "search");
  url.searchParams.set("gsrnamespace", "6");
  url.searchParams.set("gsrsearch", `${query} filetype:bitmap`);
  url.searchParams.set("gsrlimit", String(limit));
  url.searchParams.set("prop", "imageinfo");
  url.searchParams.set("iiprop", "url|size|mime|extmetadata");
  url.searchParams.set("iiurlwidth", String(width));
  url.searchParams.set("format", "json");

  const res = await fetchRetry(url);
  const data = await res.json();
  await sleep(180);
  const pages = Object.values(data?.query?.pages ?? {});
  const candidates = [];
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii || ii.mime !== "image/jpeg" || !ii.width || !ii.height) continue;
    const ratio = ii.width / ii.height;
    if (ii.width < 900 || ratio < 1.22 || ratio > 2.4) continue;
    const title = String(p.title ?? "");
    if (BAD_TITLE_RE.test(title)) continue;
    const meta = ii.extmetadata ?? {};
    const lic = normalizeLicense(meta.LicenseShortName?.value);
    if (!lic) continue;
    const author = stripHtml(
      meta.Artist?.value || meta.Credit?.value || "Wikimedia Commons contributor",
    ).slice(0, 120);
    if (!author) continue;
    const desc = stripHtml(meta.ImageDescription?.value || "").slice(0, 200);
    candidates.push({
      title,
      desc,
      page: ii.descriptionurl,
      thumbUrl: ii.thumburl || ii.url,
      width: ii.thumbwidth || ii.width,
      height: ii.thumbheight || ii.height,
      author,
      license: lic,
      licenseUrl: LICENSES[lic],
      taken: meta.DateTimeOriginal?.value ? stripHtml(meta.DateTimeOriginal.value).slice(0, 10) : null,
      score:
        (ratio >= 1.32 && ratio <= 1.9 ? 10 : 0) +
        Math.min(ii.width / 600, 8) +
        (/golf|fairway|green|links/i.test(title) ? 6 : 0),
    });
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates;
}

async function downloadFile(url, destPath) {
  const res = await fetchRetry(url);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 8000) throw new Error("Downloaded image too small");
  writeFileSync(destPath, buf);
  await sleep(150);
}

function signatureTokens(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 4 && !COURSE_STOP_WORDS.has(t));
}

function matchesCourseStrict(cand, course) {
  const hay = `${cand.title} ${cand.desc}`.toLowerCase();
  if (!/golf|fairway|green|links|course|clubhouse|tee\b/i.test(hay)) return false;
  const sig = signatureTokens(course.name);
  if (sig.length === 0) return false;
  // Require at least one distinctive proper-noun token in the filename itself
  const titleLower = cand.title.toLowerCase();
  const titleMatches = sig.filter((t) => titleLower.includes(t));
  if (titleMatches.length === 0) return false;
  // Reject foreign countries if filename mentions them
  if (/\b(thailand|england|scotland|ireland|wales|australia|japan|spain|france|germany|italy|dubai|china)\b/i.test(hay)) {
    return false;
  }
  return true;
}

async function main() {
  mkdirSync(PUB_PHOTOS, { recursive: true });
  const us = readJson(resolve(DATA, "us-trips.json"), null);
  if (!us) throw new Error("data/us-trips.json missing");
  const courseBySlug = new Map(us.courses.map((c) => [c.slug, c]));
  const existing = readJson(OUT, { licenses: LICENSES, photos: [] });

  const photos = [...(existing.photos ?? [])];
  const usedTitles = new Set(photos.map((p) => p.source?.title).filter(Boolean));
  const existingCourseSlugs = new Set(
    photos.filter((p) => p.of?.kind === "course").map((p) => p.of.slug),
  );
  const galleryCountByTrip = new Map();
  for (const p of photos) {
    if (p.of?.kind === "trip" && p.role === "gallery") {
      galleryCountByTrip.set(p.of.slug, (galleryCountByTrip.get(p.of.slug) ?? 0) + 1);
    }
  }

  function save() {
    const sorted = [...photos].sort((a, b) => a.file.localeCompare(b.file));
    writeFileSync(
      OUT,
      JSON.stringify(
        {
          _README: [
            "Open-licensed Wikimedia Commons photographs (hero, per-course, and off-the-course gallery)",
            "for the 92 non-CA US & Canada golf trips. Every file lives in public/trips/photos/ with",
            "full author, license, and Commons page attribution. Only CC0, Public Domain, CC BY, and CC BY-SA are allowed.",
          ],
          licenses: LICENSES,
          photos: sorted,
        },
        null,
        2,
      ) + "\n",
    );
  }

  let addedCourse = 0;
  let addedGallery = 0;

  for (let i = 0; i < us.trips.length; i++) {
    const trip = us.trips[i];
    const stateName = STATE_NAMES[trip.state] || trip.state;

    // Pass A: Try to find genuine golf photos for each course in the trip
    for (const cSlug of trip.courses) {
      if (existingCourseSlugs.has(cSlug)) continue;
      const course = courseBySlug.get(cSlug);
      if (!course) continue;
      const sig = signatureTokens(course.name);
      if (sig.length === 0) continue;

      try {
        const cands = await searchCommonsList(`"${course.name}" golf`, 8, 900);
        let picked = cands.find((c) => !usedTitles.has(c.title) && matchesCourseStrict(c, course));
        if (!picked && sig.length >= 1) {
          const cands2 = await searchCommonsList(`${course.name} ${stateName} golf`, 8, 900);
          picked = cands2.find((c) => !usedTitles.has(c.title) && matchesCourseStrict(c, course));
        }
        if (picked) {
          const file = `course-${cSlug}.jpg`;
          await downloadFile(picked.thumbUrl, resolve(PUB_PHOTOS, file));
          usedTitles.add(picked.title);
          existingCourseSlugs.add(cSlug);
          photos.push({
            file,
            of: { kind: "course", slug: cSlug },
            role: "course",
            caption: `${course.name}, ${course.locality}, ${stateName}`,
            width: picked.width,
            height: picked.height,
            source: {
              title: picked.title,
              page: picked.page,
              author: picked.author,
              license: picked.license,
              licenseUrl: picked.licenseUrl,
              taken: picked.taken,
              fetched: today,
            },
          });
          addedCourse++;
        }
      } catch {
        // skip course photo on transient error
      }
    }

    // Pass B: Ensure 2 scenic "Off the Course" gallery photos per trip
    let gCount = galleryCountByTrip.get(trip.slug) ?? 0;
    const queries = [
      ...(GALLERY_QUERIES[trip.slug] ?? []),
      `${trip.base} ${stateName} landscape`,
      `${courseBySlug.get(trip.courses[0])?.locality || ""} ${stateName} scenic`,
      `${stateName} landscape sunset`,
    ].filter((q) => q.trim().length > 4);

    for (const q of queries) {
      if (gCount >= 2) break;
      try {
        const cands = await searchCommonsList(q, 12, 960);
        const picked = cands.find((c) => !usedTitles.has(c.title));
        if (!picked) continue;
        gCount++;
        const file = `${trip.slug}-gallery-${gCount}.jpg`;
        await downloadFile(picked.thumbUrl, resolve(PUB_PHOTOS, file));
        usedTitles.add(picked.title);
        galleryCountByTrip.set(trip.slug, gCount);
        photos.push({
          file,
          of: { kind: "trip", slug: trip.slug },
          role: "gallery",
          caption: `${q.replace(/\s+(landscape|scenic|sunset)$/i, "")} · ${stateName}`,
          width: picked.width,
          height: picked.height,
          source: {
            title: picked.title,
            page: picked.page,
            author: picked.author,
            license: picked.license,
            licenseUrl: picked.licenseUrl,
            taken: picked.taken,
            fetched: today,
          },
        });
        addedGallery++;
      } catch {
        // try next query
      }
    }

    if ((i + 1) % 10 === 0 || i + 1 === us.trips.length) {
      save();
      console.log(
        `Progress ${i + 1}/${us.trips.length} trips · +${addedCourse} course photos · +${addedGallery} gallery photos · total=${photos.length}`,
      );
    }
  }

  save();
  console.log(`\nDone! Total photos in data/us-trips-photos.json: ${photos.length} (+${addedCourse} course, +${addedGallery} gallery).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
