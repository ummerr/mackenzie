#!/usr/bin/env node
/**
 * Geocode every course and airport in data/us-trips.json into data/us-trips-geo.json
 * via Nominatim (1 req/s, keyless, real User-Agent). Idempotent & resumable.
 *
 * Run: pnpm data:geocode:us
 *      pnpm data:geocode:us --only=slug1,slug2
 *      pnpm data:geocode:us --refresh
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA = resolve(__dirname, "../data");
const OUT = resolve(DATA, "us-trips-geo.json");
const ARCGIS =
  "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates";
const UA = "mackenzie/0.1 (https://github.com/ummerr; personal golf trip atlas; ummerr@gmail.com)";
const RATE_MS = 80;
const REFRESH = process.argv.includes("--refresh");
const ONLY = new Set(
  (process.argv.find((a) => a.startsWith("--only="))?.slice(7) ?? "").split(",").filter(Boolean),
);

const STATE_INFO = {
  AL: ["Alabama", [-88.5, 30.1, -84.8, 35.1]],
  AK: ["Alaska", [-179.5, 51.0, -129.5, 71.6]],
  AZ: ["Arizona", [-114.9, 31.3, -109.0, 37.1]],
  AR: ["Arkansas", [-94.7, 33.0, -89.6, 36.6]],
  CA: ["California", [-124.6, 32.4, -114.1, 42.1]],
  CO: ["Colorado", [-109.1, 36.9, -102.0, 41.1]],
  CT: ["Connecticut", [-73.8, 40.9, -71.7, 42.1]],
  DE: ["Delaware", [-75.8, 38.4, -75.0, 39.9]],
  FL: ["Florida", [-87.7, 24.4, -79.9, 31.1]],
  GA: ["Georgia", [-85.7, 30.3, -80.8, 35.1]],
  HI: ["Hawaii", [-160.5, 18.8, -154.7, 22.3]],
  ID: ["Idaho", [-117.3, 41.9, -111.0, 49.1]],
  IL: ["Illinois", [-91.6, 36.9, -87.4, 42.6]],
  IN: ["Indiana", [-88.2, 37.7, -84.7, 41.8]],
  IA: ["Iowa", [-96.7, 40.3, -90.1, 43.6]],
  KS: ["Kansas", [-102.1, 36.9, -94.5, 40.1]],
  KY: ["Kentucky", [-89.6, 36.4, -81.9, 39.2]],
  LA: ["Louisiana", [-94.1, 28.9, -88.8, 33.1]],
  ME: ["Maine", [-71.2, 42.9, -66.8, 47.6]],
  MD: ["Maryland", [-79.6, 37.9, -75.0, 39.8]],
  MA: ["Massachusetts", [-73.6, 41.2, -69.8, 42.9]],
  MI: ["Michigan", [-90.5, 41.6, -82.1, 48.3]],
  MN: ["Minnesota", [-97.3, 43.4, -89.4, 49.4]],
  MS: ["Mississippi", [-91.7, 30.1, -88.0, 35.1]],
  MO: ["Missouri", [-95.8, 35.9, -89.0, 40.7]],
  MT: ["Montana", [-116.1, 44.3, -104.0, 49.1]],
  NE: ["Nebraska", [-104.1, 39.9, -95.2, 43.1]],
  NV: ["Nevada", [-120.1, 34.9, -114.0, 42.1]],
  NH: ["New Hampshire", [-72.6, 42.6, -70.6, 45.4]],
  NJ: ["New Jersey", [-75.6, 38.9, -73.8, 41.4]],
  NM: ["New Mexico", [-109.1, 31.3, -103.0, 37.1]],
  NY: ["New York", [-79.9, 40.4, -71.8, 45.1]],
  NC: ["North Carolina", [-84.4, 33.8, -75.4, 36.6]],
  ND: ["North Dakota", [-104.1, 45.9, -96.5, 49.1]],
  OH: ["Ohio", [-84.9, 38.4, -80.5, 42.0]],
  OK: ["Oklahoma", [-103.1, 33.6, -94.4, 37.1]],
  OR: ["Oregon", [-124.7, 41.9, -116.4, 46.4]],
  PA: ["Pennsylvania", [-80.6, 39.7, -74.6, 42.3]],
  RI: ["Rhode Island", [-71.9, 41.1, -71.0, 42.1]],
  SC: ["South Carolina", [-83.4, 32.0, -78.5, 35.3]],
  SD: ["South Dakota", [-104.1, 42.4, -96.4, 46.0]],
  TN: ["Tennessee", [-90.4, 34.9, -81.6, 36.7]],
  TX: ["Texas", [-106.7, 25.8, -93.5, 36.6]],
  UT: ["Utah", [-114.1, 36.9, -109.0, 42.1]],
  VT: ["Vermont", [-73.5, 42.7, -71.4, 45.1]],
  VA: ["Virginia", [-83.8, 36.5, -75.2, 39.5]],
  WA: ["Washington", [-124.9, 45.5, -116.8, 49.1]],
  WV: ["West Virginia", [-82.7, 37.1, -77.7, 40.7]],
  WI: ["Wisconsin", [-93.0, 42.4, -86.2, 47.2]],
  WY: ["Wyoming", [-111.1, 40.9, -104.0, 45.1]],
  BC: ["British Columbia, Canada", [-139.1, 48.2, -114.0, 60.1]],
  AB: ["Alberta, Canada", [-120.1, 48.9, -110.0, 60.1]],
  SK: ["Saskatchewan, Canada", [-110.1, 48.9, -101.3, 60.1]],
  MB: ["Manitoba, Canada", [-102.1, 48.9, -88.9, 60.1]],
  ON: ["Ontario, Canada", [-95.2, 41.6, -74.3, 56.9]],
  QC: ["Quebec, Canada", [-79.8, 44.9, -57.1, 62.6]],
  NB: ["New Brunswick, Canada", [-69.1, 44.5, -63.7, 48.1]],
  NS: ["Nova Scotia, Canada", [-66.5, 43.3, -59.6, 47.1]],
  PE: ["Prince Edward Island, Canada", [-64.5, 45.9, -61.9, 47.1]],
  NL: ["Newfoundland and Labrador, Canada", [-67.9, 46.5, -52.5, 60.4]],
};

const CA_CODES = new Set(["BC", "AB", "SK", "MB", "ON", "QC", "NB", "NS", "PE", "NL"]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJson = (p, fb) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : fb);
const today = new Date().toISOString().slice(0, 10);

function inBox(lat, lon, bbox) {
  if (!bbox) return true;
  const [minLon, minLat, maxLon, maxLat] = bbox;
  return lon >= minLon && lon <= maxLon && lat >= minLat && lat <= maxLat;
}

async function arcgisSearch(q, { category, bbox, countryCode = "USA,CAN" } = {}) {
  const url = new URL(ARCGIS);
  url.searchParams.set("SingleLine", q);
  url.searchParams.set("f", "json");
  url.searchParams.set("maxLocations", "5");
  url.searchParams.set("countryCode", countryCode);
  url.searchParams.set("outFields", "Addr_type,Type,Match_addr");
  if (category) url.searchParams.set("category", category);
  if (bbox) url.searchParams.set("searchExtent", bbox.join(","));
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ArcGIS`);
  const json = await res.json();
  await sleep(RATE_MS);
  return Array.isArray(json.candidates) ? json.candidates : [];
}

function makePoint(cand, precision, query) {
  return {
    lat: Number(cand.location.y.toFixed(6)),
    lon: Number(cand.location.x.toFixed(6)),
    precision,
    display: cand.attributes?.Match_addr || cand.address || null,
    osmId: null,
    source: "arcgis",
    query,
    checked: today,
  };
}

async function geocodeCourse(c) {
  const [stateName, bbox] = STATE_INFO[c.state] ?? [c.state, null];
  const countryCode = CA_CODES.has(c.state) ? "CAN" : "USA";
  const plain = c.name.replace(/\s+[—–-]\s+/g, " ");
  const head = c.name.split(/\s+[—–-]\s+|\s*\(/)[0].trim();
  const queries = [
    `${plain}, ${c.locality}, ${stateName}`,
    `${head} Golf Course, ${c.locality}, ${stateName}`,
    `${head}, ${stateName}`,
  ];

  for (const q of queries) {
    const cands = (await arcgisSearch(q, { category: "Golf Course", bbox, countryCode })).filter(
      (cand) => cand.score >= 75 && inBox(cand.location.y, cand.location.x, bbox),
    );
    if (cands[0]) return makePoint(cands[0], "course_feature", q);
  }
  for (const q of queries.slice(0, 2)) {
    const cands = (await arcgisSearch(q, { bbox, countryCode })).filter(
      (cand) => cand.score >= 80 && inBox(cand.location.y, cand.location.x, bbox),
    );
    if (cands[0]) {
      const isPoi = cands[0].attributes?.Addr_type === "POI";
      return makePoint(cands[0], isPoi ? "named_place" : "city_centroid", q);
    }
  }
  const q = `${c.locality}, ${stateName}`;
  const cands = (await arcgisSearch(q, { bbox, countryCode })).filter((cand) =>
    inBox(cand.location.y, cand.location.x, bbox),
  );
  return cands[0] ? makePoint(cands[0], "city_centroid", q) : null;
}

async function geocodeAirport(code, name) {
  const queries = [
    /airport/i.test(name) ? `${name} (${code})` : `${name} Airport (${code})`,
    `${code} Airport`,
  ];
  for (const q of queries) {
    const cands = (await arcgisSearch(q, { category: "Airport", countryCode: "USA,CAN" })).filter(
      (c) => c.score >= 70,
    );
    if (cands[0]) return makePoint(cands[0], "aerodrome", q);
  }
  const fallback = await arcgisSearch(`${name} Airport`, { countryCode: "USA,CAN" });
  return fallback[0] ? makePoint(fallback[0], "named_place", `${name} Airport`) : null;
}

const us = readJson(resolve(DATA, "us-trips.json"), null);
if (!us) throw new Error("data/us-trips.json missing");
const geocache = readJson(resolve(DATA, "geocache.json"), {});
const caGeo = readJson(resolve(DATA, "california-100-geo.json"), { points: {}, airports: {} });
const file = readJson(OUT, { points: {}, airports: {} });
file._README = [
  "One point per course in data/us-trips.json (by course slug) and per trip airport (by IATA",
  "code), from scripts/geocode-us-trips.mjs. precision says what the point is: course_feature",
  "(an OSM golf course), named_place (matched by name), city_centroid (town fallback),",
  "aerodrome, or manual (hand-entered; never overwritten).",
];
file.points ??= {};
file.airports ??= {};

function save() {
  const ordered = {
    _README: file._README,
    points: Object.fromEntries(Object.entries(file.points).sort()),
    airports: Object.fromEntries(Object.entries(file.airports).sort()),
  };
  writeFileSync(OUT, JSON.stringify(ordered, null, 2) + "\n");
}

let kept = 0, fromRecord = 0, fetched = 0, missed = 0;

for (const c of us.courses) {
  const have = file.points[c.slug];
  if (have?.precision === "manual") { kept++; continue; }
  if (!REFRESH && !ONLY.has(c.slug) && have?.lat != null) { kept++; continue; }
  const rec = c.facilitySlug ? geocache[c.facilitySlug] : null;
  if (rec?.lat != null) {
    file.points[c.slug] = {
      lat: rec.lat,
      lon: rec.lon,
      precision: rec.precision,
      display: rec.display ?? null,
      osmId: rec.osmId ?? null,
      source: `geocache:${c.facilitySlug}`,
      query: null,
      checked: today,
    };
    fromRecord++;
    continue;
  }
  try {
    const hit = await geocodeCourse(c);
    file.points[c.slug] = hit ?? {
      lat: null,
      lon: null,
      precision: null,
      display: null,
      osmId: null,
      source: "nominatim",
      query: `${c.name}, ${c.locality}, ${c.state}`,
      checked: today,
    };
    if (hit) fetched++; else missed++;
    console.log(`  ${(hit ? hit.precision : "MISS").padEnd(14)} [${c.state}] ${c.slug}`);
    if ((fetched + missed) % 10 === 0) save();
  } catch (err) {
    console.log(`  ERROR          [${c.state}] ${c.slug}: ${err.message}`);
    missed++;
  }
}

const airportMap = new Map();
for (const t of us.trips) {
  if (t.airport?.code && !airportMap.has(t.airport.code)) {
    airportMap.set(t.airport.code, t.airport.name);
  }
}

for (const [code, name] of [...airportMap.entries()].sort()) {
  const have = file.airports[code];
  if (have?.precision === "manual" || (!REFRESH && !ONLY.has(code) && have?.lat != null)) {
    kept++;
    continue;
  }
  if (caGeo.airports?.[code]?.lat != null) {
    file.airports[code] = caGeo.airports[code];
    fromRecord++;
    continue;
  }
  try {
    const hit = await geocodeAirport(code, name);
    file.airports[code] = hit ?? {
      lat: null,
      lon: null,
      precision: null,
      display: null,
      osmId: null,
      source: "nominatim",
      query: name,
      checked: today,
    };
    if (hit) fetched++; else missed++;
    console.log(`  ${(hit ? hit.precision : "MISS").padEnd(14)} [AIR] ${code} (${name})`);
    if ((fetched + missed) % 10 === 0) save();
  } catch (err) {
    console.log(`  ERROR          [AIR] ${code}: ${err.message}`);
    missed++;
  }
}

save();
console.log(`\n  kept ${kept} · from record ${fromRecord} · fetched ${fetched} · missed ${missed} → data/us-trips-geo.json`);
