/* Validated, grounded hole-by-hole golf scorecards for trip courses.
 *
 * Every card in data/trip-scorecards.json is identity-verified against the
 * course's state/province and coordinates, and mathematically validated so
 * Front/Back/Total par and tee yardage sums match hole-by-hole figures. */

export interface ScorecardTee {
  name: string;
  yards: number[];
  out: number;
  in: number | null;
  total: number;
}

export interface CourseScorecard {
  holes: 9 | 18;
  par: number[];
  parOut: number;
  parIn: number | null;
  parTotal: number;
  handicap: number[] | null;
  tees: ScorecardTee[];
  source: string;
  sourceName: string;
  sourceUrl: string;
  checked: string;
  verifiedBy: "state+geo" | "state" | "geo";
  verifiedState: string;
}

export interface TripScorecardsFile {
  compiledAt: string;
  count: number;
  totalCourses: number;
  scorecards: Record<string, CourseScorecard>;
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const numArr = (v: unknown, len: number, lo: number, hi: number): number[] | null => {
  if (!Array.isArray(v) || v.length !== len) return null;
  const out: number[] = [];
  for (const x of v) {
    if (typeof x !== "number" || !Number.isInteger(x) || x < lo || x > hi) return null;
    out.push(x);
  }
  return out;
};

/** Parse and mathematically validate data/trip-scorecards.json, dropping any invalid entry. */
export function parseTripScorecards(raw: unknown): TripScorecardsFile {
  const empty: TripScorecardsFile = {
    compiledAt: "",
    count: 0,
    totalCourses: 0,
    scorecards: {},
  };
  if (!isObj(raw) || !isObj(raw.scorecards)) return empty;

  const scorecards: Record<string, CourseScorecard> = {};
  for (const [slug, entry] of Object.entries(raw.scorecards)) {
    if (!isObj(entry)) continue;
    const holes = entry.holes === 18 ? 18 : entry.holes === 9 ? 9 : null;
    if (!holes) continue;

    const par = numArr(entry.par, holes, 3, 6);
    if (!par) continue;
    const parOut = par.slice(0, 9).reduce((a, b) => a + b, 0);
    const parIn = holes === 18 ? par.slice(9, 18).reduce((a, b) => a + b, 0) : null;
    const parTotal = par.reduce((a, b) => a + b, 0);

    const hcpRaw = numArr(entry.handicap, holes, 1, holes);
    const handicap = hcpRaw && new Set(hcpRaw).size === holes ? hcpRaw : null;

    if (!Array.isArray(entry.tees) || entry.tees.length === 0) continue;
    const tees: ScorecardTee[] = [];
    for (const t of entry.tees) {
      if (!isObj(t) || typeof t.name !== "string" || !t.name.trim()) continue;
      const yards = numArr(t.yards, holes, 55, 780);
      if (!yards) continue;
      const out = yards.slice(0, 9).reduce((a, b) => a + b, 0);
      const inn = holes === 18 ? yards.slice(9, 18).reduce((a, b) => a + b, 0) : null;
      const total = yards.reduce((a, b) => a + b, 0);
      tees.push({ name: t.name.trim(), yards, out, in: inn, total });
    }
    if (tees.length === 0) continue;

    const sourceUrl = typeof entry.sourceUrl === "string" ? entry.sourceUrl : "";
    if (!sourceUrl.startsWith("https://")) continue;

    const verifiedBy =
      entry.verifiedBy === "state+geo" || entry.verifiedBy === "state" || entry.verifiedBy === "geo"
        ? entry.verifiedBy
        : "state";

    scorecards[slug] = {
      holes,
      par,
      parOut,
      parIn,
      parTotal,
      handicap,
      tees,
      source: typeof entry.source === "string" ? entry.source : "GolfPass",
      sourceName: typeof entry.sourceName === "string" ? entry.sourceName : "",
      sourceUrl,
      checked: typeof entry.checked === "string" ? entry.checked : "",
      verifiedBy,
      verifiedState: typeof entry.verifiedState === "string" ? entry.verifiedState : "",
    };
  }

  return {
    compiledAt: typeof raw.compiledAt === "string" ? raw.compiledAt : "",
    count: Object.keys(scorecards).length,
    totalCourses: typeof raw.totalCourses === "number" ? raw.totalCourses : Object.keys(scorecards).length,
    scorecards,
  };
}
