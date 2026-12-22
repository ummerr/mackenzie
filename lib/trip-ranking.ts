/* Deterministic Trip Power Ranking (#1..#101) & Location-Tailored Scoring.
 *
 * Every North American trip is ranked against every other trip on four
 * transparent 0–10 pillars:
 *   - pedigree (65%):  course architecture, championship heritage, and drama
 *   - value (12%):     quality-to-peak-green-fee ratio
 *   - logistics (13%): airport drive + tight inter-course routing
 *   - season (10%):    playable months + 3-course weekend completeness
 *
 * When a visitor sets their own home location (lat/lon), we compute great-circle
 * distance, realistic drive vs flight time, travel bucket ("drivable" | "quick-flight"
 * | "long-haul"), and a personalized "For You" score blending overall trip
 * quality (72%) with weekend reachability from their home (28%).
 */

import { haversineMiles, type LonLat } from "./tile-map";
import type { UnifiedTripView } from "./us-trips";

export interface TripScoreBreakdown {
  /** Composite 0–100 score. */
  total: number;
  /** 1-based overall rank across all trips (#1..#101). */
  rank: number;
  /** Tier badge derived from score. */
  tier: "S" | "A+" | "A" | "A-" | "B+" | "B";
  /** Individual 0–10 component scores. */
  components: {
    pedigree: number;
    value: number;
    logistics: number;
    season: number;
  };
}

export type TravelBucket = "drivable" | "quick-flight" | "long-haul";

export interface HomeLocation {
  label: string;
  lat: number;
  lon: number;
}

export interface TravelEstimate {
  /** Straight-line miles from home to the trip's first course. */
  miles: number;
  /** Approximate road miles (~1.18× straight-line). */
  driveMiles: number;
  /** Estimated door-to-first-tee minutes (drive if <= 340 mi, else flight + airport drive). */
  minutes: number;
  /** Human-readable travel summary, e.g. "2h 15m drive" or "3h 10m flight". */
  label: string;
  /** Mode of travel implied by distance. */
  mode: "drive" | "flight";
  bucket: TravelBucket;
  /** 0–10 reachability score for a 2–3 night weekend trip. */
  reachScore: number;
}

/** Curated pedigree scores (0–10) reflecting architectural significance,
 *  public-access stature, and top-100 concentration. Any trip not listed
 *  falls back cleanly to 7.6 (flagship) or 7.1 (regional). */
