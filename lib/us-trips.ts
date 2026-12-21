/* National Golf Trips — extending the California 100 weekend guides to all 50
 * states in the Union.
 *
 * California's 9 trips continue to live in `data/california-100.json` (along
 * with `california-100-geo.json` and `california-100-photos.json`) so there is
 * zero duplication. The other 49 states live in `data/us-trips.json` (with
 * `us-trips-geo.json` and `us-trips-photos.json`). This module parses the
 * national file and unifies all 50 states into one `UnifiedTripView` shape,
 * joined live against the golfer's played-facility spine.
 */

import type {
  California100,
  California100Geo,
  California100Photos,
  Fee,
  GeoPoint,
  GeoPrecision,
  Photo,
  RecordState,
  Tee,
  Trip,
} from "./california100";
import { located, tripPhotos, tripStops } from "./california100";
import type { SourceFacility } from "./course-history";
import { haversineMiles, type LonLat } from "./tile-map";

export type UsRegion =
  | "west"
  | "mountain-desert"
  | "midwest"
  | "south"
  | "mid-atlantic"
  | "new-england"
  | "canada-west"
  | "canada-east";

export type TripCountry = "US" | "CA";
export type TripSeason = "spring" | "summer" | "fall" | "winter";
export type TripTier = "flagship" | "regional";

export interface StateMeta {
  code: string;
  name: string;
  country: TripCountry;
  region: UsRegion;
  /** Grid column/row (0-indexed) on its country tile-grid cartogram. */
  col: number;
  row: number;
  /** Rough [minLon, minLat, maxLon, maxLat] bounding box for geocode sanity. */
  bbox: [number, number, number, number];
}

export const US_REGION_LABEL: Record<UsRegion, string> = {
  west: "West Coast & Pacific",
  "mountain-desert": "Mountain & Desert",
  midwest: "Midwest & Great Lakes",
  south: "South & Gulf",
  "mid-atlantic": "Mid-Atlantic",
  "new-england": "New England",
  "canada-west": "Western Canada",
  "canada-east": "Central & Atlantic Canada",
};

export const US_REGIONS: readonly UsRegion[] = [
  "west",
  "mountain-desert",
  "midwest",
  "south",
  "mid-atlantic",
  "new-england",
  "canada-west",
  "canada-east",
];

export const TRIP_SEASONS: readonly TripSeason[] = ["spring", "summer", "fall", "winter"];

/** All 50 US states with region, tile-grid coordinates (12 cols × 8 rows), and
 *  generous geographic bounding boxes used by `scripts/validate.mjs`. */
