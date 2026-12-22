#!/usr/bin/env node
/**
 * Fetch grounded OpenStreetMap golf-course vector layouts (fairways, greens,
 * bunkers, tees, water hazards, hole centrelines) for every course across all
 * 101 US & Canada trips.
 *
 * Output:
 *   - public/data/trip-layouts/<slug>.geojson   (compact simplified GeoJSON)
 *   - data/trip-layouts-index.json              (manifest of verified layouts)
 *
 * Grounding gates:
 *   1. Reuses any existing public/data/holes/<facilitySlug>.geojson first.
 *   2. Queries Overpass around each course's verified geocode (±1,150 m).
 *   3. Only accepts a layout if >= 6 greens OR >= 6 fairways exist within the
 *      course footprint — courses without sufficient OSM mapping are omitted
 *      from the manifest and fall back cleanly to the framed Aerial view.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const DATA = resolve(ROOT, "data");
const EXISTING_HOLES = resolve(ROOT, "public", "data", "holes");
const OUT_DIR = resolve(ROOT, "public", "data", "trip-layouts");
const INDEX_OUT = resolve(DATA, "trip-layouts-index.json");

const ENDPOINTS = [
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
const UA = "mackenzie/0.1 (https://github.com/ummerr; personal golf course atlas; ummerr@gmail.com)";
const PAD_M = 1100;
const CHUNK = 5;
const SIMPLIFY_M = 1.4;
const DP = 5;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJson = (p, fb) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : fb);

function classify(tags = {}) {
  const g = tags.golf;
  if (g) {
    if (g === "green") return "green";
    if (g === "fairway") return "fairway";
    if (g === "tee") return "tee";
    if (g === "bunker") return "bunker";
    if (g === "water_hazard" || g === "lateral_water_hazard") return "water";
    if (g === "penalty_area" && tags.natural === "water") return "water";
    if (g === "hole") return "hole";
    if (g === "clubhouse") return "clubhouse";
    return null;
  }
  if (tags.natural === "water" || tags.landuse === "reservoir" || tags.landuse === "basin") return "water";
  return null;
}

const LINEAR = new Set(["hole"]);

function padBbox(lat, lon, metres) {
  const dLat = metres / 110_540;
  const dLon = metres / (111_320 * Math.cos((lat * Math.PI) / 180) || 1);
  return [lon - dLon, lat - dLat, lon + dLon, lat + dLat]; // [minLon, minLat, maxLon, maxLat]
}

function roundCoord([lon, lat]) {
  const f = 10 ** DP;
  return [Math.round(lon * f) / f, Math.round(lat * f) / f];
}

function simplifyLine(pts, tolM) {
  if (pts.length <= 3) return pts;
  const cosLat = Math.cos((pts[0][1] * Math.PI) / 180) || 1;
  const toXY = ([lon, lat]) => [lon * 111_320 * cosLat, lat * 110_540];
  const xy = pts.map(toXY);
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  const tolSq = tolM * tolM;
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = xy[a];
    const [bx, by] = xy[b];
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    let maxD = -1;
    let idx = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = xy[i];
      let dSq;
      if (lenSq === 0) {
        dSq = (px - ax) ** 2 + (py - ay) ** 2;
      } else {
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
        const cx = ax + t * dx;
        const cy = ay + t * dy;
        dSq = (px - cx) ** 2 + (py - cy) ** 2;
      }
      if (dSq > maxD) {
        maxD = dSq;
        idx = i;
      }
    }
    if (maxD > tolSq && idx > 0) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  const out = [];
  for (let i = 0; i < pts.length; i++) if (keep[i]) out.push(pts[i]);
  return out;
}

function summarizeFeatures(features) {
  let greens = 0, fairways = 0, bunkers = 0, holes = 0, water = 0;
  let minLon = Infinity, minLat = Infinity, maxLon = -Infinity, maxLat = -Infinity;
  const golfPts = [];

  for (const f of features) {
    const k = f.properties?.k;
    if (k === "green") greens++;
    else if (k === "fairway") fairways++;
    else if (k === "bunker") bunkers++;
    else if (k === "hole") holes++;
    else if (k === "water") water++;

    if (k === "green" || k === "fairway" || k === "bunker" || k === "hole" || k === "tee") {
      const coords =
        f.geometry.type === "LineString"
          ? f.geometry.coordinates
          : f.geometry.type === "Polygon"
            ? f.geometry.coordinates[0]
            : [];
      for (const [lon, lat] of coords) {
        if (lon < minLon) minLon = lon;
        if (lon > maxLon) maxLon = lon;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
        golfPts.push([lon, lat]);
      }
    }
  }

  if (golfPts.length === 0) return null;
  return {
    greens,
    fairways,
    bunkers,
    holes,
    water,
    bbox: [
      Math.round(minLon * 1e5) / 1e5,
      Math.round(minLat * 1e5) / 1e5,
      Math.round(maxLon * 1e5) / 1e5,
      Math.round(maxLat * 1e5) / 1e5,
    ],
  };
}

function loadCourses() {
  const us = readJson(resolve(DATA, "us-trips.json"), { courses: [] });
  const usGeo = readJson(resolve(DATA, "us-trips-geo.json"), { points: {} });
  const ca = readJson(resolve(DATA, "california-100.json"), { entries: [], _trips: { trips: [] } });
  const caGeo = readJson(resolve(DATA, "california-100-geo.json"), { points: {} });

  const bySlug = new Map();
  for (const c of us.courses) {
    const pt = usGeo.points?.[c.slug];
    bySlug.set(c.slug, {
      slug: c.slug,
      name: c.name,
      state: c.state,
      facilitySlug: c.facilitySlug || null,
      point: pt && pt.lat != null ? { lat: pt.lat, lon: pt.lon } : null,
    });
  }
  const caTripSlugs = new Set();
  for (const t of ca._trips?.trips || []) {
    for (const s of t.courses || t.slugs || []) caTripSlugs.add(s);
  }
  for (const e of ca.entries || []) {
    if (!caTripSlugs.has(e.slug)) continue;
    const pt = caGeo.points?.[e.slug];
    bySlug.set(e.slug, {
      slug: e.slug,
      name: e.name,
      state: "CA",
      facilitySlug: e.facilitySlug || null,
      point: pt && pt.lat != null ? { lat: pt.lat, lon: pt.lon } : null,
    });
  }
  return [...bySlug.values()];
}

async function queryOverpass(q) {
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) await sleep(3000 * attempt);
    for (const url of ENDPOINTS) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Accept: "application/json",
            "User-Agent": UA,
          },
          body: new URLSearchParams({ data: q }),
          signal: AbortSignal.timeout(30_000),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        if (!text.trim().startsWith("{")) throw new Error("non-JSON response");
        return JSON.parse(text);
      } catch (e) {
        lastErr = e;
      }
    }
  }
  throw lastErr;
}

function buildOverpassQuery(batch) {
  const parts = [];
  for (const c of batch) {
    const [w, s, e, n] = padBbox(c.point.lat, c.point.lon, PAD_M);
    const box = `${s.toFixed(5)},${w.toFixed(5)},${n.toFixed(5)},${e.toFixed(5)}`;
    parts.push(`way["golf"~"^(fairway|green|bunker|tee|water_hazard|lateral_water_hazard|hole|clubhouse)$"](${box});`);
  }
  return `[out:json][timeout:25];(${parts.join("")});out body geom;`;
}

function extractFeaturesForCourse(elements, course) {
  const [w, s, e, n] = padBbox(course.point.lat, course.point.lon, PAD_M);
  const features = [];
  for (const el of elements) {
    if (el.type !== "way" || !Array.isArray(el.geometry) || el.geometry.length < 2) continue;
    const k = classify(el.tags);
    if (!k) continue;

    // Centroid check inside course bbox
    let sumLon = 0, sumLat = 0;
    for (const pt of el.geometry) {
      sumLon += pt.lon;
      sumLat += pt.lat;
    }
    const cLon = sumLon / el.geometry.length;
    const cLat = sumLat / el.geometry.length;
    if (cLon < w || cLon > e || cLat < s || cLat > n) continue;

    // Skip huge lakes (> 1.4 km wide) that would swamp the course canvas
    if (k === "water") {
      let wMin = Infinity, wMax = -Infinity, hMin = Infinity, hMax = -Infinity;
      for (const pt of el.geometry) {
        if (pt.lon < wMin) wMin = pt.lon;
        if (pt.lon > wMax) wMax = pt.lon;
        if (pt.lat < hMin) hMin = pt.lat;
        if (pt.lat > hMax) hMax = pt.lat;
      }
      if ((hMax - hMin) * 110_540 > 1200 || (wMax - wMin) * 85_000 > 1200) continue;
    }

    const rawCoords = el.geometry.map((pt) => [pt.lon, pt.lat]);
    const isLine = LINEAR.has(k);

    if (isLine) {
      const simp = simplifyLine(rawCoords, SIMPLIFY_M).map(roundCoord);
      if (simp.length < 2) continue;
      const props = { k };
      const ref = el.tags?.ref ? String(el.tags.ref).trim() : null;
      if (ref && /^\d{1,2}$/.test(ref)) props.ref = ref;
      const par = Number(el.tags?.par);
      if (Number.isInteger(par) && par >= 3 && par <= 6) props.par = par;
      const hcp = Number(el.tags?.handicap);
      if (Number.isInteger(hcp) && hcp >= 1 && hcp <= 18) props.hcp = hcp;
      features.push({
        type: "Feature",
        properties: props,
        geometry: { type: "LineString", coordinates: simp },
      });
    } else {
      if (rawCoords.length < 4) continue;
      const simp = simplifyLine(rawCoords, SIMPLIFY_M).map(roundCoord);
      if (simp.length < 3) continue;
      const first = simp[0];
      const last = simp[simp.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) simp.push(first);
      if (simp.length < 4) continue;
      features.push({
        type: "Feature",
        properties: { k },
        geometry: { type: "Polygon", coordinates: [simp] },
      });
    }
  }
  return features;
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const courses = loadCourses();
  const existingIndex = readJson(INDEX_OUT, { layouts: {} });
  const layouts = { ...(existingIndex.layouts || {}) };

  let reused = 0;
  const toFetch = [];

  const onlyArg = process.argv.find((a) => a.startsWith("--only="));
  const onlySet = onlyArg ? new Set(onlyArg.slice(7).split(",").filter(Boolean)) : null;

  for (const c of courses) {
    if (onlySet && !onlySet.has(c.slug)) continue;
    if (layouts[c.slug] && existsSync(resolve(OUT_DIR, `${c.slug}.geojson`))) continue;

    // 1. Check if public/data/holes/<facilitySlug>.geojson or <slug>.geojson already exists
    const existingCandidates = [c.facilitySlug, c.slug].filter(Boolean);
    let copied = false;
    for (const cand of existingCandidates) {
      const src = resolve(EXISTING_HOLES, `${cand}.geojson`);
      if (!existsSync(src)) continue;
      try {
        const gj = JSON.parse(readFileSync(src, "utf8"));
        const kept = (gj.features || []).filter((f) =>
          ["green", "fairway", "bunker", "tee", "water", "hole", "clubhouse"].includes(f.properties?.k),
        );
        const summary = summarizeFeatures(kept);
        if (summary && (summary.greens >= 6 || summary.fairways >= 6)) {
          writeFileSync(
            resolve(OUT_DIR, `${c.slug}.geojson`),
            JSON.stringify({ type: "FeatureCollection", features: kept }),
          );
          layouts[c.slug] = { file: `${c.slug}.geojson`, ...summary, source: "osm-existing" };
          reused++;
          copied = true;
          break;
        }
      } catch {}
    }
    if (!copied && c.point) {
      toFetch.push(c);
    }
  }

  console.log(`Loaded ${courses.length} trip courses · reused=${reused} · already=${Object.keys(layouts).length - reused} · toFetch=${toFetch.length}`);

  function saveIndex() {
    const sorted = {};
    for (const k of Object.keys(layouts).sort()) sorted[k] = layouts[k];
    writeFileSync(
      INDEX_OUT,
      JSON.stringify(
        {
          compiledAt: new Date().toISOString().slice(0, 10),
          count: Object.keys(sorted).length,
          totalCourses: courses.length,
          layouts: sorted,
        },
        null,
        2,
      ) + "\n",
    );
  }

  let fetchedOk = 0;
  let fetchedEmpty = 0;
  const totalBatches = Math.ceil(toFetch.length / CHUNK);

  for (let b = 0; b < totalBatches; b++) {
    const batch = toFetch.slice(b * CHUNK, (b + 1) * CHUNK);
    try {
      const q = buildOverpassQuery(batch);
      const data = await queryOverpass(q);
      const elements = data?.elements || [];

      for (const c of batch) {
        const features = extractFeaturesForCourse(elements, c);
        const summary = summarizeFeatures(features);
        if (summary && (summary.greens >= 6 || summary.fairways >= 6)) {
          writeFileSync(
            resolve(OUT_DIR, `${c.slug}.geojson`),
            JSON.stringify({ type: "FeatureCollection", features }),
          );
          layouts[c.slug] = { file: `${c.slug}.geojson`, ...summary, source: "osm-overpass" };
          fetchedOk++;
        } else {
          fetchedEmpty++;
        }
      }
    } catch (err) {
      console.warn(`  Batch ${b + 1}/${totalBatches} failed: ${err.message}`);
    }

    if ((b + 1) % 5 === 0 || b + 1 === totalBatches) {
      saveIndex();
      console.log(
        `Batch ${b + 1}/${totalBatches} · layouts=${Object.keys(layouts).length} (+${fetchedOk} new, ${fetchedEmpty} unmapped)`,
      );
    }
    await sleep(1200);
  }

  saveIndex();
  console.log(`\nDone! Verified vector layouts: ${Object.keys(layouts).length}/${courses.length}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
