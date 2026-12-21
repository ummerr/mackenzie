"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  TRIP_SEASONS,
  US_REGIONS,
  US_REGION_LABEL,
  type TripCountry,
  type TripSeason,
  type UsRegion,
} from "@/lib/us-trips";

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
  title: string;
  tagline: string;
  nights: number;
  airportCode: string;
  airportDrive: string;
  seasons: TripSeason[];
  feeLow: number | null;
  feeHigh: number | null;
  feeLabel: string;
  played: number;
  courseCount: number;
  courses: { name: string; locality: string; architect: string | null; played: boolean }[];
  heroSrc: string | null;
  heroAlt: string;
  heroWidth: number;
  heroHeight: number;
  searchText: string;
}

type BudgetFilter = "all" | "value" | "mid" | "splurge";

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
  const [selectedState, setSelectedState] = useState<string | null>(initialState);
  const [country, setCountry] = useState<TripCountry | "all">("all");
  const [region, setRegion] = useState<UsRegion | "all">("all");
  const [season, setSeason] = useState<TripSeason | "all">("all");
  const [budget, setBudget] = useState<BudgetFilter>("all");
  const [onlyPlayed, setOnlyPlayed] = useState(false);
  const [query, setQuery] = useState("");

  const stateByCode = useMemo(
    () => new Map(states.map((s) => [s.code, s])),
    [states],
  );
  const usStates = useMemo(() => states.filter((s) => s.country === "US"), [states]);
  const caProvinces = useMemo(
    () => [...states.filter((s) => s.country === "CA")].sort((a, b) => a.col - b.col),
    [states],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return trips.filter((t) => {
      if (selectedState && t.state !== selectedState) return false;
      if (country !== "all" && t.country !== country) return false;
      if (region !== "all" && t.region !== region) return false;
      if (season !== "all" && !t.seasons.includes(season)) return false;
      if (onlyPlayed && t.played === 0) return false;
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
  }, [trips, selectedState, country, region, season, budget, onlyPlayed, query]);

  const hasFilters =
    selectedState !== null ||
    country !== "all" ||
    region !== "all" ||
    season !== "all" ||
    budget !== "all" ||
    onlyPlayed ||
    query.trim().length > 0;

  function resetFilters() {
    setSelectedState(null);
    setCountry("all");
    setRegion("all");
    setSeason("all");
    setBudget("all");
    setOnlyPlayed(false);
    setQuery("");
  }

  function pickState(code: string) {
    setSelectedState((prev) => (prev === code ? null : code));
    setRegion("all");
    setCountry("all");
  }

  const activeStateObj = selectedState ? stateByCode.get(selectedState) ?? null : null;

  return (
    <div className="mt-10">
      {/* ── 01: INTERACTIVE NORTH AMERICA CARTOGRAM (CANADA + 50 US STATES) ─ */}
      <section className="rule-broadsheet">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="kicker">01 / US &amp; Canada</p>
            <h2 className="section-title mt-1">Pick a state or province</h2>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-accent" /> Played there
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 border border-ink-2 bg-paper-2" /> Multi-trip
            </span>
          </div>
        </div>

        {/* Canada 10-Province west-to-east band */}
        {caProvinces.length > 0 && (
          <div className="pan-x mt-5 pb-1">
            <p className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-3">
              Canada · 10 Provinces (West → East)
            </p>
            <div
              className="grid min-w-[640px] gap-1.5"
              style={{ gridTemplateColumns: "repeat(10, minmax(0, 1fr))" }}
              role="group"
              aria-label="10-province Canadian golf trip map"
            >
              {caProvinces.map((s) => {
                const on = selectedState === s.code;
                const dimmed =
                  (country === "US" || (region !== "all" && s.region !== region)) && !on;
                const multi = s.tripCount > 1;
                return (
                  <button
                    key={s.code}
                    type="button"
                    onClick={() => pickState(s.code)}
                    title={`${s.name}: ${s.tripCount} trip${s.tripCount === 1 ? "" : "s"}, ${s.courseCount} courses${s.playedCount ? `, ${s.playedCount} played` : ""}`}
                    className={`relative flex h-12 cursor-pointer flex-col items-center justify-center border transition-colors ${
                      on
                        ? "border-ink-0 bg-ink-0 text-paper-0"
                        : multi
                          ? "border-ink-2/60 bg-paper-2 text-ink-0 hover:border-ink-0 hover:bg-paper-1"
                          : "rule bg-paper-1 text-ink-1 hover:border-ink-0 hover:text-ink-0"
                    } ${dimmed ? "opacity-35" : ""}`}
                  >
                    <span className="font-mono text-[12px] font-semibold tracking-[0.06em]">
                      {s.code}
                    </span>
                    <span
                      className={`font-mono text-[9px] tabular-nums ${
                        on ? "text-paper-0/75" : "text-ink-3"
                      }`}
                    >
                      {s.tripCount}
                    </span>
                    {s.playedCount > 0 && (
                      <span
                        aria-hidden
                        className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-accent"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* United States 50-State tile-grid cartogram */}
        <div className="pan-x mt-4 pb-2">
          <p className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-3">
            United States · 50 States
          </p>
          <div
            className="grid min-w-[640px] gap-1.5"
            style={{
              gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
              gridTemplateRows: "repeat(8, minmax(0, 1fr))",
            }}
            role="group"
            aria-label="50-state US golf trip map"
          >
            {usStates.map((s) => {
              const on = selectedState === s.code;
              const dimmed =
                (country === "CA" || (region !== "all" && s.region !== region)) && !on;
              const multi = s.tripCount > 1;
              return (
                <button
                  key={s.code}
                  type="button"
                  onClick={() => pickState(s.code)}
                  title={`${s.name}: ${s.tripCount} trip${s.tripCount === 1 ? "" : "s"}, ${s.courseCount} courses${s.playedCount ? `, ${s.playedCount} played` : ""}`}
                  style={{ gridColumn: s.col + 1, gridRow: s.row + 1 }}
                  className={`relative flex h-12 cursor-pointer flex-col items-center justify-center border transition-colors ${
                    on
                      ? "border-ink-0 bg-ink-0 text-paper-0"
                      : multi
                        ? "border-ink-2/60 bg-paper-2 text-ink-0 hover:border-ink-0 hover:bg-paper-1"
                        : "rule bg-paper-1 text-ink-1 hover:border-ink-0 hover:text-ink-0"
                  } ${dimmed ? "opacity-35" : ""}`}
                >
                  <span className="font-mono text-[12px] font-semibold tracking-[0.06em]">
                    {s.code}
                  </span>
                  <span
                    className={`font-mono text-[9px] tabular-nums ${
                      on ? "text-paper-0/75" : "text-ink-3"
                    }`}
                  >
                    {s.tripCount}
                  </span>
                  {s.playedCount > 0 && (
                    <span
                      aria-hidden
                      className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-accent"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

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
              onClick={() => setSelectedState(null)}
              className="cursor-pointer font-mono text-[10px] uppercase tracking-[0.14em] text-accent-ink hover:underline"
            >
              Show all US &amp; Canada ×
            </button>
          </div>
        )}
      </section>

      {/* ── 02: FILTER BAR + TRIP CARDS ──────────────────────────────────── */}
      <section className="rule-broadsheet mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="kicker">02 / Ready-To-Send Itineraries</p>
            <h2 className="section-title mt-1">
              {activeStateObj
                ? `${activeStateObj.name} golf trips`
                : region !== "all"
                  ? US_REGION_LABEL[region]
                  : country === "CA"
                    ? "Canada · All 10 provinces"
                    : country === "US"
                      ? "United States · All 50 states"
                      : "All US & Canada trips"}
            </h2>
          </div>
          <p className="stamp text-ink-3">
            {filtered.length} of {trips.length} trip{trips.length === 1 ? "" : "s"} shown
          </p>
        </div>

        <div className="mt-5 space-y-3 border bg-paper-1 p-3.5 rule sm:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search state, province, course, city, architect, or airport (e.g. Cabot, Banff, Bandon, YYZ)…"
              aria-label="Search golf trips"
              className="min-w-[240px] flex-1 border bg-paper-0 px-3 py-1.5 font-mono text-[12px] text-ink-0 placeholder:text-ink-3 rule focus:border-ink-0 focus:outline-none"
            />
            <select
              value={selectedState ?? ""}
              onChange={(e) => {
                setSelectedState(e.target.value || null);
                if (e.target.value) {
                  setCountry("all");
                  setRegion("all");
                }
              }}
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
            <button
              type="button"
              onClick={() => setOnlyPlayed((v) => !v)}
              className={`cursor-pointer border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors ${
                onlyPlayed
                  ? "border-accent bg-accent text-white"
                  : "rule bg-paper-0 text-ink-2 hover:border-ink-0 hover:text-ink-0"
              }`}
            >
              Played only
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

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-3">
              Country:
            </span>
            {(
              [
                ["all", "All"],
                ["US", "United States"],
                ["CA", "Canada"],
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
                  country === code
                    ? "border-ink-0 bg-ink-0 text-paper-0"
                    : "rule bg-paper-0 text-ink-2 hover:text-ink-0"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-3">
              Region:
            </span>
            <button
              type="button"
              onClick={() => setRegion("all")}
              className={`cursor-pointer border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${
                region === "all"
                  ? "border-ink-0 bg-ink-0 text-paper-0"
                  : "rule bg-paper-0 text-ink-2 hover:text-ink-0"
              }`}
            >
              All
            </button>
            {US_REGIONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setRegion(r);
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

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-3">
              Season:
            </span>
            <button
              type="button"
              onClick={() => setSeason("all")}
              className={`cursor-pointer border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${
                season === "all"
                  ? "border-ink-0 bg-ink-0 text-paper-0"
                  : "rule bg-paper-0 text-ink-2 hover:text-ink-0"
              }`}
            >
              Any
            </button>
            {TRIP_SEASONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSeason(s)}
                className={`cursor-pointer border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${
                  season === s
                    ? "border-ink-0 bg-ink-0 text-paper-0"
                    : "rule bg-paper-0 text-ink-2 hover:text-ink-0"
                }`}
              >
                {s}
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
        ) : (
          <ol className="mt-6 grid gap-5 md:grid-cols-2">
            {filtered.map((t) => (
              <li
                key={t.slug}
                className="group overflow-hidden border bg-paper-1 transition-colors rule hover:border-ink-0"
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
                          "linear-gradient(to top, rgba(14,17,14,0.9) 0%, rgba(14,17,14,0.22) 55%, rgba(14,17,14,0.35) 100%)",
                      }}
                    />
                    <span className="stamp absolute left-3 top-2.5 bg-[rgba(14,17,14,0.75)] px-2 py-0.5 text-[#f6f2e8]">
                      {t.state} · {t.stateName}
                      {t.country === "CA" ? " · Canada" : ""}
                      {t.tier === "flagship" ? " · Flagship" : ""}
                    </span>
                    <span className="stamp absolute right-3 top-2.5 bg-[rgba(14,17,14,0.75)] px-2 py-0.5 text-[#e5dfd0]">
                      {t.nights}N · {t.airportCode}
                    </span>
                    <div className="absolute inset-x-0 bottom-0 p-3.5 text-[#f7f4ec]">
                      <h3 className="font-serif text-[28px] leading-[0.98] group-hover:text-[#ffd3bf]">
                        {t.title}
                      </h3>
                      <p className="mt-1 line-clamp-1 font-mono text-[11px] text-[#e5dfd0]">
                        {t.tagline}
                      </p>
                    </div>
                  </div>
                </Link>
                <div className="p-4">
                  <ol className="space-y-1">
                    {t.courses.map((c, idx) => (
                      <li
                        key={c.name}
                        className="flex items-baseline justify-between gap-2 font-mono text-[11px]"
                      >
                        <span className="truncate text-ink-0">
                          <span className="text-ink-3">0{idx + 1}</span> {c.name}
                          <span className="text-ink-3"> · {c.locality}</span>
                        </span>
                        {c.played && (
                          <span className="shrink-0 text-[9px] uppercase tracking-[0.1em] text-accent-ink">
                            Played
                          </span>
                        )}
                      </li>
                    ))}
                  </ol>
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t pt-3 font-mono text-[10px] uppercase tracking-[0.12em] rule">
                    <span className="text-ink-2">
                      {t.feeLabel === "—" ? `${t.courseCount} rounds` : `Est. ${t.feeLabel}/player`}
                      {" · "}
                      {t.airportDrive} from {t.airportCode}
                    </span>
                    <Link
                      href={`/trips/${t.slug}`}
                      className="text-ink-0 hover:text-accent-ink"
                    >
                      Full guide →
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* ── 03: ALL 60 JURISDICTIONS DIRECTORY (CANADA + US) ─────────────── */}
      <section className="rule-broadsheet mt-12">
        <p className="kicker">03 / Directory</p>
        <h2 className="section-title mt-1">Every Canadian province &amp; US state</h2>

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
                      setSelectedState(s.code);
                      setRegion("all");
                      setCountry("all");
                      window.scrollTo({ top: 0, behavior: "smooth" });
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
                  setSelectedState(s.code);
                  setRegion("all");
                  setCountry("all");
                  window.scrollTo({ top: 0, behavior: "smooth" });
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
    </div>
  );
}
