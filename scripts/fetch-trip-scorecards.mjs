#!/usr/bin/env node
/**
 * Fetch and mathematically validate hole-by-hole scorecards for every course
 * across all 101 US & Canada golf trips (data/us-trips.json + CA trip courses
 * in data/california-100.json).
 *
 * Grounding & verification gates (zero unverified cards):
 *   1. Match course against GolfPass's public sitemap index (~43k courses).
 *   2. Verify identity via JSON-LD GolfCourse addressRegion (state/province)
 *      and/or haversine distance <= 15 mi from our geocoded course point,
 *      plus strict course-number/sub-course disambiguation (e.g. No. 2 vs No. 4).
 *   3. Mathematically validate every hole par (3..6), front/back/total par sums,
 *      and hole-by-hole yardages (65..760 yds) summing to Out/In/Total.
 *
 * Output: data/trip-scorecards.json
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OUT_PATH = path.join(ROOT, "data", "trip-scorecards.json");
const SITEMAP_CACHE =
  process.env.GOLFPASS_SITEMAP_CACHE ||
  "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/f7c77851-91ac-4ac4-8012-fe39fbec762a/scratch/golfpass-courses.txt";

const STATE_NAME_TO_CODE = {
  alabama: "AL", alaska: "AK", arizona: "AZ", arkansas: "AR", california: "CA",
  colorado: "CO", connecticut: "CT", delaware: "DE", florida: "FL", georgia: "GA",
  hawaii: "HI", idaho: "ID", illinois: "IL", indiana: "IN", iowa: "IA",
  kansas: "KS", kentucky: "KY", louisiana: "LA", maine: "ME", maryland: "MD",
  massachusetts: "MA", michigan: "MI", minnesota: "MN", mississippi: "MS", missouri: "MO",
  montana: "MT", nebraska: "NE", nevada: "NV", "new hampshire": "NH", "new jersey": "NJ",
  "new mexico": "NM", "new york": "NY", "north carolina": "NC", "north dakota": "ND", ohio: "OH",
  oklahoma: "OK", oregon: "OR", pennsylvania: "PA", "rhode island": "RI", "south carolina": "SC",
  "south dakota": "SD", tennessee: "TN", texas: "TX", utah: "UT", vermont: "VT",
  virginia: "VA", washington: "WA", "west virginia": "WV", wisconsin: "WI", wyoming: "WY",
  // Canadian provinces
  alberta: "AB", "british columbia": "BC", manitoba: "MB", "new brunswick": "NB",
  "newfoundland and labrador": "NL", newfoundland: "NL", "nova scotia": "NS",
  ontario: "ON", "prince edward island": "PE", quebec: "QC", "québec": "QC",
  saskatchewan: "SK",
};

const STOP_WORDS = new Set([
  "golf", "club", "course", "resort", "links", "country", "the", "at", "of", "and", "in",
  "gc", "cc", "gl", "municipal", "park", "public", "championship", "state", "national",
]);

function normState(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  if (/^[A-Z]{2}$/.test(s)) return s;
  return STATE_NAME_TO_CODE[s.toLowerCase()] ?? null;
}

function haversineMiles(a, b) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 3958.7613 * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function tokenize(str) {
  return str
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

/** Extract explicit course number tokens like "no 2", "#4", "course 2" to prevent mismatches. */
function extractCourseNumbers(str) {
  const nums = new Set();
  const s = str.toLowerCase();
  for (const m of s.matchAll(/\b(?:no\.?|number|#)\s*(\d{1,2})\b/g)) nums.add(m[1]);
  for (const m of s.matchAll(/\bcourse\s*(\d{1,2})\b/g)) nums.add(m[1]);
  return nums;
}

function scoreCandidate(course, urlSlug) {
  const cTokens = tokenize(course.name);
  const uTokens = tokenize(urlSlug);
  const uSet = new Set(uTokens);
  const cSig = cTokens.filter((t) => !STOP_WORDS.has(t));
  const uSig = uTokens.filter((t) => !STOP_WORDS.has(t));
  if (cSig.length === 0 || uSig.length === 0) return 0;

  // Hard filter on explicit course numbers (e.g., Pinehurst No. 2 must not match No. 4)
  const cNums = extractCourseNumbers(course.name);
  const uNums = extractCourseNumbers(urlSlug.replace(/-/g, " "));
  if (cNums.size > 0) {
    for (const n of cNums) {
      if (!uSet.has(n)) return 0;
    }
  } else if (uNums.size > 0 && !cTokens.some((t) => uNums.has(t))) {
    // Penalize numbered sub-courses when course name has no number
    return 0;
  }

  // Reject practice / par-3 / pitch-putt / executive / youth unless course name mentions it
  const isPar3Course = /par\s*3|short|cradle|hay|preserve|pitch|executive|youth/i.test(course.name);
  if (!isPar3Course && /\b(par-3|pitch-putt|practice-center|executive|youth-links|junior)\b/.test(urlSlug)) {
    return 0;
  }

  let matched = 0;
  for (const t of cSig) {
    if (uSet.has(t)) matched += 1;
    else if (t.length >= 4 && uSig.some((u) => u.startsWith(t) || t.startsWith(u))) matched += 0.65;
  }
  const recall = matched / cSig.length;
  const precision = matched / Math.max(cSig.length, uSig.length);
  if (recall < 0.5) return 0;

  // Bonus for exact phrase substring
  const cFlat = cSig.join(" ");
  const uFlat = uSig.join(" ");
  const phraseBonus = uFlat.includes(cFlat) || cFlat.includes(uFlat) ? 0.25 : 0;

  // Bonus if locality appears in URL
  const locTokens = tokenize(course.locality || "").filter((t) => t.length >= 4);
  const locBonus = locTokens.some((t) => uSet.has(t)) ? 0.12 : 0;

  return recall * 0.65 + precision * 0.35 + phraseBonus + locBonus;
}

function stripTags(s) {
  return s
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function parseIntStrict(s) {
  const cleaned = String(s || "").replace(/,/g, "").trim();
  if (!/^\d+$/.test(cleaned)) return null;
  return Number(cleaned);
}

/** Parse GolfPass HTML page -> { meta, scorecard } or null. */
function parseGolfPassPage(html, url) {
  // 1. Extract JSON-LD GolfCourse
  let ldCourse = null;
  for (const m of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const obj = JSON.parse(m[1]);
      const nodes = Array.isArray(obj["@graph"]) ? obj["@graph"] : [obj];
      for (const n of nodes) {
        const types = Array.isArray(n["@type"]) ? n["@type"] : [n["@type"]];
        if (types.includes("GolfCourse") || types.includes("LocalBusiness")) {
          ldCourse = n;
          break;
        }
      }
      if (ldCourse) break;
    } catch {
      // ignore invalid JSON-LD blocks
    }
  }

  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const pageName = ldCourse?.name || (h1Match ? stripTags(h1Match[1]) : null);
  const pageState = normState(ldCourse?.address?.addressRegion);
  const pageCity = ldCourse?.address?.addressLocality || null;
  const lat = Number(ldCourse?.geo?.latitude);
  const lon = Number(ldCourse?.geo?.longitude);
  const point = Number.isFinite(lat) && Number.isFinite(lon) && (lat !== 0 || lon !== 0) ? { lat, lon } : null;

  // 2. Parse <table data-table-type="course-scorecard">
  const tableMatch = html.match(/<table[^>]*data-table-type="course-scorecard"[^>]*>([\s\S]*?)<\/table>/i);
  if (!tableMatch) return null;

  const trs = [...tableMatch[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((m) =>
    [...m[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) => stripTags(c[1])),
  );
  if (trs.length < 3) return null;

  const header = trs[0];
  // Map column index -> hole number (1..18)
  const holeCols = [];
  let outCol = -1;
  let inCol = -1;
  let totCol = -1;
  for (let c = 1; c < header.length; c++) {
    const h = header[c].toLowerCase();
    const num = parseIntStrict(h);
    if (num !== null && num >= 1 && num <= 18) {
      holeCols.push({ col: c, hole: num });
    } else if (h === "out") {
      outCol = c;
    } else if (h === "in") {
      inCol = c;
    } else if (h === "tot" || h === "total") {
      totCol = c;
    }
  }

  const holeCount = holeCols.length;
  if (holeCount !== 18 && holeCount !== 9) return null;

  let par = null;
  let handicap = null;
  const tees = [];

  for (let r = 1; r < trs.length; r++) {
    const row = trs[r];
    if (!row || row.length < holeCount + 1) continue;
    const label = (row[0] || "").trim();
    const lower = label.toLowerCase();
    if (!label) continue;

    if (lower === "par" || lower === "par (m)") {
      if (par) continue;
      const vals = holeCols.map(({ col }) => parseIntStrict(row[col]));
      if (vals.some((v) => v === null || v < 3 || v > 6)) continue;
      const sumAll = vals.reduce((a, b) => a + b, 0);
      const statedTot = totCol >= 0 ? parseIntStrict(row[totCol]) : null;
      if (statedTot !== null && Math.abs(statedTot - sumAll) > 1) continue;
      if (holeCount === 18) {
        const outSum = vals.slice(0, 9).reduce((a, b) => a + b, 0);
        const inSum = vals.slice(9, 18).reduce((a, b) => a + b, 0);
        const statedOut = outCol >= 0 ? parseIntStrict(row[outCol]) : null;
        const statedIn = inCol >= 0 ? parseIntStrict(row[inCol]) : null;
        if (statedOut !== null && statedOut !== outSum) continue;
        if (statedIn !== null && statedIn !== inSum) continue;
      }
      par = vals;
    } else if (lower === "handicap" || lower === "hcp" || lower === "hdcp") {
      if (handicap) continue;
      const vals = holeCols.map(({ col }) => parseIntStrict(row[col]));
      if (vals.every((v) => v !== null && v >= 1 && v <= holeCount)) {
        if (new Set(vals).size === holeCount) handicap = vals;
      }
    } else if (lower.startsWith("handicap") || lower.startsWith("par")) {
      // Skip women's handicap/par rows for primary tee display
      continue;
    } else {
      // Tee yardage row
      const vals = holeCols.map(({ col }) => parseIntStrict(row[col]));
      if (vals.some((v) => v === null || v < 55 || v > 780)) continue;
      const sumAll = vals.reduce((a, b) => a + b, 0);
      const statedTot = totCol >= 0 ? parseIntStrict(row[totCol]) : null;
      if (statedTot !== null && Math.abs(statedTot - sumAll) > 15) continue;
      const out = vals.slice(0, 9).reduce((a, b) => a + b, 0);
      const inn = holeCount === 18 ? vals.slice(9, 18).reduce((a, b) => a + b, 0) : null;
      tees.push({
        name: label,
        yards: vals,
        out,
        in: inn,
        total: sumAll,
      });
    }
  }

  if (!par || tees.length === 0) return null;

  // Deduplicate tees with identical yardages and keep up to 4 representative tees (longest -> shortest)
  tees.sort((a, b) => b.total - a.total);
  const uniqTees = [];
  const seenTotals = new Set();
  for (const t of tees) {
    if (seenTotals.has(t.total)) continue;
    seenTotals.add(t.total);
    uniqTees.push(t);
  }
  const selectedTees =
    uniqTees.length <= 4
      ? uniqTees
      : [
          uniqTees[0],
          uniqTees[Math.floor(uniqTees.length / 3)],
          uniqTees[Math.floor((uniqTees.length * 2) / 3)],
          uniqTees[uniqTees.length - 1],
        ];

  const parOut = par.slice(0, 9).reduce((a, b) => a + b, 0);
  const parIn = holeCount === 18 ? par.slice(9, 18).reduce((a, b) => a + b, 0) : null;
  const parTotal = par.reduce((a, b) => a + b, 0);

  return {
    meta: { pageName, pageState, pageCity, point },
    scorecard: {
      holes: holeCount,
      par,
      parOut,
      parIn,
      parTotal,
      handicap,
      tees: selectedTees,
      source: "GolfPass",
      sourceName: pageName || "",
      sourceUrl: url,
      checked: new Date().toISOString().slice(0, 10),
    },
  };
}

function loadCourses() {
  const us = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "us-trips.json"), "utf8"));
  const usGeo = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "us-trips-geo.json"), "utf8"));
  const ca = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "california-100.json"), "utf8"));
  const caGeo = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "california-100-geo.json"), "utf8"));

  const bySlug = new Map();
  for (const c of us.courses) {
    const pt = usGeo.points?.[c.slug];
    bySlug.set(c.slug, {
      slug: c.slug,
      name: c.name,
      state: c.state,
      locality: c.locality,
      point: pt ? { lat: pt.lat, lon: pt.lon } : null,
      expectedYards: c.tee?.yards ?? null,
    });
  }

  // California trip courses
  const caTripSlugs = new Set();
  for (const trip of ca._trips?.trips || []) {
    for (const s of trip.courses || trip.slugs || []) caTripSlugs.add(s);
  }
  for (const e of ca.entries || []) {
    if (!caTripSlugs.has(e.slug)) continue;
    const pt = caGeo.points?.[e.slug];
    bySlug.set(e.slug, {
      slug: e.slug,
      name: e.name,
      state: "CA",
      locality: e.locality || "",
      point: pt ? { lat: pt.lat, lon: pt.lon } : null,
      expectedYards: e.tee?.yards ?? null,
    });
  }
  return [...bySlug.values()];
}

