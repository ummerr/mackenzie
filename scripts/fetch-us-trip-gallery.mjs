#!/usr/bin/env node
/**
 * Fetch strictly GOLF-RELATED, open-licensed Wikimedia Commons photographs
 * (role: "course") for courses in data/us-trips.json, preserving all existing
 * hero photos and NEVER adding non-golf scenic/city/landscape filler.
 *
 * Discovery sources (both strictly golf-verified):
 *   1. English Wikipedia articles about the actual golf course (human-curated
 *      course photography, verified open-licensed on Wikimedia Commons).
 *   2. Wikimedia Commons search strictly requiring the course's distinctive
 *      name AND golf/hole/fairway/green/links in the filename itself.
 *
 * Strict filters:
 *   - Open licenses only (CC0, Public domain, CC BY 2.0–4.0, CC BY-SA 2.0–4.0)
 *   - Landscape JPEGs only (width >= 900, 1.25 <= aspect <= 2.3)
 *   - Rejects portraits, players, signs, logos, maps, cycling, animals,
 *     construction, scorecards, trophies, and non-golf exteriors
 *   - Zero duplicate Commons titles across the entire dataset
 */

import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA = resolve(__dirname, "../data");
const PUB_PHOTOS = resolve(__dirname, "../public/trips/photos");
const OUT = resolve(DATA, "us-trips-photos.json");
const COMMONS_API = "https://commons.wikimedia.org/w/api.php";
const WIKI_API = "https://en.wikipedia.org/w/api.php";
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

const BAD_TITLE_RE =
  /map|logo|seal|flag|sign|plaque|portrait|headshot|diagram|chart|historic|19\d\d|18\d\d|ISS\d|painting|museum|library|depot|excavation|trophy|LCCN|DPLA|NARA|highway|tractor|grave|cemetery|newspaper|document|stamp|coin|medal|airport|accident|flood|fire|protest|selfie|screenshot|courthouse|hospital|cycling|bicycle|bike|goat|deer|alligator|gator|bird|eagle\s+bird|under construction|construction|golfer|player|woods|mcilroy|mickelson|spieth|koepka|scheffler|thomas|fowler|putt.*player|teeing off|swinging|crowd|gallery\s+spectator|spectator|entrance|gate|parking|hotel\s+room|lobby|bedroom|restaurant|bar\b|wedding/i;

const GOLF_POSITIVE_RE =
  /\b(golf|fairway|green|hole|links|bunker|tee\s*box|course|par\s*[345]|18th|17th|16th|15th|14th|13th|12th|11th|10th|9th|8th|7th|6th|5th|4th|3rd|2nd|1st|clubhouse)\b/i;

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

function signatureTokens(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 4 && !COURSE_STOP_WORDS.has(t));
}

function parseCommonsPages(pages) {
  const out = [];
  for (const p of Object.values(pages ?? {})) {
    const ii = p.imageinfo?.[0];
    if (!ii || ii.mime !== "image/jpeg" || !ii.width || !ii.height) continue;
    const ratio = ii.width / ii.height;
    if (ii.width < 900 || ratio < 1.25 || ratio > 2.3) continue;
    const title = String(p.title ?? "");
    if (BAD_TITLE_RE.test(title)) continue;
    const meta = ii.extmetadata ?? {};
    const lic = normalizeLicense(meta.LicenseShortName?.value);
    if (!lic) continue;
    const author = stripHtml(
      meta.Artist?.value || meta.Credit?.value || "Wikimedia Commons contributor",
    ).slice(0, 120);
    if (!author) continue;
    const desc = stripHtml(meta.ImageDescription?.value || "").slice(0, 220);
    if (BAD_TITLE_RE.test(desc)) continue;
    out.push({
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
        (ratio >= 1.32 && ratio <= 1.85 ? 10 : 0) +
        Math.min(ii.width / 600, 8) +
        (/\b(hole|fairway|green|links)\b/i.test(title) ? 10 : 0) +
        (/\bgolf\b/i.test(title) ? 6 : 0),
    });
  }
  out.sort((a, b) => b.score - a.score);
  return out;
}

async function searchCommonsGolf(query) {
  const url = new URL(COMMONS_API);
  url.searchParams.set("action", "query");
  url.searchParams.set("generator", "search");
  url.searchParams.set("gsrnamespace", "6");
  url.searchParams.set("gsrsearch", `${query} filetype:bitmap`);
  url.searchParams.set("gsrlimit", "10");
  url.searchParams.set("prop", "imageinfo");
  url.searchParams.set("iiprop", "url|size|mime|extmetadata");
  url.searchParams.set("iiurlwidth", "960");
  url.searchParams.set("format", "json");
  const res = await fetchRetry(url);
  const data = await res.json();
  await sleep(220);
  return parseCommonsPages(data?.query?.pages);
}

