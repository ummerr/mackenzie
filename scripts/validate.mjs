#!/usr/bin/env node
/**
 * Assert the invariants and print a coverage table. Writes nothing.
 *
 * Run: npm run validate
 *
 * Pattern borrowed from archetypes-audit/scripts/validate-data.js: walk the
 * data, count errors, exit non-zero if any. The difference here is that most
 * of what we want to know is not "is it broken" but "how much of it is real" —
 * so coverage is a first-class output, not a footnote.
 *
 * Errors fail the build. Warnings are things a human should look at.
 */

import { readFileSync, existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { slugify } from "./rounds-to-spine.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA = resolve(__dirname, "../data");
const PUB = resolve(__dirname, "../public/data");
const readJson = (n, fb) => {
  const p = resolve(DATA, n);
  return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : fb;
};

const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);

// --- benchmarks contract -----------------------------------------------------
// The only file allowed to hold a number about other golfers. Every entry
// carries a source URL, the population it was measured on, and the
// provider's definition of the metric (DECISIONS.md 2026-09-29). Checked
// before the courses artifact so a fresh checkout still gets the verdict.

const BENCH_KEYS = ["id", "metric", "band", "value", "unit", "definition", "population", "source", "sourceTitle", "checked", "verified", "confidence"];
const benchFile = readJson("benchmarks.json", { benchmarks: [] });
const benchIds = new Set();
let benchUnverified = 0;
for (const b of benchFile.benchmarks ?? []) {
  const tag = `benchmarks[${b?.id ?? "?"}]`;
  if (typeof b !== "object" || b === null) { err(`${tag} is not an object`); continue; }
  for (const k of BENCH_KEYS) if (!(k in b)) err(`${tag} is missing "${k}"`);
  if (benchIds.has(b.id)) err(`${tag} duplicate id`);
  benchIds.add(b.id);
  if (typeof b.source !== "string" || !/^https?:\/\//.test(b.source)) err(`${tag} source is not a URL`);
  if (!b.population) err(`${tag} has no population`);
  if (!b.definition) err(`${tag} has no definition`);
  if (!Number.isFinite(b.value)) err(`${tag} value is not a number`);
  if (!["high", "medium", "low"].includes(b.confidence)) err(`${tag} confidence "${b.confidence}" is not high|medium|low`);
  if (!b.verified) benchUnverified++;
}
console.log(`\n  benchmarks ${benchIds.size} · unverified ${benchUnverified}`);

// --- the scout notes contract -----------------------------------------------
// One sourced file per course under data/scout/ (DECISIONS.md 2026-10-13):
// the scorecard, and one read per hole whose every claim names a source.
// Numbers about the hole itself (carries, depths, tee positions) are not
// allowed here — lib/scout.ts computes them from the OSM plan.

const SCOUT_DIR = resolve(DATA, "scout");
const SCOUT_PINS = new Set(["front-left", "front-centre", "front-right", "middle-left", "middle-centre", "middle-right", "back-left", "back-centre", "back-right"]);
let scoutCourses = 0;
let scoutHoles = 0;
if (existsSync(SCOUT_DIR)) {
  const spineFacilities = readJson("facilities.json", { facilities: [] }).facilities;
  const facilityBySlug = new Map(spineFacilities.map((f) => [f.slug, f]));
  const layoutSlugs = new Set(readJson("layouts.json", { layouts: [] }).layouts.map((l) => l.slug));
  for (const file of readdirSync(SCOUT_DIR).filter((n) => n.endsWith(".json")).sort()) {
    const tag = `scout/${file}`;
    const c = JSON.parse(readFileSync(resolve(SCOUT_DIR, file), "utf8"));
    scoutCourses++;
    const f = facilityBySlug.get(c.facilitySlug);
    if (!f) err(`${tag} facilitySlug "${c.facilitySlug}" is not in facilities.json`);
    else if (c.grintName !== f.grintName) err(`${tag} grintName "${c.grintName}" is not the facility's "${f.grintName}"`);
    if (!layoutSlugs.has(c.layoutSlug)) err(`${tag} layoutSlug "${c.layoutSlug}" is not in layouts.json`);
    if (file !== `${c.facilitySlug}.json`) err(`${tag} is not named after its facilitySlug`);
    if (!existsSync(resolve(PUB, "holes", `${c.facilitySlug}.geojson`))) warn(`${tag} has no hole plan in public/data/holes — run pnpm data:holes`);
    const sources = c.sources ?? {};
    for (const [k, src] of Object.entries(sources)) {
      if (!src?.title) err(`${tag} sources.${k} has no title`);
      if (src?.url !== null && !/^https?:\/\//.test(src?.url ?? "")) err(`${tag} sources.${k} url is not a URL or null`);
      if (src?.url === null && !src?.note) err(`${tag} sources.${k} has no URL and no note saying why`);
    }
    const par = (c.holes ?? []).reduce((a, h) => a + (h.par ?? 0), 0);
    if (!Array.isArray(c.holes) || c.holes.length !== 18) err(`${tag} has ${c.holes?.length ?? 0} holes, not 18`);
    for (const t of c.tees ?? []) {
      if (!Array.isArray(t.yards) || t.yards.length !== 18) err(`${tag} tee ${t.name} has ${t.yards?.length ?? 0} yardages`);
      if (!Number.isFinite(t.rating) || !Number.isFinite(t.slope)) err(`${tag} tee ${t.name} has no rating/slope`);
      if (t.slope < 55 || t.slope > 155) err(`${tag} tee ${t.name} slope ${t.slope} is outside 55..155`);
    }
    if (par && par !== 72 && par !== 71 && par !== 70) warn(`${tag} par totals ${par}`);
    const hcps = new Set();
    for (const h of c.holes ?? []) {
      const ht = `${tag} hole ${h.number}`;
      scoutHoles++;
      if (hcps.has(h.hcp)) err(`${ht} repeats stroke index ${h.hcp}`);
      hcps.add(h.hcp);
      const needSource = [["tee", h.tee], ["green", h.green], ["target", h.target], ...(h.hazards ?? []).map((z, i) => [`hazards[${i}]`, z])];
      for (const [name, o] of needSource) {
        if (!o || typeof o !== "object") { err(`${ht} ${name} is missing`); continue; }
        if (!(o.source in sources)) err(`${ht} ${name}.source "${o.source}" is not in sources`);
      }
      for (const p of h.suckerPins ?? []) if (!SCOUT_PINS.has(p)) err(`${ht} suckerPin "${p}" is not a pin position`);
      // No typed distances: a yardage in a note is a number the map cannot check.
      for (const txt of [h.tee?.why, h.green?.note, h.target?.text]) {
        if (typeof txt === "string" && /\b\d{2,3}\s?(yd|yards)\b/i.test(txt)) err(`${ht} types a distance ("${txt.match(/\b\d{2,3}\s?(yd|yards)\b/i)[0]}") — distances are computed from the plan`);
      }
    }
  }
}
console.log(`  scout ${scoutCourses} course${scoutCourses === 1 ? "" : "s"} · ${scoutHoles} holes`);

// --- the California 100 contract ---------------------------------------------
// The to-play list (DECISIONS.md 2026-10-06): one compilation of published
// rankings, checked row by row. The join to the spine is explicit — an entry
// names a facility (and layout) or names nothing, and an entry that LOOKS
// like a spine facility while naming nothing must say why. Checked here
// against the spine files directly so a fresh checkout gets the verdict
// before `data:build` has run.

const CA_ENTRY_KEYS = ["rank", "slug", "name", "locality", "region", "area", "architect", "tee", "fee", "access", "status", "rankings", "value", "valueNote", "tags", "housing", "drive", "amar", "facilitySlug", "layoutSlug", "joinNote", "provenance"];
const CA_AMAR = ["architecture", "scenery", "conditioning", "walkability", "value", "difficulty", "access", "prestige", "worthDrive"];
const CA_RANKING_KEYS = ["golfweekCA", "golfweekUS", "golfDigestScore", "golfDigestCA", "golfDigestPublic", "golfYCP"];
const CA_CHECKS = ["rankings", "golfDigest", "tee", "fee", "architect"];
const CA_VALUE = /^[A-D](\+\+|\+|-)?$/;
const CA_DATE = /^\d{4}-\d{2}-\d{2}$/;
const CA_URL = /^https?:\/\//;
const numOrNull = (x) => x === null || Number.isFinite(x);
const strOrNull = (x) => x === null || typeof x === "string";

const caFile = readJson("california-100.json", null);
let caStats = null;
if (caFile) {
  const spineFacilities = readJson("facilities.json", { facilities: [] }).facilities;
  const spineBySlug = new Map(spineFacilities.map((f) => [f.slug, f]));
  const spineLayoutSlugs = new Set(readJson("layouts.json", { layouts: [] }).layouts.map((l) => l.slug));
  const sources = caFile._sources ?? {};
  const accessCodes = new Set(Object.keys(caFile._access ?? {}));
  const areaCodes = new Set(Object.keys(caFile._areas ?? {}));
  const tagCodes = new Set(Object.keys(caFile._tags ?? {}));
  const housingCodes = new Set(Object.keys(caFile._housing ?? {}));
  const entries = Array.isArray(caFile.entries) ? caFile.entries : [];

  /* The index's arithmetic, re-done: the score must be the weighted mean of
     its components times ten (to the rounding the paste carries), and the
     Amar rank must be the competition rank the scores imply. */
  const amarW = caFile._amar?.weights ?? null;
  if (!amarW) err("california-100 has no _amar.weights");
  else {
    for (const k of CA_AMAR) if (!Number.isFinite(amarW[k])) err(`california-100._amar.weights is missing ${k}`);
    const wsum = CA_AMAR.reduce((a, k) => a + (amarW[k] ?? 0), 0);
    if (Math.abs(wsum - 1) > 0.001) err(`california-100._amar.weights sum to ${wsum}, not 1`);
  }
  const amarScores = entries.map((e) => e?.amar?.score).filter(Number.isFinite);
  const tiers = new Set(caFile._amar?.tiers ?? []);

  for (const [key, src] of Object.entries(sources)) {
    const tag = `california-100._sources[${key}]`;
    if (!src.title) err(`${tag} has no title`);
    if (src.url === null) {
      if (!src.note) err(`${tag} has neither a URL nor a note saying why`);
    } else if (!CA_URL.test(src.url)) err(`${tag} url is not a URL`);
    if (!Array.isArray(src.fields) || !src.fields.length) err(`${tag} names no fields`);
    for (const f of src.fields ?? []) {
      const head = f.split(".")[0];
      if (!CA_ENTRY_KEYS.includes(head)) err(`${tag} field "${f}" is not an entry key`);
    }
    if (src.verified && !CA_URL.test(src.url ?? "")) err(`${tag} is verified without a URL`);
  }

  if (entries.length !== 100) err(`california-100 has ${entries.length} entries, not 100`);
  const ranks = new Set(), caSlugs = new Set(), joins = new Set();
  let caVerified = 0, caChecks = 0, caLinked = 0;

  /* The join-completeness gate. The first two non-generic tokens of the name
     (before any " — " or "(") must not sit inside a California facility's slug
     or aliases unless the entry either names that facility or carries a
     joinNote. Candidates are suggestions for a human, never a join. */
  const GENERIC = new Set(["golf", "course", "club", "links", "resort", "country", "the", "inn", "spa", "and", "at", "municipal", "gc", "cc"]);
  const tokensOf = (s) => slugify(s).split("-").filter((t) => t && !GENERIC.has(t));
  const contains = (hay, needle) => {
    if (!needle.length || needle.length > hay.length) return false;
    for (let i = 0; i + needle.length <= hay.length; i++) {
      if (needle.every((t, j) => hay[i + j] === t)) return true;
    }
    return false;
  };
  const caFacilities = spineFacilities.filter((f) => f.region === "CA" || f.region === null);
  const candidatesFor = (name) => {
    const head = name.split(/\s+[—–-]\s+|\s*\(/)[0];
    const toks = tokensOf(head);
    const key = toks.slice(0, 2);
    if (key.length === 1 && key[0].length < 8) return [];
    if (!key.length) return [];
    return caFacilities
      .filter((f) => contains(f.slug.split("-"), key) || (f.aliases ?? []).some((a) => contains(slugify(a).split("-"), key)))
      .map((f) => f.slug);
  };

  for (const e of entries) {
    const tag = `california-100[${e?.rank ?? "?"} ${e?.slug ?? "?"}]`;
    if (typeof e !== "object" || e === null) { err(`${tag} is not an object`); continue; }
    for (const k of CA_ENTRY_KEYS) if (!(k in e)) err(`${tag} is missing "${k}"`);
    if (!Number.isInteger(e.rank) || e.rank < 1 || e.rank > 100) err(`${tag} rank is not 1..100`);
    if (ranks.has(e.rank)) err(`${tag} duplicate rank`);
    ranks.add(e.rank);
    if (typeof e.slug !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.slug)) err(`${tag} slug is not kebab-case`);
    if (caSlugs.has(e.slug)) err(`${tag} duplicate slug`);
    caSlugs.add(e.slug);
    if (!e.name) err(`${tag} has no name`);
    if (!e.locality) err(`${tag} has no locality`);
    if (!areaCodes.has(e.area)) err(`${tag} area "${e.area}" is not in _areas`);
    if (typeof e.region !== "string" || !e.region) err(`${tag} has no region`);
    if (!strOrNull(e.architect)) err(`${tag} architect is not a string or null`);
    const t = e.tee ?? {};
    for (const k of ["yards", "slope", "rating"]) if (!numOrNull(t[k])) err(`${tag} tee.${k} is not a number or null`);
    if (t.slope !== null && t.slope !== undefined && (t.slope < 55 || t.slope > 155)) err(`${tag} slope ${t.slope} is outside 55..155`);
    const fee = e.fee ?? {};
    if (!numOrNull(fee.low) || !numOrNull(fee.high)) err(`${tag} fee is not {low, high} numbers or null`);
    if (fee.low !== null && fee.high !== null && fee.low > fee.high) err(`${tag} fee.low > fee.high`);
    if (!Array.isArray(e.access) || !e.access.length) err(`${tag} has no access code`);
    for (const a of e.access ?? []) if (!accessCodes.has(a)) err(`${tag} access "${a}" is not in _access`);
    if (!["open", "closed"].includes(e.status)) err(`${tag} status "${e.status}" is not open|closed`);
    for (const k of CA_RANKING_KEYS) if (!numOrNull(e.rankings?.[k])) err(`${tag} rankings.${k} is not a number or null`);
    if (e.value !== null && !CA_VALUE.test(e.value)) err(`${tag} value "${e.value}" is not a grade`);
    for (const tg of e.tags ?? []) if (!tagCodes.has(tg)) err(`${tag} tag "${tg}" is not in _tags`);
    if (!housingCodes.has(e.housing)) err(`${tag} housing "${e.housing}" is not in _housing`);
    if (typeof e.drive?.label !== "string" || !Number.isInteger(e.drive?.minutes) || e.drive.minutes < 0) err(`${tag} drive is not {label, minutes}`);

    // the index's own scoring
    const a = e.amar;
    if (!a || typeof a !== "object") err(`${tag} has no amar block`);
    else {
      if (!Number.isInteger(a.rank) || a.rank < 1 || a.rank > 100) err(`${tag} amar.rank is not 1..100`);
      if (!tiers.has(a.tier)) err(`${tag} amar.tier "${a.tier}" is not in _amar.tiers`);
      if (!Number.isFinite(a.score) || a.score < 0 || a.score > 100) err(`${tag} amar.score is not 0..100`);
      for (const k of CA_AMAR) {
        const v = a.components?.[k];
        if (!Number.isFinite(v) || v < 0 || v > 10) err(`${tag} amar.components.${k} is not 0..10`);
      }
      if (amarW && Number.isFinite(a.score)) {
        const calc = 10 * CA_AMAR.reduce((acc, k) => acc + (a.components?.[k] ?? 0) * amarW[k], 0);
        if (Math.abs(calc - a.score) > 0.35) err(`${tag} amar.score ${a.score} is not its components weighted (${calc.toFixed(1)})`);
        const implied = 1 + amarScores.filter((x) => x > a.score).length;
        if (implied !== a.rank) err(`${tag} amar.rank ${a.rank} but the scores imply ${implied}`);
      }
    }

    // the join
    if (e.facilitySlug !== null) {
      caLinked++;
      const f = spineBySlug.get(e.facilitySlug);
      if (!f) err(`${tag} facilitySlug "${e.facilitySlug}" is not in facilities.json`);
      else {
        if (e.layoutSlug !== null) {
          if (!e.layoutSlug.startsWith(`${e.facilitySlug}--`)) err(`${tag} layoutSlug does not belong to its facility`);
          if (!spineLayoutSlugs.has(e.layoutSlug) && !e.joinNote) err(`${tag} layoutSlug is not in the spine and there is no joinNote saying so`);
        } else if ((f.layoutSlugs ?? []).length > 1) {
          err(`${tag} names a facility with ${f.layoutSlugs.length} layouts and no layoutSlug — ambiguous`);
        }
      }
      const joinKey = `${e.facilitySlug}|${e.layoutSlug ?? ""}`;
      if (joins.has(joinKey)) err(`${tag} joins the same spine course as another entry`);
      joins.add(joinKey);
    } else {
      if (e.layoutSlug !== null) err(`${tag} has a layoutSlug but no facilitySlug`);
      const cands = candidatesFor(e.name ?? "");
      if (cands.length && !e.joinNote) err(`${tag} looks like ${cands.join(", ")} but names no facility and has no joinNote`);
    }

    // provenance
    const p = e.provenance ?? {};
    if (!["high", "medium", "low"].includes(p.confidence)) err(`${tag} confidence "${p.confidence}" is not high|medium|low`);
    if (!CA_DATE.test(p.checked ?? "")) err(`${tag} provenance.checked is not an ISO date`);
    if (typeof p.verified !== "boolean") err(`${tag} provenance.verified is not a boolean`);
    let allChecked = true;
    for (const g of CA_CHECKS) {
      const c = p.checks?.[g];
      if (!c || typeof c.verified !== "boolean") { err(`${tag} checks.${g} is missing`); allChecked = false; continue; }
      if (c.verified) {
        caChecks++;
        if (!c.source || !(CA_URL.test(c.source) || c.source in sources)) err(`${tag} checks.${g} is verified without a source`);
      } else allChecked = false;
    }
    if (p.verified !== allChecked) err(`${tag} provenance.verified disagrees with its checks`);
    if (p.verified) caVerified++;
  }
  /* The weekends. An itinerary is an opinion, so no check applies — but every
     slug it names must be one of the hundred and open, each trip holds two or
     three, and the shape is whole, because the page prints it as written. */
  const trips = Array.isArray(caFile._trips?.trips) ? caFile._trips.trips : [];
  const tripSlugs = new Set();
  for (const t of trips) {
    const tag = `california-100._trips[${t?.slug ?? "?"}]`;
    if (typeof t !== "object" || t === null) { err(`${tag} is not an object`); continue; }
    if (typeof t.slug !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(t.slug)) err(`${tag} slug is not kebab-case`);
    if (tripSlugs.has(t.slug)) err(`${tag} duplicate slug`);
    tripSlugs.add(t.slug);
    for (const k of ["title", "tagline", "when", "base", "story"]) if (typeof t[k] !== "string" || !t[k]) err(`${tag} has no ${k}`);
    if (!Number.isInteger(t.nights) || t.nights < 1 || t.nights > 7) err(`${tag} nights is not 1..7`);
    const a = t.airport ?? {};
    if (!/^[A-Z]{3}$/.test(a.code ?? "")) err(`${tag} airport.code is not an IATA code`);
    if (!a.name || typeof a.drive !== "string" || !strOrNull(a.note)) err(`${tag} airport needs name, drive and note (or null)`);
    if (!Array.isArray(t.courses) || t.courses.length < 2 || t.courses.length > 3) err(`${tag} does not name 2–3 courses`);
    const seen = new Set();
    for (const c of t.courses ?? []) {
      if (seen.has(c)) err(`${tag} names ${c} twice`);
      seen.add(c);
      const e = entries.find((x) => x?.slug === c);
      if (!e) err(`${tag} names "${c}", which is not one of the hundred`);
      else if (e.status !== "open") err(`${tag} names ${c}, which is closed`);
    }
    if (!Array.isArray(t.days) || !t.days.every((d) => typeof d === "string" && d)) err(`${tag} days is not a list of strings`);
    else if (t.days.length && t.days.length !== t.nights + 1) err(`${tag} has ${t.days.length} days for ${t.nights} nights`);
  }
  /* The points. A trip's map is drawn from data/california-100-geo.json;
     every course a trip names and every airport it flies into must resolve
     to a real point, or the page would draw a map with a pin missing. A
     town centroid standing in for a course is a warning, not an error — the
     page says so beside the picture. */
  const geo = readJson("california-100-geo.json", null);
  if (trips.length && !geo) err("california-100 has trips but no california-100-geo.json — run `pnpm data:geocode:ca`");
  if (geo) {
    for (const t of trips) {
      const tag = `california-100._trips[${t?.slug ?? "?"}]`;
      const a = geo.airports?.[t?.airport?.code];
      if (!a || a.lat == null) err(`${tag} airport ${t?.airport?.code} has no point in california-100-geo.json`);
      for (const c of t?.courses ?? []) {
        const p = geo.points?.[c];
        if (!p || p.lat == null) err(`${tag} course ${c} has no point in california-100-geo.json`);
        else if (p.precision === "city_centroid") warn(`${tag} course ${c} is drawn at its town, not the course`);
      }
    }
    for (const [slug, p] of Object.entries(geo.points ?? {})) {
      if (!entries.some((e) => e?.slug === slug)) err(`california-100-geo points[${slug}] is not one of the hundred`);
      if (p.lat != null && (p.lat < 32 || p.lat > 42.5 || p.lon < -125 || p.lon > -114)) err(`california-100-geo points[${slug}] is outside California`);
    }
  }
  /* The photographs. Every one is a licence obligation: the file must exist,
     the licence must be one the file lists (all allow reuse with credit),
     the author must be named, the Commons page linked, the subject must be
     a trip or a course of the hundred, and each trip has exactly one hero,
     because the unfurl card is drawn from it. */
  const photos = readJson("california-100-photos.json", null);
  let caPhotos = 0;
  if (photos) {
    const licenses = photos.licenses ?? {};
    const heroes = {};
    for (const ph of photos.photos ?? []) {
      const tag = `california-100-photos[${ph?.file ?? "?"}]`;
      if (!ph?.file || !existsSync(resolve(PUB, "..", "california", "photos", ph.file))) { err(`${tag} file is missing from public/california/photos`); continue; }
      caPhotos++;
      if (!(ph.source?.license in licenses)) err(`${tag} licence "${ph.source?.license}" is not in the file's licences`);
      if (!ph.source?.author) err(`${tag} names no author`);
      if (!CA_URL.test(ph.source?.page ?? "")) err(`${tag} has no Commons page URL`);
      if (!ph.caption) err(`${tag} has no caption`);
      if (ph.of?.kind === "course") {
        if (!entries.some((e) => e?.slug === ph.of.slug)) err(`${tag} is of course "${ph.of?.slug}", not one of the hundred`);
      } else if (ph.of?.kind === "trip") {
        if (!trips.some((t) => t?.slug === ph.of.slug)) err(`${tag} is of trip "${ph.of?.slug}", which does not exist`);
        if (ph.role === "hero") heroes[ph.of.slug] = (heroes[ph.of.slug] ?? 0) + 1;
      } else err(`${tag} of.kind is not trip|course`);
    }
    for (const t of trips) if ((heroes[t.slug] ?? 0) !== 1) err(`california-100._trips[${t.slug}] has ${heroes[t.slug] ?? 0} hero photos, not 1`);
  } else if (trips.length) warn("california-100 has trips but no california-100-photos.json — the pages go without pictures");
  caStats = { entries: entries.length, linked: caLinked, verified: caVerified, checks: caChecks, trips: trips.length, photos: caPhotos };
  console.log(`  california-100 ${entries.length} · linked ${caLinked} · verified ${caVerified}/100 · checks ${caChecks}/${entries.length * CA_CHECKS.length} · trips ${trips.length} · photos ${caPhotos}`);
}

// --- the 50-state US trips contract ------------------------------------------
// Extends California's 9 trips to all 49 other states in data/us-trips.json,
// with geocoded coordinates in data/us-trips-geo.json and open-licensed
// Wikimedia Commons hero photos in data/us-trips-photos.json.

const US_STATE_BBOX = {
  AL: [-88.5, 30.1, -84.8, 35.1], AK: [-179.5, 51.0, -129.5, 71.6], AZ: [-114.9, 31.3, -109.0, 37.1],
  AR: [-94.7, 33.0, -89.6, 36.6], CA: [-124.6, 32.4, -114.1, 42.1], CO: [-109.1, 36.9, -102.0, 41.1],
  CT: [-73.8, 40.9, -71.7, 42.1], DE: [-75.8, 38.4, -75.0, 39.9], FL: [-87.7, 24.4, -79.9, 31.1],
  GA: [-85.7, 30.3, -80.8, 35.1], HI: [-160.5, 18.8, -154.7, 22.3], ID: [-117.3, 41.9, -111.0, 49.1],
  IL: [-91.6, 36.9, -87.4, 42.6], IN: [-88.2, 37.7, -84.7, 41.8], IA: [-96.7, 40.3, -90.1, 43.6],
  KS: [-102.1, 36.9, -94.5, 40.1], KY: [-89.6, 36.4, -81.9, 39.2], LA: [-94.1, 28.9, -88.8, 33.1],
  ME: [-71.2, 42.9, -66.8, 47.6], MD: [-79.6, 37.9, -75.0, 39.8], MA: [-73.6, 41.2, -69.8, 42.9],
  MI: [-90.5, 41.6, -82.1, 48.3], MN: [-97.3, 43.4, -89.4, 49.4], MS: [-91.7, 30.1, -88.0, 35.1],
  MO: [-95.8, 35.9, -89.0, 40.7], MT: [-116.1, 44.3, -104.0, 49.1], NE: [-104.1, 39.9, -95.2, 43.1],
  NV: [-120.1, 34.9, -114.0, 42.1], NH: [-72.6, 42.6, -70.6, 45.4], NJ: [-75.6, 38.9, -73.8, 41.4],
  NM: [-109.1, 31.3, -103.0, 37.1], NY: [-79.9, 40.4, -71.8, 45.1], NC: [-84.4, 33.8, -75.4, 36.6],
  ND: [-104.1, 45.9, -96.5, 49.1], OH: [-84.9, 38.4, -80.5, 42.0], OK: [-103.1, 33.6, -94.4, 37.1],
  OR: [-124.7, 41.9, -116.4, 46.4], PA: [-80.6, 39.7, -74.6, 42.3], RI: [-71.9, 41.1, -71.0, 42.1],
  SC: [-83.4, 32.0, -78.5, 35.3], SD: [-104.1, 42.4, -96.4, 46.0], TN: [-90.4, 34.9, -81.6, 36.7],
  TX: [-106.7, 25.8, -93.5, 36.6], UT: [-114.1, 36.9, -109.0, 42.1], VT: [-73.5, 42.7, -71.4, 45.1],
  VA: [-83.8, 36.5, -75.2, 39.5], WA: [-124.9, 45.5, -116.8, 49.1], WV: [-82.7, 37.1, -77.7, 40.7],
  WI: [-93.0, 42.4, -86.2, 47.2], WY: [-111.1, 40.9, -104.0, 45.1],
  BC: [-139.1, 48.2, -114.0, 60.1], AB: [-120.1, 48.9, -110.0, 60.1], SK: [-110.1, 48.9, -101.3, 60.1],
  MB: [-102.1, 48.9, -88.9, 60.1], ON: [-95.2, 41.6, -74.3, 56.9], QC: [-79.8, 44.9, -57.1, 62.6],
  NB: [-69.1, 44.5, -63.7, 48.1], NS: [-66.5, 43.3, -59.6, 47.1], PE: [-64.5, 45.9, -61.9, 47.1],
  NL: [-67.9, 46.5, -52.5, 60.4],
};
const US_SEASONS = new Set(["spring", "summer", "fall", "winter"]);
const usFile = readJson("us-trips.json", null);
if (usFile) {
  const spineFacilities = readJson("facilities.json", { facilities: [] }).facilities;
  const spineBySlug = new Map(spineFacilities.map((f) => [f.slug, f]));
  const spineLayoutSlugs = new Set(readJson("layouts.json", { layouts: [] }).layouts.map((l) => l.slug));
  const caTripSlugs = new Set((caFile?._trips?.trips ?? []).map((t) => t?.slug));
  const accessCodes = new Set(Object.keys(usFile._access ?? {}));
  const usCourses = Array.isArray(usFile.courses) ? usFile.courses : [];
  const usTrips = Array.isArray(usFile.trips) ? usFile.trips : [];
  const courseBySlug = new Map();
  let usLinked = 0;

  for (const c of usCourses) {
    const tag = `us-trips.courses[${c?.slug ?? "?"}]`;
    if (typeof c !== "object" || c === null) { err(`${tag} is not an object`); continue; }
    if (typeof c.slug !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(c.slug)) err(`${tag} slug is not kebab-case`);
    if (courseBySlug.has(c.slug)) err(`${tag} duplicate course slug`);
    courseBySlug.set(c.slug, c);
    if (!c.name) err(`${tag} has no name`);
    if (!(c.state in US_STATE_BBOX) || c.state === "CA") err(`${tag} state "${c.state}" is not a non-CA US state`);
    if (!c.locality) err(`${tag} has no locality`);
    if (!strOrNull(c.architect)) err(`${tag} architect is not string|null`);
    if (!Array.isArray(c.access) || !c.access.length) err(`${tag} has no access`);
    for (const a of c.access ?? []) if (!accessCodes.has(a)) err(`${tag} access "${a}" not in _access`);
    const fee = c.fee ?? {};
    if (!numOrNull(fee.low) || !numOrNull(fee.high)) err(`${tag} fee is not {low, high} numbers|null`);
    if (fee.low !== null && fee.high !== null && fee.low > fee.high) err(`${tag} fee.low > fee.high`);
    if (!CA_URL.test(c.url ?? "")) err(`${tag} url is not a valid URL`);
    if (!c.highlight) err(`${tag} has no highlight`);
    if (!c.provenance?.checked || !c.provenance?.source) err(`${tag} missing provenance`);
    if (c.facilitySlug !== null && c.facilitySlug !== undefined) {
      usLinked++;
      const f = spineBySlug.get(c.facilitySlug);
      if (!f) err(`${tag} facilitySlug "${c.facilitySlug}" is not in facilities.json`);
      else if (c.layoutSlug !== null && c.layoutSlug !== undefined) {
        if (!c.layoutSlug.startsWith(`${c.facilitySlug}--`)) err(`${tag} layoutSlug does not belong to facility`);
        if (!spineLayoutSlugs.has(c.layoutSlug)) err(`${tag} layoutSlug "${c.layoutSlug}" is not in layouts.json`);
      }
    }
  }

  const tripSlugs = new Set();
  const coveredStates = new Set(["CA"]);
  for (const t of usTrips) {
    const tag = `us-trips.trips[${t?.slug ?? "?"}]`;
    if (typeof t !== "object" || t === null) { err(`${tag} is not an object`); continue; }
    if (typeof t.slug !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(t.slug)) err(`${tag} slug is not kebab-case`);
    if (tripSlugs.has(t.slug)) err(`${tag} duplicate trip slug`);
    if (caTripSlugs.has(t.slug)) err(`${tag} collides with a California trip slug`);
    tripSlugs.add(t.slug);
    if (!(t.state in US_STATE_BBOX) || t.state === "CA") err(`${tag} state "${t.state}" is not a non-CA US state`);
    else coveredStates.add(t.state);
    if (!["flagship", "regional"].includes(t.tier)) err(`${tag} tier "${t.tier}" is not flagship|regional`);
    if (!Array.isArray(t.seasons) || !t.seasons.length || !t.seasons.every((s) => US_SEASONS.has(s))) err(`${tag} invalid seasons`);
    for (const k of ["title", "tagline", "when", "base", "story"]) if (typeof t[k] !== "string" || !t[k]) err(`${tag} missing ${k}`);
    if (!Number.isInteger(t.nights) || t.nights < 1 || t.nights > 7) err(`${tag} nights not 1..7`);
    const a = t.airport ?? {};
    if (!/^[A-Z]{3}$/.test(a.code ?? "")) err(`${tag} airport.code is not IATA`);
    if (!a.name || typeof a.drive !== "string" || !strOrNull(a.note)) err(`${tag} airport incomplete`);
    if (!Array.isArray(t.courses) || t.courses.length < 2 || t.courses.length > 3) err(`${tag} must name 2–3 courses`);
    const seen = new Set();
    for (const cs of t.courses ?? []) {
      if (seen.has(cs)) err(`${tag} duplicates course ${cs}`);
      seen.add(cs);
      if (!courseBySlug.has(cs)) err(`${tag} names unknown course "${cs}"`);
    }
    if (!Array.isArray(t.days) || !t.days.every((d) => typeof d === "string" && d)) err(`${tag} days invalid`);
    else if (t.days.length !== t.nights + 1) err(`${tag} has ${t.days.length} days for ${t.nights} nights`);
  }

  for (const st of Object.keys(US_STATE_BBOX)) {
    if (!coveredStates.has(st)) err(`us-trips missing state ${st}`);
  }

  const usGeo = readJson("us-trips-geo.json", null);
  if (usTrips.length && !usGeo) err("us-trips has trips but no us-trips-geo.json — run `pnpm data:geocode:us`");
  if (usGeo) {
    for (const t of usTrips) {
      const tag = `us-trips.trips[${t?.slug ?? "?"}]`;
      const a = usGeo.airports?.[t?.airport?.code];
      if (!a || a.lat == null) err(`${tag} airport ${t?.airport?.code} missing in us-trips-geo.json`);
      for (const cs of t?.courses ?? []) {
        const p = usGeo.points?.[cs];
        if (!p || p.lat == null) err(`${tag} course ${cs} missing in us-trips-geo.json`);
        else {
          const c = courseBySlug.get(cs);
          const bbox = c ? US_STATE_BBOX[c.state] : null;
          if (bbox && (p.lon < bbox[0] || p.lon > bbox[2] || p.lat < bbox[1] || p.lat > bbox[3])) {
            err(`us-trips-geo points[${cs}] (${p.lat}, ${p.lon}) is outside ${c.state}`);
          }
        }
      }
      const pts = (t?.courses ?? []).map((cs) => usGeo.points?.[cs]).filter((p) => p && p.lat != null);
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const r = (d) => (d * Math.PI) / 180;
          const s =
            Math.sin(r(pts[j].lat - pts[i].lat) / 2) ** 2 +
            Math.cos(r(pts[i].lat)) * Math.cos(r(pts[j].lat)) * Math.sin(r(pts[j].lon - pts[i].lon) / 2) ** 2;
          const mi = 2 * 3958.8 * Math.asin(Math.sqrt(s));
          if (mi > 160) warn(`${tag} has courses ${Math.round(mi)} mi apart — check geocodes or split trip`);
        }
      }
    }
  }

  const usPhotos = readJson("us-trips-photos.json", null);
  let usPhotoCount = 0;
  if (usPhotos) {
    const licenses = usPhotos.licenses ?? {};
    const heroes = {};
    for (const ph of usPhotos.photos ?? []) {
      const tag = `us-trips-photos[${ph?.file ?? "?"}]`;
      if (!ph?.file || !existsSync(resolve(PUB, "..", "trips", "photos", ph.file))) { err(`${tag} missing from public/trips/photos`); continue; }
      usPhotoCount++;
      if (!(ph.source?.license in licenses)) err(`${tag} license "${ph.source?.license}" not allowed`);
      if (!ph.source?.author) err(`${tag} names no author`);
      if (!CA_URL.test(ph.source?.page ?? "")) err(`${tag} missing Commons URL`);
      if (!ph.caption) err(`${tag} missing caption`);
      if (ph.of?.kind === "trip") {
        if (!tripSlugs.has(ph.of.slug)) err(`${tag} references unknown trip "${ph.of.slug}"`);
        if (ph.role === "hero") heroes[ph.of.slug] = (heroes[ph.of.slug] ?? 0) + 1;
      } else if (ph.of?.kind === "course") {
        if (!courseBySlug.has(ph.of.slug)) err(`${tag} references unknown course "${ph.of.slug}"`);
      } else err(`${tag} invalid of.kind`);
    }
    for (const t of usTrips) if ((heroes[t.slug] ?? 0) !== 1) err(`us-trips.trips[${t.slug}] has ${heroes[t.slug] ?? 0} hero photos, not 1`);
  } else if (usTrips.length) warn("us-trips has trips but no us-trips-photos.json — run `pnpm data:photos:us`");

  const tripScorecards = readJson("trip-scorecards.json", null);
  let scorecardCount = 0;
  if (tripScorecards && tripScorecards.scorecards) {
    for (const [slug, sc] of Object.entries(tripScorecards.scorecards)) {
      const tag = `trip-scorecards[${slug}]`;
      const holes = sc?.holes;
      if (holes !== 9 && holes !== 18) { err(`${tag} invalid holes=${holes}`); continue; }
      if (!Array.isArray(sc.par) || sc.par.length !== holes) { err(`${tag} par length mismatch`); continue; }
      const parSum = sc.par.reduce((a, b) => a + b, 0);
      if (sc.parTotal !== parSum) err(`${tag} parTotal ${sc.parTotal} !== sum ${parSum}`);
      if (!Array.isArray(sc.tees) || sc.tees.length === 0) { err(`${tag} has no tees`); continue; }
      for (const tee of sc.tees) {
        if (!Array.isArray(tee.yards) || tee.yards.length !== holes) { err(`${tag} tee "${tee.name}" yards length mismatch`); continue; }
        const ySum = tee.yards.reduce((a, b) => a + b, 0);
        if (tee.total !== ySum) err(`${tag} tee "${tee.name}" total ${tee.total} !== sum ${ySum}`);
      }
      if (!CA_URL.test(sc.sourceUrl ?? "")) err(`${tag} missing sourceUrl`);
      scorecardCount++;
    }
  }

  const tripLayouts = readJson("trip-layouts-index.json", null);
  let layoutCount = 0;
  if (tripLayouts && tripLayouts.layouts) {
    for (const [slug, meta] of Object.entries(tripLayouts.layouts)) {
      const tag = `trip-layouts[${slug}]`;
      if (!meta?.file || !existsSync(resolve(PUB, "trip-layouts", meta.file))) {
        err(`${tag} missing public/data/trip-layouts/${meta?.file ?? "?"}`);
        continue;
      }
      if ((meta.greens ?? 0) < 6 && (meta.fairways ?? 0) < 6) {
        err(`${tag} has too few features (greens=${meta.greens}, fairways=${meta.fairways})`);
      }
      if (!Array.isArray(meta.bbox) || meta.bbox.length !== 4) {
        err(`${tag} invalid bbox`);
      }
      layoutCount++;
    }
  }

  console.log(`  us-trips ${usTrips.length} trips (+${caFile?._trips?.trips?.length ?? 0} CA = ${usTrips.length + (caFile?._trips?.trips?.length ?? 0)}) · ${coveredStates.size}/60 states & provinces · ${usCourses.length} courses · linked ${usLinked} · photos ${usPhotoCount} · scorecards ${scorecardCount} · layouts ${layoutCount}`);
}

