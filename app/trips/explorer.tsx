"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  estimateTravel,
  MONTHS,
  personalizedTripScore,
  type TravelBucket,
  type TravelEstimate,
} from "@/lib/trip-ranking";
import {
  US_REGIONS,
  US_REGION_LABEL,
  type TripCountry,
  type TripSeason,
  type UsRegion,
} from "@/lib/us-trips";
import { ShareTrip } from "../california/share";
import { useHomeLocation } from "../use-home-location";
import { NorthAmericaMap } from "./north-america-map";
import { TripComparator } from "./trip-comparator";

export interface ExplorerState {
  code: string;
  name: string;
  country: TripCountry;
  region: UsRegion;
  col: number;
  row: number;
  tripCount: number;
  courseCount: number;
  playedCount: number;
  flagshipSlug: string | null;
}

export interface ExplorerTrip {
  slug: string;
  state: string;
  stateName: string;
  country: TripCountry;
  region: UsRegion;
  tier: "flagship" | "regional";
  rank: number;
  score: number;
  scoreTier: string;
  components: {
    pedigree: number;
    value: number;
    logistics: number;
    season: number;
  };
  spreadMiles: number;
  spreadLabel: string;
  tightLoop: boolean;
  title: string;
  tagline: string;
  story: string;
  nights: number;
  airportCode: string;
  airportDrive: string;
  airportDriveMin: number;
  seasons: TripSeason[];
  feeLow: number | null;
  feeHigh: number | null;
  feeLabel: string;
  played: number;
  courseCount: number;
  courses: {
    name: string;
    locality: string;
    architect: string | null;
    feeLabel: string;
    played: boolean;
  }[];
  heroSrc: string | null;
  heroAlt: string;
  heroWidth: number;
  heroHeight: number;
  lat: number | null;
  lon: number | null;
  directions: string | null;
  pitch: string;
  searchText: string;
}

interface EnrichedTrip extends ExplorerTrip {
  travel: TravelEstimate | null;
  personalScore: number;
  personalRank: number;
}

type BudgetFilter = "all" | "value" | "mid" | "splurge";
type SortMode =
  | "for-you"
  | "rank"
  | "nearest"
  | "tightest"
  | "budget-asc"
  | "budget-desc"
  | "played"
  | "alpha";
type ViewMode = "cards" | "table";

const BUDGET_LABEL: Record<BudgetFilter, string> = {
  all: "Any budget",
  value: "Under $350",
  mid: "$350–$650",
  splurge: "$650+",
};