/** Check English Wikipedia for an article about this exact golf course and inspect its Commons images. */
async function searchWikipediaGolfImages(course, stateName) {
  const searchUrl = new URL(WIKI_API);
  searchUrl.searchParams.set("action", "query");
  searchUrl.searchParams.set("list", "search");
  searchUrl.searchParams.set("srsearch", `"${course.name}" golf`);
  searchUrl.searchParams.set("srlimit", "3");
  searchUrl.searchParams.set("format", "json");
  const sRes = await fetchRetry(searchUrl);
  const sData = await sRes.json();
  await sleep(180);

  const hits = sData?.query?.search ?? [];
  const sig = signatureTokens(course.name);
  const hit = hits.find((h) => {
    const t = h.title.toLowerCase();
    const snip = stripHtml(h.snippet).toLowerCase();
    const hasName = sig.some((tok) => t.includes(tok));
    const hasGolf = /golf|links|course|club|resort/i.test(`${t} ${snip}`);
    const hasState = snip.includes(stateName.toLowerCase()) || t.includes(stateName.toLowerCase());
    return hasName && hasGolf && (hasState || sig.length >= 2);
  });
  if (!hit) return [];

  const imgListUrl = new URL(WIKI_API);
  imgListUrl.searchParams.set("action", "query");
  imgListUrl.searchParams.set("titles", hit.title);
  imgListUrl.searchParams.set("prop", "images");
  imgListUrl.searchParams.set("imlimit", "12");
  imgListUrl.searchParams.set("format", "json");
  const iRes = await fetchRetry(imgListUrl);
  const iData = await iRes.json();
  await sleep(180);

  const page = Object.values(iData?.query?.pages ?? {})[0];
  const fileTitles = (page?.images ?? [])
    .map((im) => im.title)
    .filter((t) => /\.jpe?g$/i.test(t) && !BAD_TITLE_RE.test(t));
  if (fileTitles.length === 0) return [];

  const infoUrl = new URL(COMMONS_API);
  infoUrl.searchParams.set("action", "query");
  infoUrl.searchParams.set("titles", fileTitles.slice(0, 10).join("|"));
  infoUrl.searchParams.set("prop", "imageinfo");
  infoUrl.searchParams.set("iiprop", "url|size|mime|extmetadata");
  infoUrl.searchParams.set("iiurlwidth", "960");
  infoUrl.searchParams.set("format", "json");
  const cRes = await fetchRetry(infoUrl);
  const cData = await cRes.json();
  await sleep(220);
  return parseCommonsPages(cData?.query?.pages).filter(
    (c) => GOLF_POSITIVE_RE.test(`${c.title} ${c.desc}`),
  );
}

function matchesCourseStrict(cand, course) {
  const hay = `${cand.title} ${cand.desc}`.toLowerCase();
  if (!GOLF_POSITIVE_RE.test(cand.title)) return false;
  const sig = signatureTokens(course.name);
  if (sig.length === 0) return false;
  const titleLower = cand.title.toLowerCase();
  if (!sig.some((t) => titleLower.includes(t))) return false;
  if (/\b(thailand|england|scotland|ireland|wales|australia|japan|spain|france|germany|italy|dubai|china)\b/i.test(hay)) {
    return false;
  }
  return true;
}

async function downloadFile(url, destPath) {
  const res = await fetchRetry(url);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 8000) throw new Error("Downloaded image too small");
  writeFileSync(destPath, buf);
  await sleep(150);
}

async function main() {
  mkdirSync(PUB_PHOTOS, { recursive: true });
  const us = readJson(resolve(DATA, "us-trips.json"), null);
  if (!us) throw new Error("data/us-trips.json missing");
  const courseBySlug = new Map(us.courses.map((c) => [c.slug, c]));
  const existing = readJson(OUT, { licenses: LICENSES, photos: [] });

  // Clean out any non-golf gallery photos or weak course photos if present
  const WEAK_COURSE_FILES = new Set([
    "course-dundarave-golf-course.jpg",
    "course-fairmont-le-manoir-richelieu.jpg",
  ]);
  const photos = (existing.photos ?? []).filter((p) => {
    if (p.role === "gallery" || WEAK_COURSE_FILES.has(p.file)) {
      try { unlinkSync(resolve(PUB_PHOTOS, p.file)); } catch {}
      return false;
    }
    return true;
  });

  const usedTitles = new Set(photos.map((p) => p.source?.title).filter(Boolean));
  const existingCourseSlugs = new Set(
    photos.filter((p) => p.of?.kind === "course").map((p) => p.of.slug),
  );

  function save() {
    const sorted = [...photos].sort((a, b) => a.file.localeCompare(b.file));
    writeFileSync(
      OUT,
      JSON.stringify(
        {
          _README: [
            "Open-licensed Wikimedia Commons hero and verified golf-course photographs",
            "for the 92 non-CA US & Canada golf trips. Every file lives in public/trips/photos/",
            "with full author, license, and Commons page attribution (CC0, PD, CC BY, CC BY-SA only).",
          ],
          licenses: LICENSES,
          photos: sorted,
        },
        null,
        2,
      ) + "\n",
    );
  }

  let added = 0;
  const allCourseSlugs = [...courseBySlug.keys()];

  for (let i = 0; i < allCourseSlugs.length; i++) {
    const cSlug = allCourseSlugs[i];
    if (existingCourseSlugs.has(cSlug)) continue;
    const course = courseBySlug.get(cSlug);
    const stateName = STATE_NAMES[course.state] || course.state;
    const sig = signatureTokens(course.name);
    if (sig.length === 0) continue;

    let picked = null;
    try {
      // 1. Try English Wikipedia article images for this golf course first
      const wikiCands = await searchWikipediaGolfImages(course, stateName);
      picked = wikiCands.find((c) => !usedTitles.has(c.title));

      // 2. Fallback to strict Commons golf-filename search
      if (!picked) {
        const cands = await searchCommonsGolf(`"${course.name}" golf`);
        picked = cands.find((c) => !usedTitles.has(c.title) && matchesCourseStrict(c, course));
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
        added++;
      }
    } catch {
      // skip on transient error
    }

    if ((i + 1) % 30 === 0 || i + 1 === allCourseSlugs.length) {
      save();
      console.log(
        `Progress ${i + 1}/${allCourseSlugs.length} courses · +${added} genuine golf photos · total=${photos.length}`,
      );
    }
  }

  save();
  console.log(`\nDone! Added ${added} verified golf course photos. Total photos: ${photos.length}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