const builtPath = resolve(PUB, "courses.json");
const built = existsSync(builtPath) ? JSON.parse(readFileSync(builtPath, "utf8")) : null;
if (!built) {
  console.error("public/data/courses.json missing — run `pnpm data:build` first");
  process.exit(1);
}
const { facilities, lenses, stats } = built;
const { layouts } = readJson("layouts.json", { layouts: [] });
const facts = readJson("facts.json", {});
const { lenses: weightLenses } = readJson("weights.json", { lenses: {} });

/** Rough country bounding boxes. Catches the classic geocoder failure of
 *  putting a Barbados course off the coast of West Africa at 0,0. */
const COUNTRY_BBOX = {
  US: [-180, 15, -64, 72], // includes Hawaii and Alaska
  CA: [-141, 41, -52, 84],
  BB: [-60.0, 12.8, -59.2, 13.4],
};

// --- structural invariants ---------------------------------------------------

const slugs = new Set();
for (const f of facilities) {
  if (slugs.has(f.slug)) err(`duplicate facility slug: ${f.slug}`);
  slugs.add(f.slug);
  if (!f.layouts.length) err(`facility has no layouts: ${f.slug}`);
}

const layoutSlugs = new Set();
for (const l of layouts) {
  if (layoutSlugs.has(l.slug)) err(`duplicate layout slug: ${l.slug}`);
  layoutSlugs.add(l.slug);
  if (!slugs.has(l.facilitySlug)) err(`layout ${l.slug} points at unknown facility ${l.facilitySlug}`);
}