export const US_STATES: readonly StateMeta[] = [
  { code: "AK", name: "Alaska", country: "US", region: "west", col: 0, row: 0, bbox: [-179.5, 51.0, -129.5, 71.6] },
  { code: "ME", name: "Maine", country: "US", region: "new-england", col: 11, row: 0, bbox: [-71.2, 42.9, -66.8, 47.6] },

  { code: "WI", name: "Wisconsin", country: "US", region: "midwest", col: 6, row: 1, bbox: [-93.0, 42.4, -86.2, 47.2] },
  { code: "VT", name: "Vermont", country: "US", region: "new-england", col: 9, row: 1, bbox: [-73.5, 42.7, -71.4, 45.1] },
  { code: "NH", name: "New Hampshire", country: "US", region: "new-england", col: 10, row: 1, bbox: [-72.6, 42.6, -70.6, 45.4] },

  { code: "WA", name: "Washington", country: "US", region: "west", col: 1, row: 2, bbox: [-124.9, 45.5, -116.8, 49.1] },
  { code: "ID", name: "Idaho", country: "US", region: "mountain-desert", col: 2, row: 2, bbox: [-117.3, 41.9, -111.0, 49.1] },
  { code: "MT", name: "Montana", country: "US", region: "mountain-desert", col: 3, row: 2, bbox: [-116.1, 44.3, -104.0, 49.1] },
  { code: "ND", name: "North Dakota", country: "US", region: "midwest", col: 4, row: 2, bbox: [-104.1, 45.9, -96.5, 49.1] },
  { code: "MN", name: "Minnesota", country: "US", region: "midwest", col: 5, row: 2, bbox: [-97.3, 43.4, -89.4, 49.4] },
  { code: "IL", name: "Illinois", country: "US", region: "midwest", col: 6, row: 2, bbox: [-91.6, 36.9, -87.4, 42.6] },
  { code: "MI", name: "Michigan", country: "US", region: "midwest", col: 7, row: 2, bbox: [-90.5, 41.6, -82.1, 48.3] },
  { code: "NY", name: "New York", country: "US", region: "mid-atlantic", col: 8, row: 2, bbox: [-79.9, 40.4, -71.8, 45.1] },
  { code: "MA", name: "Massachusetts", country: "US", region: "new-england", col: 9, row: 2, bbox: [-73.6, 41.2, -69.8, 42.9] },
  { code: "RI", name: "Rhode Island", country: "US", region: "new-england", col: 10, row: 2, bbox: [-71.9, 41.1, -71.0, 42.1] },

  { code: "OR", name: "Oregon", country: "US", region: "west", col: 1, row: 3, bbox: [-124.7, 41.9, -116.4, 46.4] },
  { code: "NV", name: "Nevada", country: "US", region: "mountain-desert", col: 2, row: 3, bbox: [-120.1, 34.9, -114.0, 42.1] },
  { code: "WY", name: "Wyoming", country: "US", region: "mountain-desert", col: 3, row: 3, bbox: [-111.1, 40.9, -104.0, 45.1] },
  { code: "SD", name: "South Dakota", country: "US", region: "midwest", col: 4, row: 3, bbox: [-104.1, 42.4, -96.4, 46.0] },
  { code: "IA", name: "Iowa", country: "US", region: "midwest", col: 5, row: 3, bbox: [-96.7, 40.3, -90.1, 43.6] },
  { code: "IN", name: "Indiana", country: "US", region: "midwest", col: 6, row: 3, bbox: [-88.2, 37.7, -84.7, 41.8] },
  { code: "OH", name: "Ohio", country: "US", region: "midwest", col: 7, row: 3, bbox: [-84.9, 38.4, -80.5, 42.0] },
  { code: "PA", name: "Pennsylvania", country: "US", region: "mid-atlantic", col: 8, row: 3, bbox: [-80.6, 39.7, -74.6, 42.3] },
  { code: "NJ", name: "New Jersey", country: "US", region: "mid-atlantic", col: 9, row: 3, bbox: [-75.6, 38.9, -73.8, 41.4] },
  { code: "CT", name: "Connecticut", country: "US", region: "new-england", col: 10, row: 3, bbox: [-73.8, 40.9, -71.7, 42.1] },

  { code: "CA", name: "California", country: "US", region: "west", col: 1, row: 4, bbox: [-124.6, 32.4, -114.1, 42.1] },
  { code: "UT", name: "Utah", country: "US", region: "mountain-desert", col: 2, row: 4, bbox: [-114.1, 36.9, -109.0, 42.1] },
  { code: "CO", name: "Colorado", country: "US", region: "mountain-desert", col: 3, row: 4, bbox: [-109.1, 36.9, -102.0, 41.1] },
  { code: "NE", name: "Nebraska", country: "US", region: "midwest", col: 4, row: 4, bbox: [-104.1, 39.9, -95.2, 43.1] },
  { code: "MO", name: "Missouri", country: "US", region: "midwest", col: 5, row: 4, bbox: [-95.8, 35.9, -89.0, 40.7] },
  { code: "KY", name: "Kentucky", country: "US", region: "south", col: 6, row: 4, bbox: [-89.6, 36.4, -81.9, 39.2] },
  { code: "WV", name: "West Virginia", country: "US", region: "mid-atlantic", col: 7, row: 4, bbox: [-82.7, 37.1, -77.7, 40.7] },
  { code: "VA", name: "Virginia", country: "US", region: "mid-atlantic", col: 8, row: 4, bbox: [-83.8, 36.5, -75.2, 39.5] },
  { code: "MD", name: "Maryland", country: "US", region: "mid-atlantic", col: 9, row: 4, bbox: [-79.6, 37.9, -75.0, 39.8] },
  { code: "DE", name: "Delaware", country: "US", region: "mid-atlantic", col: 10, row: 4, bbox: [-75.8, 38.4, -75.0, 39.9] },

  { code: "AZ", name: "Arizona", country: "US", region: "mountain-desert", col: 2, row: 5, bbox: [-114.9, 31.3, -109.0, 37.1] },
  { code: "NM", name: "New Mexico", country: "US", region: "mountain-desert", col: 3, row: 5, bbox: [-109.1, 31.3, -103.0, 37.1] },
  { code: "KS", name: "Kansas", country: "US", region: "midwest", col: 4, row: 5, bbox: [-102.1, 36.9, -94.5, 40.1] },
  { code: "AR", name: "Arkansas", country: "US", region: "south", col: 5, row: 5, bbox: [-94.7, 33.0, -89.6, 36.6] },
  { code: "TN", name: "Tennessee", country: "US", region: "south", col: 6, row: 5, bbox: [-90.4, 34.9, -81.6, 36.7] },
  { code: "NC", name: "North Carolina", country: "US", region: "south", col: 7, row: 5, bbox: [-84.4, 33.8, -75.4, 36.6] },
  { code: "SC", name: "South Carolina", country: "US", region: "south", col: 8, row: 5, bbox: [-83.4, 32.0, -78.5, 35.3] },

  { code: "OK", name: "Oklahoma", country: "US", region: "south", col: 4, row: 6, bbox: [-103.1, 33.6, -94.4, 37.1] },
  { code: "LA", name: "Louisiana", country: "US", region: "south", col: 5, row: 6, bbox: [-94.1, 28.9, -88.8, 33.1] },
  { code: "MS", name: "Mississippi", country: "US", region: "south", col: 6, row: 6, bbox: [-91.7, 30.1, -88.0, 35.1] },
  { code: "AL", name: "Alabama", country: "US", region: "south", col: 7, row: 6, bbox: [-88.5, 30.1, -84.8, 35.1] },
  { code: "GA", name: "Georgia", country: "US", region: "south", col: 8, row: 6, bbox: [-85.7, 30.3, -80.8, 35.1] },

  { code: "HI", name: "Hawaii", country: "US", region: "west", col: 0, row: 7, bbox: [-160.5, 18.8, -154.7, 22.3] },
  { code: "TX", name: "Texas", country: "US", region: "south", col: 4, row: 7, bbox: [-106.7, 25.8, -93.5, 36.6] },
  { code: "FL", name: "Florida", country: "US", region: "south", col: 8, row: 7, bbox: [-87.7, 24.4, -79.9, 31.1] },
];