const PEDIGREE_BY_SLUG: Record<string, number> = {
  // Tier S: All-time North American pilgrimages (9.4 – 10.0)
  "bandon-dunes-pilgrimage": 10.0,
  "pebble-once": 9.9,
  "pinehurst-sandhills-flagship": 9.8,
  "ns-cabot-cape-breton": 9.7,
  "kohler-erin-hills": 9.6,
  "sand-valley-central-wisconsin": 9.5,
  "kiawah-charleston-coast-flagship": 9.5,
  "streamsong-central-florida-flagship": 9.4,

  // Tier A+: Iconic destination weekends (8.8 – 9.3)
  "ab-banff-kananaskis-rockies": 9.3,
  "northern-michigan-dunes": 9.2,
  "mackenzie-weekend": 9.1,
  "long-island-public-legends": 9.1,
  "southern-pines-ross-classics": 9.0,
  "maui-kapalua-wailea": 9.0,
  "puget-sound-chambers-bay": 9.0,
  "st-george-red-rock": 8.9,
  "hilton-head-lowcountry": 8.9,
  "sea-island-golden-isles-flagship": 8.9,
  "bc-whistler-sea-to-sky": 8.8,
  "ozarks-big-cedar-lodge": 8.8,
  "chattanooga-cumberland-plateau": 8.8,
  "french-lick-southern-indiana": 8.8,

  // Tier A: Premier regional & flagship trips (8.2 – 8.7)
  "san-diego-coast": 8.7,
  "coachella": 8.7,
  "jacksonville-ponte-vedra": 8.7,
  "myrtle-beach-pawleys-island-classics": 8.7,
  "on-muskoka-canadian-shield": 8.7,
  "scottsdale-desert-classics": 8.6,
  "bend-high-desert": 8.6,
  "central-washington-gamble-sands": 8.6,
  "wisconsin-classics-value": 8.6,
  "big-island-kohala-coast": 8.6,
  "las-vegas-desert-drama": 8.5,
  "lake-tahoe-south-shore": 8.5,
  "colorado-front-range": 8.5,
  "greenbrier-mountain-state": 8.5,
  "blue-ridge-virginia-highlands": 8.5,
  "pe-prince-edward-island": 8.5,
  "petoskey-bay-harbor": 8.4,
  "laurel-highlands-western-pa": 8.4,
  "ab-jasper-edmonton": 8.4,
  "bc-kootenay-rockies": 8.4,
  "bc-okanagan-kelowna": 8.4,
  "nebraska-sandhills-public": 8.4,
  "rtj-birmingham-prattville": 8.4,
  "truckee": 8.3,
  "lost-sierra": 8.3,
  "sf-city-coast": 8.3,
  "rocky-mountain-altitude-vail": 8.3,
  "coeur-dalene-north-idaho": 8.3,
  "santa-fe-albuquerque-high-desert": 8.3,
  "iron-range-northwoods": 8.3,
  "on-caledon-niagara": 8.3,
  "qc-mont-tremblant-laurentians": 8.3,
  "williamsburg-tidewater": 8.3,
  "atlantic-city-jersey-shore": 8.2,
  "berkshires-pioneer-valley": 8.2,
  "austin-hill-country": 8.2,
  "san-antonio-hill-country": 8.2,
  "lake-oconee-atlanta-public": 8.2,
  "chicagoland-public-gems": 8.2,
  "mississippi-gulf-coast": 8.2,
  "ocean-city-chesapeake": 8.2,
  "plymouth-cape-cod": 8.2,

  // Strong state & province flagships (7.6 – 8.1)
  "wasatch-park-city-mountain": 8.1,
  "phoenix-value-tour-stops": 8.1,
  "sedona-red-rocks": 8.1,
  "flathead-valley-glacier": 8.1,
  "jackson-hole-tetons": 8.1,
  "central-ohio-public-classics": 8.1,
  "badlands-prairie-links": 8.1,
  "asheville-blue-ridge-mountains": 8.1,
  "orlando-winter-park-classics": 8.1,
  "new-orleans-bayou-oaks": 8.1,
  "maine-mountains-lakes": 8.1,
  "qc-charlevoix-quebec-city": 8.1,
  "ns-halifax-northumberland": 8.0,
  "on-georgian-bay-cobble-beach": 8.0,
  "sk-saskatoon-prairie-boreal": 8.0,
  "central-coast-wine": 8.0,
  "ojai-ventura": 8.0,
  "portland-public-classics": 8.0,
  "ann-arbor-mackenzie-heartland": 8.0,
  "northwest-illinois-mississippi-river": 8.0,
  "upstate-central-ny": 8.0,
  "white-mountains-lakes": 8.0,
  "vermont-green-mountains": 7.9,
  "southeastern-connecticut": 7.9,
  "newport-narragansett-bay": 7.9,
  "delaware-beaches": 7.9,
  "lancaster-eastern-pa": 7.9,
  "flint-hills-kansas-city": 7.9,
  "central-iowa-des-moines": 7.9,
  "black-hills-rapid-city": 7.9,
  "bourbon-country-ky": 7.9,
  "hot-springs-ozarks": 7.9,
  "tulsa-grand-lake": 7.9,
  "nb-st-andrews-fundy": 7.9,
  "nl-humber-valley-newfoundland": 7.9,
  "mb-riding-mountain-winnipeg": 7.8,
  "anchorage-midnight-sun": 7.8,
};