if (layouts.length !== facilities.reduce((s, f) => s + f.layouts.length, 0)) {
  err("layout count in courses.json does not match layouts.json");
}

// --- geography ---------------------------------------------------------------

for (const f of facilities) {
  if (f.lat == null || f.lon == null) {
    warn(`no coordinate: ${f.slug} (${f.locality})`);
    continue;
  }
  if (f.lat === 0 && f.lon === 0) err(`null island: ${f.slug}`);
  const box = COUNTRY_BBOX[f.country];
  if (!box) {
    warn(`no bounding box defined for country ${f.country} (${f.slug})`);
    continue;
  }
  const [w, s, e, n] = box;
  if (f.lon < w || f.lon > e || f.lat < s || f.lat > n) {
    err(`${f.slug} is at ${f.lat.toFixed(3)},${f.lon.toFixed(3)} — outside ${f.country}`);
  }
  if (f.precision === "city_centroid") warn(`still a town centroid, not the course: ${f.slug}`);
}

// --- provenance contract -----------------------------------------------------

let claims = 0, unverified = 0, sourceless = 0;
const CLAIM_KEYS = ["value", "source", "confidence", "checked", "verified"];

for (const [slug, rec] of Object.entries(facts)) {
  if (slug.startsWith("_")) continue;
  if (!slugs.has(slug)) err(`facts.json has an entry for unknown facility: ${slug}`);

  for (const [field, claim] of Object.entries(rec)) {
    if (field === "rankings") {
      for (const r of claim) {
        claims++;
        if (!r.source) { sourceless++; err(`${slug}.rankings[${r.list}] has no source`); }
        if (!r.verified) unverified++;
        if (!Number.isFinite(r.rank)) err(`${slug}.rankings[${r.list}] rank is not a number`);
      }
      continue;
    }
    claims++;
    if (typeof claim !== "object" || claim === null) {
      err(`${slug}.${field} is a bare value — every claim must be {value, source, confidence, checked, verified}`);
      continue;
    }
    for (const k of CLAIM_KEYS) {
      if (!(k in claim)) err(`${slug}.${field} is missing "${k}"`);
    }
    if (!claim.source) { sourceless++; err(`${slug}.${field} has an empty source`); }
    if (!["high", "medium", "low"].includes(claim.confidence)) {
      err(`${slug}.${field} confidence "${claim.confidence}" is not high|medium|low`);
    }
    if (!claim.verified) unverified++;
  }
}

