/* Grounded OpenStreetMap golf-course layout manifest & SVG projection helpers.
 *
 * Every layout in public/data/trip-layouts/<slug>.geojson is statically fetched
 * from OpenStreetMap (fairways, greens, bunkers, tees, water hazards, hole
 * centrelines) and validated for >= 6 greens or >= 6 fairways. */

export interface TripLayoutMeta {
  file: string;
  greens: number;
  fairways: number;
  bunkers: number;
  holes: number;
  water: number;
  bbox: [number, number, number, number]; // [minLon, minLat, maxLon, maxLat]
  source: string;
}

export interface TripLayoutsIndex {
  compiledAt: string;
  count: number;
  totalCourses: number;
  layouts: Record<string, TripLayoutMeta>;
}

export interface LayoutFeature {
  type: "Feature";
  properties: {
    k: "green" | "fairway" | "bunker" | "tee" | "water" | "hole" | "clubhouse";
    ref?: string;
    par?: number;
    hcp?: number;
  };
  geometry:
    | { type: "LineString"; coordinates: [number, number][] }
    | { type: "Polygon"; coordinates: [number, number][][] };
}

export interface LayoutGeoJSON {
  type: "FeatureCollection";
  features: LayoutFeature[];
}

export interface ProjectedLayout {
  width: number;
  height: number;
  /** Geodesic pixels-per-yard at the course's latitude for the scale bar. */
  pxPerYard: number;
  /** Chosen scale bar length in yards (e.g. 200, 300, 400). */
  scaleYards: number;
  /** Scale bar width in SVG pixels. */
  scalePx: number;
  polygons: {
    k: LayoutFeature["properties"]["k"];
    d: string;
  }[];
  holes: {
    ref: number | null;
    par: number | null;
    d: string;
    mid: { x: number; y: number };
    start: { x: number; y: number };
    end: { x: number; y: number };
  }[];
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export function parseTripLayoutsIndex(raw: unknown): TripLayoutsIndex {
  const empty: TripLayoutsIndex = { compiledAt: "", count: 0, totalCourses: 0, layouts: {} };
  if (!isObj(raw) || !isObj(raw.layouts)) return empty;
  const layouts: Record<string, TripLayoutMeta> = {};
  for (const [slug, v] of Object.entries(raw.layouts)) {
    if (!isObj(v) || typeof v.file !== "string" || !Array.isArray(v.bbox) || v.bbox.length !== 4) {
      continue;
    }
    layouts[slug] = {
      file: v.file,
      greens: typeof v.greens === "number" ? v.greens : 0,
      fairways: typeof v.fairways === "number" ? v.fairways : 0,
      bunkers: typeof v.bunkers === "number" ? v.bunkers : 0,
      holes: typeof v.holes === "number" ? v.holes : 0,
      water: typeof v.water === "number" ? v.water : 0,
      bbox: v.bbox as [number, number, number, number],
      source: typeof v.source === "string" ? v.source : "osm",
    };
  }
  return {
    compiledAt: typeof raw.compiledAt === "string" ? raw.compiledAt : "",
    count: Object.keys(layouts).length,
    totalCourses: typeof raw.totalCourses === "number" ? raw.totalCourses : Object.keys(layouts).length,
    layouts,
  };
}

/** Equirectangular local projection (accurate to < 0.05% across a 2 km golf course)
 *  fitting all golf features cleanly into an architectural SVG canvas. */
export function projectLayoutToSvg(
  gj: LayoutGeoJSON,
  width = 760,
  height = 460,
  pad = 36,
): ProjectedLayout | null {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  const golfKinds = new Set(["green", "fairway", "bunker", "tee", "hole", "clubhouse"]);
  const scanCoords = (coords: [number, number][]) => {
    for (const [lon, lat] of coords) {
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
  };

  for (const f of gj.features) {
    if (!golfKinds.has(f.properties?.k)) continue;
    if (f.geometry.type === "LineString") scanCoords(f.geometry.coordinates);
    else if (f.geometry.type === "Polygon" && f.geometry.coordinates[0]) {
      scanCoords(f.geometry.coordinates[0]);
    }
  }

  if (!Number.isFinite(minLon) || !Number.isFinite(minLat)) return null;

  const midLat = (minLat + maxLat) / 2;
  const cosLat = Math.cos((midLat * Math.PI) / 180) || 1;
  const spanM_X = Math.max(80, (maxLon - minLon) * 111_320 * cosLat);
  const spanM_Y = Math.max(80, (maxLat - minLat) * 110_540);

  const availW = width - pad * 2;
  const availH = height - pad * 2;
  const pxPerMeter = Math.min(availW / spanM_X, availH / spanM_Y);
  const drawnW = spanM_X * pxPerMeter;
  const drawnH = spanM_Y * pxPerMeter;
  const offX = (width - drawnW) / 2;
  const offY = (height - drawnH) / 2;

  const proj = ([lon, lat]: [number, number]): { x: number; y: number } => ({
    x: offX + (lon - minLon) * 111_320 * cosLat * pxPerMeter,
    y: offY + (maxLat - lat) * 110_540 * pxPerMeter,
  });

  const fmt = (n: number) => n.toFixed(1);
  const polygons: ProjectedLayout["polygons"] = [];
  const holes: ProjectedLayout["holes"] = [];

  for (const f of gj.features) {
    const k = f.properties?.k;
    if (!k) continue;
    if (f.geometry.type === "Polygon" && f.geometry.coordinates[0]?.length >= 3) {
      const pts = f.geometry.coordinates[0].map(proj);
      const d =
        pts.map((p, i) => `${i === 0 ? "M" : "L"}${fmt(p.x)},${fmt(p.y)}`).join("") + "Z";
      polygons.push({ k, d });
    } else if (f.geometry.type === "LineString" && k === "hole" && f.geometry.coordinates.length >= 2) {
      const pts = f.geometry.coordinates.map(proj);
      const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${fmt(p.x)},${fmt(p.y)}`).join("");
      // Midpoint along polyline
      const midIdx = Math.floor(pts.length / 2);
      const mid =
        pts.length === 2
          ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 }
          : pts[midIdx];
      const refNum = f.properties.ref ? Number(f.properties.ref) : null;
      holes.push({
        ref: refNum && Number.isInteger(refNum) && refNum >= 1 && refNum <= 18 ? refNum : null,
        par: typeof f.properties.par === "number" ? f.properties.par : null,
        d,
        mid,
        start: pts[0],
        end: pts[pts.length - 1],
      });
    }
  }

  // Paint order: water -> fairway -> tee -> bunker -> green -> clubhouse
  const order: Record<string, number> = {
    water: 0,
    fairway: 1,
    tee: 2,
    bunker: 3,
    green: 4,
    clubhouse: 5,
  };
  polygons.sort((a, b) => (order[a.k] ?? 9) - (order[b.k] ?? 9));

  const pxPerYard = pxPerMeter * 0.9144;
  // Choose a crisp round yardage scale bar between 80px and 170px wide
  const candidates = [100, 200, 300, 400, 500, 600];
  let scaleYards = 300;
  for (const yds of candidates) {
    const px = yds * pxPerYard;
    if (px >= 75 && px <= 175) {
      scaleYards = yds;
      break;
    }
  }
  const scalePx = Math.round(scaleYards * pxPerYard);

  return {
    width,
    height,
    pxPerYard,
    scaleYards,
    scalePx,
    polygons,
    holes,
  };
}