/** All 10 Canadian provinces, laid west-to-east across a 10-column band. */
export const CA_PROVINCES: readonly StateMeta[] = [
  { code: "BC", name: "British Columbia", country: "CA", region: "canada-west", col: 0, row: 0, bbox: [-139.1, 48.2, -114.0, 60.1] },
  { code: "AB", name: "Alberta", country: "CA", region: "canada-west", col: 1, row: 0, bbox: [-120.1, 48.9, -110.0, 60.1] },
  { code: "SK", name: "Saskatchewan", country: "CA", region: "canada-west", col: 2, row: 0, bbox: [-110.1, 48.9, -101.3, 60.1] },
  { code: "MB", name: "Manitoba", country: "CA", region: "canada-west", col: 3, row: 0, bbox: [-102.1, 48.9, -88.9, 60.1] },
  { code: "ON", name: "Ontario", country: "CA", region: "canada-east", col: 4, row: 0, bbox: [-95.2, 41.6, -74.3, 56.9] },
  { code: "QC", name: "Quebec", country: "CA", region: "canada-east", col: 5, row: 0, bbox: [-79.8, 44.9, -57.1, 62.6] },
  { code: "NB", name: "New Brunswick", country: "CA", region: "canada-east", col: 6, row: 0, bbox: [-69.1, 44.5, -63.7, 48.1] },
  { code: "NS", name: "Nova Scotia", country: "CA", region: "canada-east", col: 7, row: 0, bbox: [-66.5, 43.3, -59.6, 47.1] },
  { code: "PE", name: "Prince Edward Island", country: "CA", region: "canada-east", col: 8, row: 0, bbox: [-64.5, 45.9, -61.9, 47.1] },
  { code: "NL", name: "Newfoundland & Labrador", country: "CA", region: "canada-east", col: 9, row: 0, bbox: [-67.9, 46.5, -52.5, 60.4] },
];