// --- round links (Garmin ↔ Grint) --------------------------------------------
// Curated joins only: every link must point at rounds that exist, no Grint
// round may be claimed by two confirmed links, and pending proposals are a
// human's to-do, not an error.

const roundLinks = readJson("round-links.json", null);
let linkStats = null;
if (roundLinks) {
  const garminIds = new Set(
    readJson("garmin-rounds.json", { rounds: [] }).rounds.map((r) => r.scorecardId),
  );
  const grintIds = new Set(readJson("rounds.json", { rounds: [] }).rounds.map((r) => r.roundId));
  const confirmedRoundIds = new Map();
  const LINK_STATUSES = new Set(["proposed", "confirmed", "rejected"]);
  for (const l of roundLinks.links) {
    if (!LINK_STATUSES.has(l.status)) {
      err(`round-links: ${l.scorecardId} has unknown status "${l.status}"`);
    }
    if (!garminIds.has(l.scorecardId)) {
      err(`round-links: scorecardId ${l.scorecardId} is not in garmin-rounds.json`);
    }
    if (l.roundId !== null && !grintIds.has(l.roundId)) {
      err(`round-links: roundId ${l.roundId} is not in rounds.json`);
    }
    if (l.status === "confirmed" && l.roundId !== null) {
      const prior = confirmedRoundIds.get(l.roundId);
      if (prior) err(`round-links: Grint round ${l.roundId} confirmed by both ${prior} and ${l.scorecardId}`);
      confirmedRoundIds.set(l.roundId, l.scorecardId);
    }
  }
  const pending = roundLinks.links.filter((l) => l.status === "proposed" && l.roundId !== null).length;
  const unlinked = roundLinks.links.filter((l) => l.roundId === null && l.status !== "rejected").length;
  if (pending > 0) warn(`${pending} round link(s) proposed, awaiting confirmation in data/round-links.json`);
  linkStats = {
    total: roundLinks.links.length,
    confirmed: confirmedRoundIds.size,
    pending,
    unlinked,
  };
}