/** Parse airport drive string like "15m", "1h 15m", "2h 10m" into minutes. */
export function parseDriveMinutes(drive: string): number {
  const h = drive.match(/(\d+)\s*h/i);
  const m = drive.match(/(\d+)\s*m/i);
  if (h || m) return (h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0);
  return 45;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function tierForScore(score: number): TripScoreBreakdown["tier"] {
  if (score >= 89) return "S";
  if (score >= 84) return "A+";
  if (score >= 79) return "A";
  if (score >= 75) return "A-";
  if (score >= 71) return "B+";
  return "B";
}

/** Rank every trip in `trips` against each other (returns Map by trip slug). */
export function rankAllTrips(trips: UnifiedTripView[]): Map<string, TripScoreBreakdown> {
  const raw: { slug: string; breakdown: Omit<TripScoreBreakdown, "rank"> }[] = trips.map((t) => {
    const pedigree =
      PEDIGREE_BY_SLUG[t.trip.slug] ?? (t.trip.tier === "flagship" ? 7.8 : 7.3);

    // Value: quality per dollar of peak-weighted green fee (35% low + 65% high)
    // so 115°F off-season desert rates don't disguise true peak-season cost.
    const effFee =
      t.fee.low !== null && t.fee.high !== null
        ? t.fee.low * 0.35 + t.fee.high * 0.65
        : (t.fee.high ?? t.fee.low ?? 450);
    const perRound = effFee / Math.max(1, t.courses.length);
    const rawValue = 10.0 - (perRound / 100) * 1.0 + (pedigree - 8.0) * 0.4;
    const value = Number(clamp(rawValue, 4.5, 9.8).toFixed(1));

    // Logistics: airport drive + inter-course hops
    const airportMin = parseDriveMinutes(t.trip.airport.drive);
    const courseHops = t.stops
      .slice(2)
      .reduce((sum, s) => sum + (s.milesFromPrev ?? 0), 0);
    const airportScore = clamp(10 - (airportMin - 15) / 22, 5.5, 9.8);
    const clusterScore = clamp(10 - courseHops / 30, 5.5, 9.8);
    const logistics = Number((airportScore * 0.55 + clusterScore * 0.45).toFixed(1));

    // Seasonality + 3-course completeness
    const seasonCount = t.trip.seasons.length;
    const seasonBase = seasonCount >= 4 ? 9.5 : seasonCount === 3 ? 8.7 : seasonCount === 2 ? 7.8 : 6.6;
    const completeness = t.courses.length >= 3 ? 0.3 : -0.3;
    const season = Number(clamp(seasonBase + completeness, 6.0, 9.8).toFixed(1));

    const total = Number(
      ((pedigree * 0.65 + value * 0.12 + logistics * 0.13 + season * 0.10) * 10).toFixed(1),
    );

    return {
      slug: t.trip.slug,
      breakdown: {
        total,
        tier: tierForScore(total),
        components: { pedigree, value, logistics, season },
      },
    };
  });

  // Sort descending by total score, tie-break by pedigree then slug
  raw.sort(
    (a, b) =>
      b.breakdown.total - a.breakdown.total ||
      b.breakdown.components.pedigree - a.breakdown.components.pedigree ||
      a.slug.localeCompare(b.slug),
  );

  const out = new Map<string, TripScoreBreakdown>();
  raw.forEach((item, idx) => {
    out.set(item.slug, { ...item.breakdown, rank: idx + 1 });
  });
  return out;
}

export function formatDuration(minutes: number): string {
  const m = Math.max(10, Math.round(minutes / 5) * 5);
  const hrs = Math.floor(m / 60);
  const rem = m % 60;
  if (hrs === 0) return `${rem}m`;
  if (rem === 0) return `${hrs}h`;
  return `${hrs}h ${rem}m`;
}

/** Estimate realistic weekend travel from a user's home location to a destination. */
export function estimateTravel(
  home: LonLat,
  dest: LonLat,
  airportDriveMin = 35,
): TravelEstimate {
  const miles = Math.round(haversineMiles(home, dest));
  const driveMiles = Math.round(miles * 1.18);

  if (miles <= 320) {
    // Drivable weekend (average ~56 mph door-to-door)
    const minutes = Math.max(15, Math.round((driveMiles / 56) * 60));
    // Closer drivable trips get 9.0–10.0 reachability
    const reachScore = Number(clamp(10 - (minutes / 360) * 2.2, 7.6, 10.0).toFixed(1));
    return {
      miles,
      driveMiles,
      minutes,
      label: `${formatDuration(minutes)} drive`,
      mode: "drive",
      bucket: "drivable",
      reachScore,
    };
  }

  // Commercial flight (~475 mph cruise + 35m taxi/climb + airport drive to course)
  const flightMin = Math.round((miles / 475) * 60 + 35);
  const totalDoorToTee = flightMin + airportDriveMin;
  const bucket: TravelBucket = miles <= 1150 ? "quick-flight" : "long-haul";
  const reachScore = Number(
    clamp(8.4 - ((miles - 320) / 2400) * 3.8 - (airportDriveMin / 120) * 0.6, 3.8, 8.6).toFixed(1),
  );

  return {
    miles,
    driveMiles,
    minutes: totalDoorToTee,
    label: `${formatDuration(flightMin)} flight`,
    mode: "flight",
    bucket,
    reachScore,
  };
}

/** Personalized 0–100 score blending overall trip quality (72%) with
 *  weekend reachability from the user's home location (28%). */
export function personalizedTripScore(overallScore: number, travel: TravelEstimate): number {
  return Number((overallScore * 0.72 + travel.reachScore * 10 * 0.28).toFixed(1));
}

export interface TripSpread {
  /** Longest straight-line distance in miles between any two courses in the trip. */
  maxMiles: number;
  /** Human-readable compactness tag. */
  label: string;
  /** True when all courses sit within 30 straight-line miles of each other. */
  tight: boolean;
}

/** Measure how tightly clustered a trip's courses are from their geocoded stops. */
export function tripCourseSpread(stops: UnifiedTripView["stops"]): TripSpread {
  const courses = stops.filter((s) => s.kind === "course");
  let max = 0;
  for (let i = 0; i < courses.length; i++) {
    for (let j = i + 1; j < courses.length; j++) {
      const d = haversineMiles(courses[i].point, courses[j].point);
      if (d > max) max = d;
    }
  }
  const maxMiles = Math.round(max);
  const label =
    maxMiles <= 5
      ? "Same resort"
      : maxMiles <= 15
        ? `Ultra-tight (${maxMiles} mi)`
        : maxMiles <= 35
          ? `Tight loop (${maxMiles} mi)`
          : maxMiles <= 70
            ? `Regional (${maxMiles} mi)`
            : `Road trip (${maxMiles} mi)`;
  return { maxMiles, label, tight: maxMiles <= 35 };
}

export const MONTHS: readonly { index: number; short: string; name: string; season: "spring" | "summer" | "fall" | "winter" }[] = [
  { index: 0, short: "Jan", name: "January", season: "winter" },
  { index: 1, short: "Feb", name: "February", season: "winter" },
  { index: 2, short: "Mar", name: "March", season: "spring" },
  { index: 3, short: "Apr", name: "April", season: "spring" },
  { index: 4, short: "May", name: "May", season: "spring" },
  { index: 5, short: "Jun", name: "June", season: "summer" },
  { index: 6, short: "Jul", name: "July", season: "summer" },
  { index: 7, short: "Aug", name: "August", season: "summer" },
  { index: 8, short: "Sep", name: "September", season: "fall" },
  { index: 9, short: "Oct", name: "October", season: "fall" },
  { index: 10, short: "Nov", name: "November", season: "fall" },
  { index: 11, short: "Dec", name: "December", season: "winter" },
];