export function TripsExplorer({
  states,
  trips,
  initialState = null,
}: {
  states: ExplorerState[];
  trips: ExplorerTrip[];
  initialState?: string | null;
}) {
  const { home } = useHomeLocation();
  const [selectedState, setSelectedState] = useState<string | null>(initialState);
  const [country, setCountry] = useState<TripCountry | "all">("all");
  const [region, setRegion] = useState<UsRegion | "all">("all");
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [budget, setBudget] = useState<BudgetFilter>("all");
  const [travelBucket, setTravelBucket] = useState<TravelBucket | "all">("all");
  const [sortBy, setSortBy] = useState<SortMode>("for-you");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [onlyPlayed, setOnlyPlayed] = useState(false);
  const [onlyTight, setOnlyTight] = useState(false);
  const [query, setQuery] = useState("");
  const [compareSlugs, setCompareSlugs] = useState<string[]>([]);

  const stateByCode = useMemo(() => new Map(states.map((s) => [s.code, s])), [states]);
  const usStates = useMemo(() => states.filter((s) => s.country === "US"), [states]);
  const caProvinces = useMemo(
    () => [...states.filter((s) => s.country === "CA")].sort((a, b) => a.col - b.col),
    [states],
  );

  const enriched = useMemo<EnrichedTrip[]>(() => {
    const withTravel = trips.map((t) => {
      const travel =
        home && t.lat !== null && t.lon !== null
          ? estimateTravel(home, { lat: t.lat, lon: t.lon }, t.airportDriveMin)
          : null;
      const personalScore = travel ? personalizedTripScore(t.score, travel) : t.score;
      return { ...t, travel, personalScore, personalRank: t.rank };
    });
    if (home) {
      const byPersonal = [...withTravel].sort(
        (a, b) => b.personalScore - a.personalScore || a.rank - b.rank,
      );
      const rankMap = new Map(byPersonal.map((t, idx) => [t.slug, idx + 1]));
      return withTravel.map((t) => ({ ...t, personalRank: rankMap.get(t.slug) ?? t.rank }));
    }
    return withTravel;
  }, [trips, home]);

  const enrichedBySlug = useMemo(
    () => new Map(enriched.map((t) => [t.slug, t])),
    [enriched],
  );

  const compareTrips = useMemo(
    () =>
      compareSlugs
        .map((s) => enrichedBySlug.get(s))
        .filter((t): t is EnrichedTrip => t !== undefined),
    [compareSlugs, enrichedBySlug],
  );

  function toggleCompare(slug: string) {
    setCompareSlugs((prev) => {
      if (prev.includes(slug)) return prev.filter((s) => s !== slug);
      if (prev.length >= 3) return [...prev.slice(1), slug];
      return [...prev, slug];
    });
  }

  const travelCounts = useMemo(() => {
    let drivable = 0;
    let quickFlight = 0;
    let longHaul = 0;
    for (const t of enriched) {
      if (t.travel?.bucket === "drivable") drivable++;
      else if (t.travel?.bucket === "quick-flight") quickFlight++;
      else if (t.travel?.bucket === "long-haul") longHaul++;
    }
    return { drivable, quickFlight, longHaul };
  }, [enriched]);

  const topStrip = useMemo(() => {
    const copy = [...enriched];
    if (home) copy.sort((a, b) => a.personalRank - b.personalRank);
    else copy.sort((a, b) => a.rank - b.rank);
    return copy.slice(0, 12);
  }, [enriched, home]);

  const effectiveSort: SortMode =
    !home && (sortBy === "for-you" || sortBy === "nearest") ? "rank" : sortBy;

  const activeMonthObj = selectedMonth !== null ? MONTHS[selectedMonth] : null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = enriched.filter((t) => {
      if (selectedState && t.state !== selectedState) return false;
      if (country !== "all" && t.country !== country) return false;
      if (region !== "all" && t.region !== region) return false;
      if (activeMonthObj && !t.seasons.includes(activeMonthObj.season)) return false;
      if (onlyPlayed && t.played === 0) return false;
      if (onlyTight && !t.tightLoop) return false;
      if (home && travelBucket !== "all" && t.travel?.bucket !== travelBucket) return false;
      if (budget !== "all") {
        const ref = t.feeLow ?? t.feeHigh;
        if (ref === null) return false;
        if (budget === "value" && ref >= 350) return false;
        if (budget === "mid" && (ref < 350 || ref > 650)) return false;
        if (budget === "splurge" && ref <= 650) return false;
      }
      if (q && !t.searchText.includes(q)) return false;
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (effectiveSort === "for-you") return a.personalRank - b.personalRank || a.rank - b.rank;
      if (effectiveSort === "rank") return a.rank - b.rank;
      if (effectiveSort === "nearest") {
        const ma = a.travel?.miles ?? Number.POSITIVE_INFINITY;
        const mb = b.travel?.miles ?? Number.POSITIVE_INFINITY;
        return ma - mb || a.rank - b.rank;
      }
      if (effectiveSort === "tightest") return a.spreadMiles - b.spreadMiles || a.rank - b.rank;
      if (effectiveSort === "budget-asc") {
        const fa = a.feeLow ?? a.feeHigh ?? Number.POSITIVE_INFINITY;
        const fb = b.feeLow ?? b.feeHigh ?? Number.POSITIVE_INFINITY;
        return fa - fb || a.rank - b.rank;
      }
      if (effectiveSort === "budget-desc") {
        const fa = a.feeHigh ?? a.feeLow ?? -1;
        const fb = b.feeHigh ?? b.feeLow ?? -1;
        return fb - fa || a.rank - b.rank;
      }
      if (effectiveSort === "played") return b.played - a.played || a.rank - b.rank;
      return (
        a.stateName.localeCompare(b.stateName) ||
        a.rank - b.rank ||
        a.title.localeCompare(b.title)
      );
    });
    return sorted;
  }, [
    enriched,
    selectedState,
    country,
    region,
    activeMonthObj,
    budget,
    travelBucket,
    effectiveSort,
    onlyPlayed,
    onlyTight,
    query,
    home,
  ]);

  const hasFilters =
    selectedState !== null ||
    country !== "all" ||
    region !== "all" ||
    selectedMonth !== null ||
    budget !== "all" ||
    travelBucket !== "all" ||
    onlyPlayed ||
    onlyTight ||
    query.trim().length > 0;

  function resetFilters() {
    setSelectedState(null);
    setCountry("all");
    setRegion("all");
    setSelectedMonth(null);
    setBudget("all");
    setTravelBucket("all");
    setOnlyPlayed(false);
    setOnlyTight(false);
    setQuery("");
  }

  function pickState(code: string | null) {
    setSelectedState(code);
    if (code) {
      setRegion("all");
      setCountry("all");
    }
  }

  const activeStateObj = selectedState ? stateByCode.get(selectedState) ?? null : null;

  return (
    <div className={compareTrips.length > 0 ? "mt-10 pb-20" : "mt-10"}>
      {/* ── 01: TOP 12 STRIP (DYNAMICALLY TAILORED WHEN LOCATION IS SET) ─── */}
      {topStrip.length > 0 && (
        <section className="rule-broadsheet">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="kicker">
                {home ? `01 / Tailored From ${home.label}` : "01 / Top 12 Power Rankings"}
              </p>
              <h2 className="section-title mt-1">
                {home
                  ? `Best weekend trips from ${home.label}`
                  : "Twelve highest-ranked weekends in North America"}
              </h2>
            </div>
            <span className="stamp text-ink-3">
              {home
                ? "72% trip score · 28% weekend reachability"
                : "Ranked on pedigree, value, logistics & season"}
            </span>
          </div>
          <div className="pan-x mt-5 -mx-4 px-4 pb-2 sm:mx-0 sm:px-0">
            <ol className="flex gap-3.5">
              {topStrip.map((t) => (
                <li key={t.slug} className="w-[276px] shrink-0 sm:w-[300px]">
                  <Link
                    href={`/trips/${t.slug}`}
                    className="group block overflow-hidden border bg-paper-1 transition-colors rule hover:border-ink-0"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--slab-bg)]">
                      {t.heroSrc && (
                        <img
                          src={t.heroSrc}
                          alt={t.heroAlt}
                          width={t.heroWidth}
                          height={t.heroHeight}
                          loading="lazy"
                          decoding="async"
                          className="block h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                      )}
                      <div
                        aria-hidden
                        className="absolute inset-0"
                        style={{
                          background:
                            "linear-gradient(to top, rgba(14,17,14,0.9) 0%, rgba(14,17,14,0.18) 58%, rgba(14,17,14,0.38) 100%)",
                        }}
                      />
                      <span className="stamp absolute left-2.5 top-2 bg-accent px-2 py-0.5 text-white">
                        {home ? `For You #${t.personalRank}` : `#${t.rank}`} ·{" "}
                        {(home ? t.personalScore : t.score).toFixed(1)}
                      </span>
                      <span className="stamp absolute right-2.5 top-2 bg-[rgba(14,17,14,0.78)] px-2 py-0.5 text-[#f6f2e8]">
                        {t.travel ? t.travel.label : `${t.nights}N · ${t.airportCode}`}
                      </span>
                      <span className="stamp absolute bottom-2 left-2.5 text-[#f6f2e8]">
                        {t.stateName} ·{" "}
                        {t.feeLabel === "—" ? `${t.courseCount} rds` : `${t.feeLabel}/player`}
                      </span>
                      {home && (
                        <span className="stamp absolute bottom-2 right-2.5 text-[#e5dfd0]">
                          Overall #{t.rank}
                        </span>
                      )}
                    </div>
                    <div className="p-3.5">
                      <h3 className="font-serif text-[23px] leading-tight text-ink-0 group-hover:text-accent-ink">
                        {t.title}
                      </h3>
                      <p className="mt-1 truncate font-mono text-[10px] text-ink-2">
                        {t.courses.map((c) => c.name).join(" · ")}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/* ── 02: INTERACTIVE NORTH AMERICA NATIONAL GEOGRAPHIC ATLAS MAP ──── */}
      <section className="rule-broadsheet mt-12">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="kicker">02 / The Atlas</p>
            <h2 className="section-title mt-1">Explore North America</h2>
          </div>
          {activeStateObj && (
            <button
              type="button"
              onClick={() => pickState(null)}
              className="cursor-pointer font-mono text-[10px] uppercase tracking-[0.14em] text-accent-ink hover:underline"
            >
              Clear {activeStateObj.name} filter ×
            </button>
          )}
        </div>

        <NorthAmericaMap
          trips={trips}
          selectedState={selectedState}
          onSelectState={pickState}
          home={home}
        />

        {activeStateObj && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-l-[3px] border-accent bg-paper-2 px-3.5 py-2">
            <p className="font-mono text-[11px] text-ink-0">
              Showing <strong>{activeStateObj.name}</strong>
              {activeStateObj.country === "CA" ? " (Canada)" : ""} · {activeStateObj.tripCount} trip
              {activeStateObj.tripCount === 1 ? "" : "s"} · {activeStateObj.courseCount} courses
              {activeStateObj.playedCount > 0 ? ` · ${activeStateObj.playedCount} played` : ""}
            </p>
            <button
              type="button"
              onClick={() => pickState(null)}
              className="cursor-pointer font-mono text-[10px] uppercase tracking-[0.14em] text-accent-ink hover:underline"
            >
              Show all US &amp; Canada ×
            </button>
          </div>
        )}
      </section>

      {/* ── 03: FILTER BAR + CARDS OR POWER RANKINGS LEADERBOARD ─────────── */}
      <section className="rule-broadsheet mt-12" id="all-trips">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="kicker">
              03 / Complete Rankings (#1–#{trips.length})
            </p>
            <h2 className="section-title mt-1">
              {activeStateObj
                ? `${activeStateObj.name} golf trips`
                : activeMonthObj
                  ? `Best trips in ${activeMonthObj.name}${home ? ` from ${home.label}` : ""}`
                  : home && travelBucket === "drivable"
                    ? `Drivable weekends from ${home.label}`
                    : home && travelBucket === "quick-flight"
                      ? `Quick flights from ${home.label}`
                      : home && travelBucket === "long-haul"
                        ? `Bucket-list flights from ${home.label}`
                        : region !== "all"
                          ? US_REGION_LABEL[region]
                          : country === "CA"
                            ? "Canada · All 10 provinces"
                            : country === "US"
                              ? "United States · All 50 states"
                              : home
                                ? `All ${trips.length} trips, ranked for ${home.label}`
                                : `All ${trips.length} trips, ranked #1–#${trips.length}`}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <div className="inline-flex border rule" role="group" aria-label="View mode">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={`cursor-pointer px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] ${
                  viewMode === "cards"
                    ? "bg-ink-0 text-paper-0"
                    : "bg-paper-1 text-ink-2 hover:text-ink-0"
                }`}
              >
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`cursor-pointer border-l px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] rule ${
                  viewMode === "table"
                    ? "bg-ink-0 text-paper-0"
                    : "bg-paper-1 text-ink-2 hover:text-ink-0"
                }`}
              >
                Rankings Table
              </button>
            </div>
            <p className="stamp text-ink-3">
              {filtered.length}/{trips.length}
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-3 border bg-paper-1 p-3.5 rule sm:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search state, province, course, city, architect, or airport…"
              aria-label="Search golf trips"
              className="min-w-[220px] flex-1 border bg-paper-0 px-3 py-1.5 font-mono text-[12px] text-ink-0 placeholder:text-ink-3 rule focus:border-ink-0 focus:outline-none"
            />
            <select
              value={selectedState ?? ""}
              onChange={(e) => pickState(e.target.value || null)}
              aria-label="Filter by state or province"
              className="border bg-paper-0 px-2.5 py-1.5 font-mono text-[11px] text-ink-0 rule"
            >
              <option value="">All US &amp; Canada</option>
              <optgroup label="Canada (10 Provinces)">
                {caProvinces.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name} ({s.tripCount})
                  </option>
                ))}
              </optgroup>
              <optgroup label="United States (50 States)">
                {usStates.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name} ({s.tripCount})
                  </option>
                ))}
              </optgroup>
            </select>
            <select
              value={budget}
              onChange={(e) => setBudget(e.target.value as BudgetFilter)}
              aria-label="Filter by green fee budget"
              className="border bg-paper-0 px-2.5 py-1.5 font-mono text-[11px] text-ink-0 rule"
            >
              {(Object.keys(BUDGET_LABEL) as BudgetFilter[]).map((k) => (
                <option key={k} value={k}>
                  {BUDGET_LABEL[k]}
                </option>
              ))}
            </select>
            <select
              value={effectiveSort}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              aria-label="Sort trips"
              className="border bg-paper-0 px-2.5 py-1.5 font-mono text-[11px] text-ink-0 rule"
            >
              {home && <option value="for-you">Sort: Best For You ({home.label})</option>}
              <option value="rank">Sort: Overall Rank (#1–#{trips.length})</option>
              {home && <option value="nearest">Sort: Nearest to {home.label}</option>}
              <option value="tightest">Sort: Tightest Course Loop</option>
              <option value="budget-asc">Sort: Lowest Green Fees</option>
              <option value="budget-desc">Sort: Highest Green Fees</option>
              <option value="played">Sort: Played First</option>
              <option value="alpha">Sort: A–Z State / Province</option>
            </select>
            <button
              type="button"
              onClick={() => setOnlyTight((v) => !v)}
              className={`cursor-pointer border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors ${
                onlyTight
                  ? "border-ink-0 bg-ink-0 text-paper-0"
                  : "rule bg-paper-0 text-ink-2 hover:border-ink-0 hover:text-ink-0"
              }`}
            >
              Tight loop (≤35 mi)
            </button>
            <button
              type="button"
              onClick={() => setOnlyPlayed((v) => !v)}
              className={`cursor-pointer border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors ${
                onlyPlayed
                  ? "border-accent bg-accent text-white"
                  : "rule bg-paper-0 text-ink-2 hover:border-ink-0 hover:text-ink-0"
              }`}
            >
              Played
            </button>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="cursor-pointer font-mono text-[10px] uppercase tracking-[0.14em] text-accent-ink hover:underline"
              >
                Reset
              </button>
            )}
          </div>

          {home && (
            <div className="flex flex-wrap items-center gap-1.5 border-t pt-2.5 rule">
              <span className="mr-1 font-mono text-[10px] uppercase tracking-[0.14em] text-accent-ink">
                From {home.label}:
              </span>
              {(
                [
                  ["all", `All (${trips.length})`],
                  ["drivable", `Drivable (${travelCounts.drivable})`],
                  ["quick-flight", `Quick Flight (${travelCounts.quickFlight})`],
                  ["long-haul", `Long-Haul (${travelCounts.longHaul})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTravelBucket(key)}
                  className={`cursor-pointer border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${
                    travelBucket === key
                      ? "border-accent bg-accent text-white"
                      : "rule bg-paper-0 text-ink-2 hover:text-ink-0"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* Month picker */}
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-3">
              When:
            </span>
            <button
              type="button"
              onClick={() => setSelectedMonth(null)}
              className={`cursor-pointer border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] ${
                selectedMonth === null
                  ? "border-ink-0 bg-ink-0 text-paper-0"
                  : "rule bg-paper-0 text-ink-2 hover:text-ink-0"
              }`}
            >
              Any month
            </button>
            {MONTHS.map((m) => (
              <button
                key={m.short}
                type="button"
                onClick={() => setSelectedMonth((prev) => (prev === m.index ? null : m.index))}
                className={`cursor-pointer border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] ${
                  selectedMonth === m.index
                    ? "border-ink-0 bg-ink-0 text-paper-0"
                    : "rule bg-paper-0 text-ink-2 hover:text-ink-0"
                }`}
              >
                {m.short}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-3">
              Region:
            </span>
            {(
              [
                ["all", "All"],
                ["US", "US (50)"],
                ["CA", "Canada (10)"],
              ] as const
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setCountry(code);
                  setSelectedState(null);
                  setRegion("all");
                }}
                className={`cursor-pointer border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${
                  country === code && region === "all"
                    ? "border-ink-0 bg-ink-0 text-paper-0"
                    : "rule bg-paper-0 text-ink-2 hover:text-ink-0"
                }`}
              >
                {label}
              </button>
            ))}
            <span className="mx-0.5 text-ink-3">·</span>
            {US_REGIONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setRegion((prev) => (prev === r ? "all" : r));
                  setSelectedState(null);
                  setCountry("all");
                }}
                className={`cursor-pointer border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${
                  region === r
                    ? "border-ink-0 bg-ink-0 text-paper-0"
                    : "rule bg-paper-0 text-ink-2 hover:text-ink-0"
                }`}
              >
                {US_REGION_LABEL[r]}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="mt-6 border bg-paper-1 p-8 text-center rule">
            <p className="font-serif text-[24px] text-ink-0">No trips match those filters.</p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-3 cursor-pointer border border-ink-0 bg-ink-0 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-paper-0"
            >
              Clear filters
            </button>
          </div>
        ) : viewMode === "table" ? (
          /* ── BROADSHEET POWER RANKINGS LEADERBOARD TABLE ────────────────── */
          <div className="mt-6 overflow-x-auto border bg-paper-1 rule">
            <table className="w-full min-w-[780px] border-collapse text-left font-mono text-[11px]">
              <thead>
                <tr className="border-b bg-paper-2 text-[10px] uppercase tracking-[0.12em] text-ink-3 rule">
                  <th className="px-3 py-2.5 text-right">#</th>
                  {home && <th className="px-2 py-2.5 text-right text-accent-ink">For You</th>}
                  <th className="px-3 py-2.5">Trip</th>
                  <th className="px-2 py-2.5">Where</th>
                  <th className="px-2 py-2.5 text-right">Score</th>
                  {home && <th className="px-2 py-2.5">Travel</th>}
                  <th className="px-2 py-2.5">Spread</th>
                  <th className="px-2 py-2.5 text-right">Green Fees</th>
                  <th className="px-2 py-2.5">Air</th>
                  <th className="px-3 py-2.5 text-right">Compare</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {filtered.map((t) => {
                  const inCompare = compareSlugs.includes(t.slug);
                  return (
                    <tr key={t.slug} className="hover:bg-paper-2/70">
                      <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-ink-3">
                        #{t.rank}
                      </td>
                      {home && (
                        <td className="px-2 py-2.5 text-right font-semibold tabular-nums text-accent-ink">
                          #{t.personalRank}
                        </td>
                      )}
                      <td className="px-3 py-2.5">
                        <Link
                          href={`/trips/${t.slug}`}
                          className="font-serif text-[18px] leading-tight text-ink-0 hover:text-accent-ink"
                        >
                          {t.title}
                        </Link>
                        <div className="mt-0.5 text-[10px] text-ink-3">
                          {t.courses.map((c) => c.name).join(" · ")}
                        </div>
                      </td>
                      <td className="px-2 py-2.5 whitespace-nowrap text-ink-2">
                        {t.state}
                        {t.country === "CA" ? " 🇨🇦" : ""}
                      </td>
                      <td className="px-2 py-2.5 text-right tabular-nums text-ink-0">
                        <strong>{t.score.toFixed(1)}</strong>{" "}
                        <span className="text-ink-3">({t.scoreTier})</span>
                      </td>
                      {home && (
                        <td className="px-2 py-2.5 whitespace-nowrap text-accent-ink">
                          {t.travel ? t.travel.label : "—"}
                        </td>
                      )}
                      <td className="px-2 py-2.5 whitespace-nowrap text-ink-2">{t.spreadLabel}</td>
                      <td className="px-2 py-2.5 text-right whitespace-nowrap tabular-nums text-ink-0">
                        {t.feeLabel}
                      </td>
                      <td className="px-2 py-2.5 whitespace-nowrap text-ink-2">
                        {t.airportCode} · {t.nights}N
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => toggleCompare(t.slug)}
                          className={`cursor-pointer border px-2 py-0.5 text-[10px] uppercase tracking-[0.1em] ${
                            inCompare
                              ? "border-accent bg-accent text-white"
                              : "rule bg-paper-0 text-ink-2 hover:border-ink-0 hover:text-ink-0"
                          }`}
                        >
                          {inCompare ? "Added ✓" : "+ Compare"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          /* ── PHOTO CARDS GRID ───────────────────────────────────────────── */
          <ol className="mt-6 grid gap-6 md:grid-cols-2">
            {filtered.map((t) => {
              const inCompare = compareSlugs.includes(t.slug);
              return (
                <li
                  key={t.slug}
                  className="group flex flex-col overflow-hidden border bg-paper-1 transition-colors rule hover:border-ink-0"
                >
                  <Link href={`/trips/${t.slug}`} className="block">
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-[var(--slab-bg)]">
                      {t.heroSrc ? (
                        <img
                          src={t.heroSrc}
                          alt={t.heroAlt}
                          width={t.heroWidth}
                          height={t.heroHeight}
                          loading="lazy"
                          decoding="async"
                          className="block h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      ) : null}
                      <div
                        aria-hidden
                        className="absolute inset-0"
                        style={{
                          background:
                            "linear-gradient(to top, rgba(14,17,14,0.92) 0%, rgba(14,17,14,0.24) 55%, rgba(14,17,14,0.38) 100%)",
                        }}
                      />
                      <span className="stamp absolute left-3 top-2.5 bg-accent px-2 py-0.5 text-white">
                        {home && effectiveSort === "for-you"
                          ? `For You #${t.personalRank} · #${t.rank} Overall`
                          : `#${t.rank} · ${t.score.toFixed(1)} (${t.scoreTier})`}
                      </span>
                      <span className="stamp absolute right-3 top-2.5 bg-[rgba(14,17,14,0.78)] px-2 py-0.5 text-[#f6f2e8]">
                        {t.travel
                          ? `${t.travel.label} · ${t.feeLabel === "—" ? `${t.courseCount} rds` : t.feeLabel}`
                          : `${t.nights}N · ${t.airportCode} · ${t.feeLabel === "—" ? `${t.courseCount} rds` : t.feeLabel}`}
                      </span>
                      <div className="absolute inset-x-0 bottom-0 p-4 text-[#f7f4ec]">
                        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#e5dfd0]">
                          {t.stateName}
                          {t.country === "CA" ? " · Canada" : ""} · {t.spreadLabel} · Fly{" "}
                          {t.airportCode}
                        </p>
                        <h3 className="mt-0.5 font-serif text-[30px] leading-[0.96] group-hover:text-[#ffd3bf]">
                          {t.title}
                        </h3>
                        <p className="mt-1 line-clamp-1 font-mono text-[11px] text-[#e5dfd0]">
                          {t.tagline}
                        </p>
                      </div>
                    </div>
                  </Link>
                  <div className="flex flex-1 flex-col p-4">
                    <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-ink-3">
                      <span>Pedigree {t.components.pedigree.toFixed(1)}</span>
                      <span>Value {t.components.value.toFixed(1)}</span>
                      <span>Logistics {t.components.logistics.toFixed(1)}</span>
                      <span>Season {t.components.season.toFixed(1)}</span>
                      {t.travel && (
                        <span className="ml-auto font-medium text-accent-ink">
                          {t.travel.miles.toLocaleString("en-US")} mi · {t.travel.label}
                        </span>
                      )}
                    </div>
                    <p className="line-clamp-2 text-[14px] leading-6 text-ink-1">{t.story}</p>
                    <ol className="mt-3.5 space-y-1 border-t pt-3 rule">
                      {t.courses.map((c, idx) => (
                        <li
                          key={c.name}
                          className="flex items-baseline justify-between gap-2 font-mono text-[11px]"
                        >
                          <span className="truncate text-ink-0">
                            <span className="text-ink-3">0{idx + 1}</span> {c.name}
                            <span className="text-ink-3"> · {c.locality}</span>
                          </span>
                          <span className="shrink-0 tabular-nums text-ink-2">
                            {c.feeLabel}
                            {c.played && (
                              <span className="ml-2 text-[9px] uppercase tracking-[0.1em] text-accent-ink">
                                Played
                              </span>
                            )}
                          </span>
                        </li>
                      ))}
                    </ol>
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t pt-3.5 rule">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <ShareTrip
                          path={`/trips/${t.slug}`}
                          title={`${t.title} — ${t.stateName} Golf Trip`}
                          pitch={t.pitch}
                          directions={t.directions}
                          compact
                        />
                        <button
                          type="button"
                          onClick={() => toggleCompare(t.slug)}
                          className={`cursor-pointer border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors ${
                            inCompare
                              ? "border-accent bg-accent text-white"
                              : "rule bg-paper-0 text-ink-2 hover:border-ink-0 hover:text-ink-0"
                          }`}
                        >
                          {inCompare ? "Comparing ✓" : "+ Compare"}
                        </button>
                      </div>
                      <Link
                        href={`/trips/${t.slug}`}
                        className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-0 hover:text-accent-ink"
                      >
                        Full guide →
                      </Link>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* ── 04: ALL 60 JURISDICTIONS DIRECTORY (CANADA + US) ─────────────── */}
      <section className="rule-broadsheet mt-12">
        <p className="kicker">04 / Directory</p>
        <h2 className="section-title mt-1">Jump to any Canadian province or US state</h2>

        {caProvinces.length > 0 && (
          <>
            <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-3">
              Canada · 10 Provinces
            </p>
            <ol className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
              {caProvinces.map((s) => (
                <li key={s.code}>
                  <button
                    type="button"
                    onClick={() => {
                      pickState(s.code);
                      document.getElementById("all-trips")?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className={`flex w-full cursor-pointer items-baseline justify-between border px-3 py-2 text-left transition-colors ${
                      selectedState === s.code
                        ? "border-ink-0 bg-ink-0 text-paper-0"
                        : "rule bg-paper-1 text-ink-0 hover:border-ink-0"
                    }`}
                  >
                    <span className="truncate text-[13px] font-medium">
                      {s.name}
                      {s.playedCount > 0 && (
                        <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-accent align-middle" />
                      )}
                    </span>
                    <span
                      className={`ml-2 shrink-0 font-mono text-[10px] tabular-nums ${
                        selectedState === s.code ? "text-paper-0/75" : "text-ink-3"
                      }`}
                    >
                      {s.tripCount}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}

        <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-3">
          United States · 50 States
        </p>
        <ol className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
          {usStates.map((s) => (
            <li key={s.code}>
              <button
                type="button"
                onClick={() => {
                  pickState(s.code);
                  document.getElementById("all-trips")?.scrollIntoView({ behavior: "smooth" });
                }}
                className={`flex w-full cursor-pointer items-baseline justify-between border px-3 py-2 text-left transition-colors ${
                  selectedState === s.code
                    ? "border-ink-0 bg-ink-0 text-paper-0"
                    : "rule bg-paper-1 text-ink-0 hover:border-ink-0"
                }`}
              >
                <span className="truncate text-[13px] font-medium">
                  {s.name}
                  {s.playedCount > 0 && (
                    <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-accent align-middle" />
                  )}
                </span>
                <span
                  className={`ml-2 shrink-0 font-mono text-[10px] tabular-nums ${
                    selectedState === s.code ? "text-paper-0/75" : "text-ink-3"
                  }`}
                >
                  {s.tripCount}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </section>

      <TripComparator
        trips={compareTrips}
        home={home}
        onRemove={(slug) => setCompareSlugs((prev) => prev.filter((s) => s !== slug))}
        onClear={() => setCompareSlugs([])}
      />
    </div>
  );
}