// --- the record's readers --------------------------------------------------
// The stale-reader gate. On 2026-09-09 Grint re-platformed its trend charts
// and the parser quietly emitted zero differentials and empty series; a
// person read the `pnpm data:rounds` line and noticed. An unattended run has
// no such person, so an empty aggregate while the record has rounds is an
// error here, not a line to read (DECISIONS.md 2026-10-12). Likewise a watch
// round that heard no shots while the club list is populated — the shots
// endpoint went dark, not the watch.

const grintRecord = readJson("rounds.json", null);
if (grintRecord && (grintRecord.rounds?.length ?? 0) > 0) {
  if ((grintRecord.differentials?.length ?? 0) === 0) {
    err("rounds.json: zero differentials while the record has rounds — a stale trend reader, not an empty record");
  }
  if (grintRecord.handicapIndex == null) {
    err("rounds.json: handicapIndex is null while the record has rounds — the handicap page reader is stale");
  }
  for (const [name, series] of Object.entries(grintRecord.series ?? {})) {
    if (!Array.isArray(series) || series.length === 0) {
      err(`rounds.json: series.${name} is empty while the record has rounds — a stale trend reader`);
    }
  }
  if (!grintRecord.series || Object.keys(grintRecord.series).length === 0) {
    err("rounds.json: no series at all while the record has rounds");
  }
}