export const ALL_JURISDICTIONS: readonly StateMeta[] = [...US_STATES, ...CA_PROVINCES];

export const STATE_BY_CODE = new Map<string, StateMeta>(ALL_JURISDICTIONS.map((s) => [s.code, s]));

/* ── data file shapes ─────────────────────────────────────────────────────── */

export interface UsCourse {
  slug: string;
  name: string;
  state: string;
  locality: string;
  architect: string | null;
  access: string[];
  fee: Fee;
  tee: Tee;
  highlight: string;
  url: string;
  facilitySlug: string | null;
  layoutSlug: string | null;
  provenance: {
    checked: string;
    source: string;
    note: string | null;
  };
}

export interface UsTrip extends Trip {
  state: string;
  tier: TripTier;
  seasons: TripSeason[];
}

export interface UsTripsFile {
  compiledAt: string;
  access: Record<string, string>;
  courses: UsCourse[];
  trips: UsTrip[];
}

export interface UsTripsGeo {
  points: Record<string, GeoPoint>;
  airports: Record<string, GeoPoint>;
}

export interface UsTripsPhotos {
  licenses: Record<string, string | null>;
  photos: Photo[];
}

/* ── runtime parsers ──────────────────────────────────────────────────────── */

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null;
const numOrNull = (x: unknown) => x === null || (typeof x === "number" && Number.isFinite(x));
const strOrNull = (x: unknown) => x === null || typeof x === "string";
const strArr = (x: unknown): x is string[] => Array.isArray(x) && x.every((s) => typeof s === "string");
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const IATA_RE = /^[A-Z]{3}$/;
const SEASON_SET: ReadonlySet<string> = new Set(TRIP_SEASONS);
const PRECISION_SET: ReadonlySet<string> = new Set([
  "course_feature",
  "osm_polygon",
  "seed",
  "named_place",
  "city_centroid",
  "aerodrome",
  "manual",
]);