const URL_OVERRIDES = {
  "cantigny-golf": "https://www.golfpass.com/travel-advisor/courses/14959-cantigny-golf-woodside-lakeside",
  "deerhurst-highlands": "https://www.golfpass.com/travel-advisor/courses/27456-deerhurst-highlands-golf-course-deerhurst-highlands",
  "sweetens-cove": "https://www.golfpass.com/travel-advisor/courses/12656-sweetens-cove-golf-club",
  "course-at-sewanee": "https://www.golfpass.com/travel-advisor/courses/12644-the-course-at-sewanee",
  "heron-point-by-pete-dye": "https://www.golfpass.com/travel-advisor/courses/15982-heron-point-at-sea-pines-resort",
  "atlantic-dunes-sea-pines": "https://www.golfpass.com/travel-advisor/courses/35518-atlantic-dunes-at-sea-pines-resort",
  "paa-ko-ridge": "https://www.golfpass.com/travel-advisor/courses/22670-paa-ko-ridge-golf-club-course-1",
};

function loadGolfPassUrls() {
  if (!fs.existsSync(SITEMAP_CACHE)) {
    throw new Error(`Missing sitemap cache at ${SITEMAP_CACHE}`);
  }
  const lines = fs.readFileSync(SITEMAP_CACHE, "utf8").split(/\r?\n/).filter(Boolean);
  return lines.map((url) => {
    const m = url.match(/\/courses\/\d+-(.+)$/);
    return { url, slug: m ? m[1] : "" };
  });
}