const garminRecord = readJson("garmin-rounds.json", null);
if (garminRecord && (garminRecord.clubs?.length ?? 0) > 0) {
  for (const r of garminRecord.rounds ?? []) {
    const onCourse = !r.flags?.includes("simulation");
    const heardNothing = r.flags?.includes("no_shots") || (r.totals?.shots ?? 0) === 0;
    if (onCourse && (r.holesRecorded ?? 0) > 0 && heardNothing) {
      err(`garmin-rounds.json: ${r.scorecardId} (${r.date}) recorded ${r.holesRecorded} holes but no shots — the shots endpoint went dark, not the watch`);
    }
  }
}

// --- lenses ------------------------------------------------------------------

const KNOWN_VECTORS = new Set(
  Object.keys(facilities.find((f) => f.layouts.length)?.layouts[0]?.vectors ?? {}),
);
for (const [id, lens] of Object.entries(weightLenses)) {
  for (const v of Object.keys(lens.weights)) {
    if (!KNOWN_VECTORS.has(v)) err(`lens "${id}" weights unknown vector "${v}"`);
  }
}

// --- coverage ----------------------------------------------------------------

const pct = (n, d) => `${String(n).padStart(3)}/${d}  ${String(Math.round((n / d) * 100)).padStart(3)}%`;
const n = facilities.length;
const has = (fn) => facilities.filter(fn).length;