function isUsCourse(x: unknown): x is UsCourse {
  if (!isObj(x)) return false;
  if (typeof x.slug !== "string" || !SLUG_RE.test(x.slug)) return false;
  if (typeof x.name !== "string" || !x.name) return false;
  if (typeof x.state !== "string" || !STATE_BY_CODE.has(x.state)) return false;
  if (typeof x.locality !== "string" || !x.locality) return false;
  if (!strOrNull(x.architect)) return false;
  if (!strArr(x.access) || x.access.length === 0) return false;
  const fee = x.fee;
  if (!isObj(fee) || !numOrNull(fee.low) || !numOrNull(fee.high) || !strOrNull(fee.note)) return false;
  const tee = x.tee;
  if (!isObj(tee) || !numOrNull(tee.yards) || !numOrNull(tee.slope) || !numOrNull(tee.rating) || !strOrNull(tee.name)) {
    return false;
  }
  if (typeof x.highlight !== "string" || !x.highlight) return false;
  if (typeof x.url !== "string" || !/^https?:\/\//.test(x.url)) return false;
  if (!strOrNull(x.facilitySlug) || !strOrNull(x.layoutSlug)) return false;
  const p = x.provenance;
  if (!isObj(p) || typeof p.checked !== "string" || typeof p.source !== "string" || !strOrNull(p.note)) return false;
  return true;
}

function isUsTrip(x: unknown): x is UsTrip {
  if (!isObj(x)) return false;
  if (typeof x.slug !== "string" || !SLUG_RE.test(x.slug)) return false;
  if (typeof x.state !== "string" || !STATE_BY_CODE.has(x.state)) return false;
  if (x.tier !== "flagship" && x.tier !== "regional") return false;
  if (!strArr(x.seasons) || x.seasons.length === 0 || !x.seasons.every((s) => SEASON_SET.has(s))) return false;
  for (const k of ["title", "tagline", "when", "base", "story"]) {
    if (typeof x[k] !== "string" || !x[k]) return false;
  }
  if (!Number.isInteger(x.nights) || (x.nights as number) < 1) return false;
  const a = x.airport;
  if (!isObj(a) || typeof a.code !== "string" || !IATA_RE.test(a.code)) return false;
  if (typeof a.name !== "string" || typeof a.drive !== "string" || !strOrNull(a.note)) return false;
  if (!strArr(x.courses) || x.courses.length < 2 || x.courses.length > 3) return false;
  return strArr(x.days);
}

export function parseUsTrips(raw: unknown): UsTripsFile {
  if (!isObj(raw)) throw new Error("us-trips.json is not an object");
  const access: Record<string, string> = {};
  if (isObj(raw._access)) {
    for (const [k, v] of Object.entries(raw._access)) if (typeof v === "string") access[k] = v;
  }
  return {
    compiledAt: typeof raw.compiledAt === "string" ? raw.compiledAt : "",
    access,
    courses: (Array.isArray(raw.courses) ? raw.courses : []).filter(isUsCourse),
    trips: (Array.isArray(raw.trips) ? raw.trips : []).filter(isUsTrip),
  };
}

function isGeoPoint(x: unknown): x is GeoPoint {
  if (!isObj(x) || !numOrNull(x.lat) || !numOrNull(x.lon)) return false;
  if (!(x.precision === null || PRECISION_SET.has(x.precision as string))) return false;
  return (
    typeof x.source === "string" &&
    strOrNull(x.display) &&
    strOrNull(x.osmId) &&
    strOrNull(x.query) &&
    strOrNull(x.checked)
  );
}

function pointMap(x: unknown): Record<string, GeoPoint> {
  const out: Record<string, GeoPoint> = {};
  if (isObj(x)) for (const [k, v] of Object.entries(x)) if (isGeoPoint(v)) out[k] = v;
  return out;
}

export function parseUsTripsGeo(raw: unknown): UsTripsGeo {
  if (!isObj(raw)) throw new Error("us-trips-geo.json is not an object");
  return { points: pointMap(raw.points), airports: pointMap(raw.airports) };
}

const PHOTO_ROLE_SET: ReadonlySet<string> = new Set(["hero", "course", "gallery"]);

function isPhoto(x: unknown): x is Photo {
  if (!isObj(x) || typeof x.file !== "string" || typeof x.caption !== "string") return false;
  const of = x.of;
  if (!isObj(of) || (of.kind !== "trip" && of.kind !== "course") || typeof of.slug !== "string") return false;
  if (!PHOTO_ROLE_SET.has(x.role as string)) return false;
  if (!Number.isInteger(x.width) || !Number.isInteger(x.height)) return false;
  const src = x.source;
  if (!isObj(src) || typeof src.title !== "string" || typeof src.page !== "string" || typeof src.author !== "string") {
    return false;
  }
  return (
    typeof src.license === "string" &&
    strOrNull(src.licenseUrl) &&
    strOrNull(src.taken) &&
    typeof src.fetched === "string"
  );
}

export function parseUsTripsPhotos(raw: unknown): UsTripsPhotos {
  if (!isObj(raw)) throw new Error("us-trips-photos.json is not an object");
  const licenses: Record<string, string | null> = {};
  if (isObj(raw.licenses)) {
    for (const [k, v] of Object.entries(raw.licenses)) if (strOrNull(v)) licenses[k] = v as string | null;
  }
  return { licenses, photos: (Array.isArray(raw.photos) ? raw.photos : []).filter(isPhoto) };
}

/* ── unified 50-state view ────────────────────────────────────────────────── */

export interface UnifiedCourseRow {
  slug: string;
  name: string;
  state: string;
  locality: string;
  architect: string | null;
  access: string[];
  fee: Fee;
  tee: Tee;
  highlight: string | null;
  url: string | null;
  /** California 100 rank when sourced from california-100.json; null otherwise. */
  caRank: number | null;
  value: string | null;
  driveLabel: string | null;
  statePlayed: RecordState;
  timesPlayed: number;
  avgScore: number | null;
  facilityName: string | null;
  layoutName: string | null;
}

export interface UnifiedTripStop {
  kind: "airport" | "course";
  /** Airport IATA code, CA rank ("1"), or course order ("1", "2", "3"). */
  label: string;
  name: string;
  point: LonLat;
  precision: GeoPrecision | null;
  milesFromPrev: number | null;
}

export interface UnifiedTripPhotos {
  basePath: string;
  hero: Photo | null;
  byCourse: Record<string, Photo[]>;
  gallery: Photo[];
}

export interface UnifiedTripView {
  trip: UsTrip;
  source: "california-100" | "us-trips";
  stateMeta: StateMeta;
  courses: UnifiedCourseRow[];
  played: number;
  fee: { low: number | null; high: number | null };
  driveFromSf: string | null;
  stops: UnifiedTripStop[];
  photos: UnifiedTripPhotos;
}

export interface StateSummary {
  state: StateMeta;
  tripCount: number;
  courseCount: number;
  playedCount: number;
  flagshipSlug: string | null;
}

export interface AllUsTrips {
  trips: UnifiedTripView[];
  bySlug: Map<string, UnifiedTripView>;
  byState: Map<string, UnifiedTripView[]>;
  states: StateSummary[];
  statesCovered: number;
  statesPlayed: number;
  provincesCovered: number;
  provincesPlayed: number;
  totalCourses: number;
  totalPlayed: number;
  totalNights: number;
}

const CA_TRIP_SEASONS: Record<string, TripSeason[]> = {
  "mackenzie-weekend": ["spring", "summer", "fall", "winter"],
  "pebble-once": ["spring", "fall", "summer"],
  truckee: ["summer", "fall"],
  "lost-sierra": ["summer", "fall"],
  coachella: ["winter", "spring", "fall"],
  "san-diego-coast": ["spring", "summer", "fall", "winter"],
  "sf-city-coast": ["spring", "fall", "summer"],
  "central-coast-wine": ["spring", "summer", "fall", "winter"],
  "ojai-ventura": ["spring", "fall", "winter"],
};

function joinCourseRecord(
  c: UsCourse,
  facilities: Map<string, SourceFacility>,
): UnifiedCourseRow {
  const f = c.facilitySlug ? (facilities.get(c.facilitySlug) ?? null) : null;
  let statePlayed: RecordState = "unplayed";
  let timesPlayed = 0;
  let avgScore: number | null = null;
  let layoutName: string | null = null;

  if (f) {
    if (c.layoutSlug !== null) {
      const l = f.layouts.find((x) => x.slug === c.layoutSlug);
      if (l) {
        statePlayed = l.played ? "played" : "unplayed";
        timesPlayed = l.timesPlayed;
        avgScore = l.avgScore;
        layoutName = l.grintLayoutName;
      } else {
        statePlayed = f.played ? "facility-played" : "unplayed";
        const held = f.layouts.filter((x) => x.played);
        layoutName = held.length === 1 ? held[0].grintLayoutName : null;
      }
    } else if (f.layouts.length === 1) {
      const l = f.layouts[0];
      statePlayed = l.played ? "played" : "unplayed";
      timesPlayed = l.timesPlayed;
      avgScore = l.avgScore;
      layoutName = l.grintLayoutName;
    } else {
      statePlayed = f.played ? "facility-played" : "unplayed";
    }
  }

  return {
    slug: c.slug,
    name: c.name,
    state: c.state,
    locality: c.locality,
    architect: c.architect,
    access: c.access,
    fee: c.fee,
    tee: c.tee,
    highlight: c.highlight,
    url: c.url,
    caRank: null,
    value: null,
    driveLabel: null,
    statePlayed,
    timesPlayed,
    avgScore,
    facilityName: f?.name ?? null,
    layoutName,
  };
}

function buildUsStops(
  trip: UsTrip,
  courses: UnifiedCourseRow[],
  geo: UsTripsGeo | null,
): UnifiedTripStop[] {
  if (!geo) return [];
  const airport = geo.airports[trip.airport.code];
  if (!located(airport)) return [];
  const stops: UnifiedTripStop[] = [
    {
      kind: "airport",
      label: trip.airport.code,
      name: trip.airport.name,
      point: { lon: airport.lon, lat: airport.lat },
      precision: airport.precision,
      milesFromPrev: null,
    },
  ];
  for (let i = 0; i < courses.length; i++) {
    const c = courses[i];
    const p = geo.points[c.slug];
    if (!located(p)) return [];
    const prev = stops[stops.length - 1].point;
    const point = { lon: p.lon, lat: p.lat };
    stops.push({
      kind: "course",
      label: String(i + 1),
      name: c.name,
      point,
      precision: p.precision,
      milesFromPrev: Math.round(haversineMiles(prev, point)),
    });
  }
  return stops;
}

function buildUsPhotos(
  tripSlug: string,
  courses: UnifiedCourseRow[],
  photos: UsTripsPhotos | null,
): UnifiedTripPhotos {
  const out: UnifiedTripPhotos = {
    basePath: "/trips/photos",
    hero: null,
    byCourse: {},
    gallery: [],
  };
  if (!photos) return out;
  for (const ph of photos.photos) {
    if (ph.of.kind === "trip" && ph.of.slug === tripSlug) {
      if (ph.role === "hero" && out.hero === null) out.hero = ph;
      else out.gallery.push(ph);
    }
  }
  for (const c of courses) {
    const mine = photos.photos.filter((ph) => ph.of.kind === "course" && ph.of.slug === c.slug);
    if (mine.length) out.byCourse[c.slug] = mine;
  }
  return out;
}

/** Combine California's 9 trips (from california-100.json) and the other 49
 *  states (from us-trips.json) into one unified 50-state trip catalog. */
export function joinAllUsTrips({
  california,
  caGeo,
  caPhotos,
  usFile,
  usGeo,
  usPhotos,
  facilities,
}: {
  california: California100 | null;
  caGeo: California100Geo | null;
  caPhotos: California100Photos | null;
  usFile: UsTripsFile | null;
  usGeo: UsTripsGeo | null;
  usPhotos: UsTripsPhotos | null;
  facilities: Map<string, SourceFacility>;
}): AllUsTrips {
  const trips: UnifiedTripView[] = [];
  const caMeta = STATE_BY_CODE.get("CA")!;

  // 1. Adapt California's 9 trips
  if (california) {
    for (let idx = 0; idx < california.trips.length; idx++) {
      const tv = california.trips[idx];
      const caStops = tripStops(tv, caGeo);
      const caPh = tripPhotos(tv, caPhotos);
      const courses: UnifiedCourseRow[] = tv.rows.map((r) => ({
        slug: r.entry.slug,
        name: r.entry.name,
        state: "CA",
        locality: r.entry.locality,
        architect: r.entry.architect,
        access: r.entry.access,
        fee: r.entry.fee,
        tee: r.entry.tee,
        highlight: r.entry.valueNote,
        url: null,
        caRank: r.entry.rank,
        value: r.entry.value,
        driveLabel: r.entry.drive.label,
        statePlayed: r.state,
        timesPlayed: r.timesPlayed,
        avgScore: r.avgScore,
        facilityName: r.facilityName,
        layoutName: r.layoutName,
      }));
      trips.push({
        trip: {
          ...tv.trip,
          state: "CA",
          tier: idx === 0 ? "flagship" : "regional",
          seasons: CA_TRIP_SEASONS[tv.trip.slug] ?? ["spring", "fall"],
        },
        source: "california-100",
        stateMeta: caMeta,
        courses,
        played: tv.played,
        fee: tv.fee,
        driveFromSf: tv.drive.label,
        stops: caStops.map((s) => ({
          kind: s.kind,
          label: s.label,
          name: s.name,
          point: s.point,
          precision: s.precision,
          milesFromPrev: s.milesFromPrev,
        })),
        photos: {
          basePath: "/california/photos",
          hero: caPh.hero,
          byCourse: caPh.byCourse,
          gallery: caPh.gallery,
        },
      });
    }
  }

  // 2. Add the 49 other states from us-trips.json
  if (usFile) {
    const courseBySlug = new Map(usFile.courses.map((c) => [c.slug, c]));
    for (const t of usFile.trips) {
      const meta = STATE_BY_CODE.get(t.state);
      if (!meta) continue;
      const found = t.courses.map((s) => courseBySlug.get(s) ?? null);
      if (found.some((c) => c === null)) continue;
      const courses = (found as UsCourse[]).map((c) => joinCourseRecord(c, facilities));
      const lows = courses.map((c) => c.fee.low ?? c.fee.high);
      const highs = courses.map((c) => c.fee.high ?? c.fee.low);
      const sum = (xs: (number | null)[]) =>
        xs.every((x) => x !== null) ? (xs as number[]).reduce((a, b) => a + b, 0) : null;
      trips.push({
        trip: t,
        source: "us-trips",
        stateMeta: meta,
        courses,
        played: courses.filter((c) => c.statePlayed === "played").length,
        fee: { low: sum(lows), high: sum(highs) },
        driveFromSf: null,
        stops: buildUsStops(t, courses, usGeo),
        photos: buildUsPhotos(t.slug, courses, usPhotos),
      });
    }
  }

  // Sort alphabetically by state name, flagship first within each state
  trips.sort(
    (a, b) =>
      a.stateMeta.name.localeCompare(b.stateMeta.name) ||
      (a.trip.tier === "flagship" ? 0 : 1) - (b.trip.tier === "flagship" ? 0 : 1) ||
      a.trip.title.localeCompare(b.trip.title),
  );

  const bySlug = new Map(trips.map((t) => [t.trip.slug, t]));
  const byState = new Map<string, UnifiedTripView[]>();
  for (const t of trips) {
    const arr = byState.get(t.trip.state) ?? [];
    arr.push(t);
    byState.set(t.trip.state, arr);
  }

  const states: StateSummary[] = [...ALL_JURISDICTIONS]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((state) => {
      const list = byState.get(state.code) ?? [];
      const seenCourses = new Set<string>();
      const playedCourses = new Set<string>();
      for (const t of list) {
        for (const c of t.courses) {
          seenCourses.add(c.slug);
          if (c.statePlayed === "played") playedCourses.add(c.slug);
        }
      }
      return {
        state,
        tripCount: list.length,
        courseCount: seenCourses.size,
        playedCount: playedCourses.size,
        flagshipSlug: list[0]?.trip.slug ?? null,
      };
    });

  const uniqueCourses = new Set<string>();
  const uniquePlayed = new Set<string>();
  for (const t of trips) {
    for (const c of t.courses) {
      uniqueCourses.add(c.slug);
      if (c.statePlayed === "played") uniquePlayed.add(c.slug);
    }
  }

  const usStates = states.filter((s) => s.state.country === "US");
  const caProvinces = states.filter((s) => s.state.country === "CA");

  return {
    trips,
    bySlug,
    byState,
    states,
    statesCovered: usStates.filter((s) => s.tripCount > 0).length,
    statesPlayed: usStates.filter((s) => s.playedCount > 0).length,
    provincesCovered: caProvinces.filter((s) => s.tripCount > 0).length,
    provincesPlayed: caProvinces.filter((s) => s.playedCount > 0).length,
    totalCourses: uniqueCourses.size,
    totalPlayed: uniquePlayed.size,
    totalNights: trips.reduce((n, t) => n + t.trip.nights, 0),
  };
}