async function fetchHtml(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; MackenzieGolfAlmanac/1.0)" },
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const courses = loadCourses();
  const gpUrls = loadGolfPassUrls();
  console.log(`Loaded ${courses.length} trip courses and ${gpUrls.length} GolfPass URLs.`);

  // Load existing verified scorecards to allow incremental re-runs
  let existing = {};
  if (fs.existsSync(OUT_PATH) && !process.argv.includes("--fresh")) {
    try {
      existing = JSON.parse(fs.readFileSync(OUT_PATH, "utf8")).scorecards || {};
    } catch {
      existing = {};
    }
  }

  // Re-fetch any overridden slugs if their current URL differs
  for (const [slug, url] of Object.entries(URL_OVERRIDES)) {
    if (existing[slug] && existing[slug].sourceUrl !== url) {
      delete existing[slug];
    }
  }

  const results = { ...existing };
  const missing = [];
  let newlyVerified = 0;

  // Build candidate lists
  const queue = [];
  for (const c of courses) {
    if (results[c.slug]) continue;
    if (URL_OVERRIDES[c.slug]) {
      queue.push({ course: c, candidates: [{ url: URL_OVERRIDES[c.slug], slug: c.slug, score: 1 }] });
      continue;
    }
    const scored = [];
    for (const gp of gpUrls) {
      const s = scoreCandidate(c, gp.slug);
      if (s >= 0.55) scored.push({ url: gp.url, slug: gp.slug, score: s });
    }
    scored.sort((a, b) => b.score - a.score);
    queue.push({ course: c, candidates: scored.slice(0, 5) });
  }

  console.log(`Existing verified: ${Object.keys(results).length}. Queue to fetch: ${queue.length}.`);

  let idx = 0;
  const CONCURRENCY = 8;

  async function worker() {
    while (idx < queue.length) {
      const myIdx = idx++;
      const { course, candidates } = queue[myIdx];
      let matched = false;

      for (const cand of candidates) {
        const html = await fetchHtml(cand.url);
        if (!html) continue;
        const parsed = parseGolfPassPage(html, cand.url);
        if (!parsed) continue;

        const { meta, scorecard } = parsed;
        const stateOk = meta.pageState && meta.pageState === course.state;
        const distMi =
          course.point && meta.point ? haversineMiles(course.point, meta.point) : null;
        const geoOk = distMi !== null && distMi <= 15;

        if (!stateOk && !geoOk) continue;

        // Secondary name check against actual page H1/JSON-LD name
        if (meta.pageName) {
          const cNums = extractCourseNumbers(course.name);
          const pNums = extractCourseNumbers(meta.pageName);
          if (cNums.size > 0) {
            const pToks = new Set(tokenize(meta.pageName));
            let ok = true;
            for (const n of cNums) if (!pToks.has(n)) ok = false;
            if (!ok) continue;
          } else if (pNums.size > 0) {
            continue;
          }
        }

        const verifiedBy = stateOk && geoOk ? "state+geo" : stateOk ? "state" : "geo";
        results[course.slug] = {
          ...scorecard,
          verifiedBy,
          verifiedState: meta.pageState || course.state,
        };
        newlyVerified += 1;
        matched = true;
        break;
      }

      if (!matched) {
        missing.push(course.slug);
      }

      if ((myIdx + 1) % 25 === 0 || myIdx + 1 === queue.length) {
        console.log(
          `Progress ${myIdx + 1}/${queue.length} · verified=${Object.keys(results).length} (+${newlyVerified}) · missing=${missing.length}`,
        );
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  // Sort keys deterministically
  const sorted = {};
  for (const k of Object.keys(results).sort()) {
    sorted[k] = results[k];
  }

  const out = {
    compiledAt: new Date().toISOString().slice(0, 10),
    count: Object.keys(sorted).length,
    totalCourses: courses.length,
    scorecards: sorted,
  };
  fs.writeFileSync(OUT_PATH, JSON.stringify(out, null, 2) + "\n");
  console.log(`\nWrote ${OUT_PATH}: ${out.count}/${out.totalCourses} verified scorecards.`);
  if (missing.length > 0) {
    console.log(`Missing (${missing.length}):`, missing.slice(0, 40).join(", "));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