const precision = {};
for (const f of facilities) precision[f.precision ?? "none"] = (precision[f.precision ?? "none"] ?? 0) + 1;

console.log(`\n  ── coverage ──────────────────────────────────────────`);
console.log(`  coordinate            ${pct(has((f) => f.lat != null), n)}`);
console.log(`  OSM polygon           ${pct(has((f) => f.hasPolygon), n)}`);
console.log(`  curated facts         ${pct(has((f) => f.facts), n)}`);
console.log(`  architect (curated)   ${pct(has((f) => f.facts?.architect), n)}`);
console.log(`  architect (OSM tag)   ${pct(has((f) => f.osmTags?.architect), n)}`);
console.log(`  year opened           ${pct(has((f) => f.facts?.yearOpened), n)}`);
console.log(`  access                ${pct(has((f) => f.facts?.access || f.osmTags?.access), n)}`);
console.log(`  external ranking      ${pct(has((f) => f.publishedRankings?.length), n)}`);
console.log(`  hole count (OSM tag)  ${pct(has((f) => f.osmTags?.holes), n)}`);
if (caStats) {
  const builtBySlug = new Map(facilities.map((f) => [f.slug, f]));
  let onListPlayed = 0;
  for (const e of caFile.entries ?? []) {
    const f = e.facilitySlug ? builtBySlug.get(e.facilitySlug) : null;
    if (!f) continue;
    const l = e.layoutSlug ? f.layouts.find((x) => x.slug === e.layoutSlug) : f.layouts.length === 1 ? f.layouts[0] : null;
    if (l?.played) onListPlayed++;
  }
  console.log(`  on the CA 100         ${pct(onListPlayed, 100)}  played`);
}

console.log(`\n  ── geocode precision ─────────────────────────────────`);
for (const [k, v] of Object.entries(precision).sort((a, b) => b[1] - a[1])) {
  console.log(`  ${k.padEnd(22)}${String(v).padStart(4)}`);
}

console.log(`\n  ── provenance ────────────────────────────────────────`);
console.log(`  claims                ${claims}`);
console.log(`  unverified            ${unverified}  ← run the verification pass`);
console.log(`  sourceless            ${sourceless}`);

console.log(`\n  ── spine ─────────────────────────────────────────────`);
console.log(`  facilities ${stats.facilities}   layouts ${stats.layouts}   played ${stats.played}`);
console.log(`  countries ${stats.countries.join(" ")}   US states ${stats.usStates.length}`);
console.log(`  lenses     ${Object.keys(lenses).join(", ")}`);
if (linkStats) {
  console.log(
    `  links      ${linkStats.total} Garmin scorecards — ${linkStats.confirmed} confirmed, ${linkStats.pending} proposed, ${linkStats.unlinked} unlinked`,
  );
}

// --- verdict -----------------------------------------------------------------

if (warnings.length) {
  console.log(`\n  ── warnings (${warnings.length}) ───────────────────────────────`);
  for (const w of warnings.slice(0, 25)) console.log(`  ! ${w}`);
  if (warnings.length > 25) console.log(`  … and ${warnings.length - 25} more`);
}
if (errors.length) {
  console.log(`\n  ── ERRORS (${errors.length}) ─────────────────────────────────`);
  for (const e of errors) console.log(`  ✗ ${e}`);
  console.log();
  process.exit(1);
}
console.log(`\n  ✓ no errors\n`);
