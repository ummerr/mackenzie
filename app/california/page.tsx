import {
  tripPhotos,
  tripStops,
  AMAR_COMPONENTS,
  AMAR_COMPONENT_WORD,
  CHECK_GROUPS,
  CHECK_GROUP_WORD,
  feeLine,
  joinCalifornia100,
  valueOrdinal,
  type California100,
  type California100File,
  type ListRow,
} from "@/lib/california100";
import {
  loadCalifornia100,
  loadCalifornia100Geo,
  loadCalifornia100Photos,
  loadFacilityIndex,
  loadHistory,
} from "@/lib/load";
import { buildSources } from "@/lib/sources";
import { Colophon } from "../colophon";
import { LocationBar } from "../location-bar";
import { SectionBar } from "../section-bar";
import { ShareButton } from "../share-button";
import { StatTiles, type StatTile } from "../stat-tiles";
import { CaliforniaList, type RowCheck, type TableRow } from "./list";
import { Trips, TripStrip } from "./trips";

export const metadata = {
  title: "California Public 100 & Golf Trips",
  description:
    "The California Public 100 joined to the record — played, next to book from SF, nine weekend golf trips, and the 90-course map.",
  openGraph: {
    title: "California Public 100 & Golf Trips — Mackenzie",
    description:
      "The hundred best public-access courses in California, joined to the record with nine ready-to-book weekend trips.",
  },
};

function recordLine(r: ListRow): string {
  if (r.state === "played") {
    const rds = `${r.timesPlayed} rd${r.timesPlayed === 1 ? "" : "s"}`;
    const avg =
      r.avgScore === null ? "" : ` · avg ${r.avgScore}${r.shortRounds ? " (short)" : ""}`;
    const rank = r.personalRank === null ? "" : ` · Personal #${r.personalRank}`;
    return `${rds}${avg}${rank}`;
  }
  if (r.state === "facility-played") return `played ${r.layoutName ?? r.facilityName ?? "sister course"}`;
  return "to play";
}

function componentsLine(r: ListRow): string {
  return AMAR_COMPONENTS.map(
    (k) => `${AMAR_COMPONENT_WORD[k]} ${r.entry.amar.components[k].toFixed(1)}`,
  ).join(" · ");
}

function checkHref(source: string | null, file: California100File): string | null {
  if (source === null) return null;
  if (/^https?:\/\//.test(source)) return source;
  return file.sources[source]?.url ?? null;
}

function tableRows(
  list: California100,
  file: California100File,
  geo: ReturnType<typeof loadCalifornia100Geo>,
): TableRow[] {
  return list.rows.map((r) => {
    const e = r.entry;
    const pt = geo?.points[e.slug];
    const checks: RowCheck[] = CHECK_GROUPS.map((g) => ({
      group: g,
      word: CHECK_GROUP_WORD[g],
      verified: e.provenance.checks[g].verified,
      source: e.provenance.checks[g].source,
      href: checkHref(e.provenance.checks[g].source, file),
      note: e.provenance.checks[g].note,
    }));
    return {
      rank: e.rank,
      slug: e.slug,
      name: e.name,
      locality: e.locality,
      region: e.region,
      area: e.area,
      areaWord: file.areas[e.area] ?? e.area,
      status: e.status,
      architect: e.architect,
      yards: e.tee.yards,
      slope: e.tee.slope,
      rating: e.tee.rating,
      teeName: e.tee.name,
      fee: feeLine(e.fee),
      feeLow: e.fee.low ?? e.fee.high,
      feeNote: e.fee.note,
      access: e.access,
      value: e.value,
      valueOrd: valueOrdinal(e.value),
      valueNote: e.valueNote,
      tagKeys: e.tags,
      tags: e.tags.map((t) => file.tags[t] ?? t),
      housing: e.housing,
      gwCA: e.rankings.golfweekCA,
      gwUS: e.rankings.golfweekUS,
      gdScore: e.rankings.golfDigestScore,
      gdCA: e.rankings.golfDigestCA,
      gdPublic: e.rankings.golfDigestPublic,
      ycp: e.rankings.golfYCP,
      drive: e.drive.label,
      driveMinutes: e.drive.minutes,
      lat: pt?.lat ?? null,
      lon: pt?.lon ?? null,
      amarRank: e.amar.rank,
      amarTier: e.amar.tier,
      amarScore: e.amar.score,
      components: e.amar.components,
      verified: e.provenance.verified,
      checksVerified: checks.filter((c) => c.verified).length,
      checks,
      state: r.state,
      timesPlayed: r.timesPlayed,
      record: recordLine(r),
    };
  });
}

export default function California() {
  const file = loadCalifornia100();
  const index = loadFacilityIndex();
  const history = loadHistory();
  const geo = loadCalifornia100Geo();
  const photos = loadCalifornia100Photos();
  const list = file && index ? joinCalifornia100(file, index.bySlug, index.capturedAt) : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <SectionBar
        tabs={[
          { href: "/california", label: "CA Public 100", active: true },
          {
            href: "/california/trips",
            label: `CA Trips${list ? ` (${list.trips.length})` : ""}`,
          },
          { href: "/trips", label: "US & Canada Trips" },
          {
            href: "/courses",
            label: `Played Map${history ? ` (${history.facilities})` : ""}`,
            native: true,
          },
        ]}
        right={
          <ShareButton
            path="/california"
            title="California Public 100 — Mackenzie"
            text={
              list
                ? `${list.played}/100 California Public courses played, plus ${list.trips.length} weekend trips.`
                : "California Public 100 golf list & weekend trips."
            }
            label="Share CA 100"
          />
        }
      />

      {list === null ? (
        <div>
          <p className="kicker">Courses</p>
          <h1 className="display-poster mt-2">California 100.</h1>
          <p className="mt-4 font-mono text-[12px] text-ink-3">
            No california-100.json or courses.json on this checkout.
          </p>
        </div>
      ) : (
        <Body list={list} file={file!} history={history} geo={geo} photos={photos} />
      )}
    </div>
  );
}

function Body({
  list,
  file,
  history,
  geo,
  photos,
}: {
  list: California100;
  file: NonNullable<ReturnType<typeof loadCalifornia100>>;
  history: ReturnType<typeof loadHistory>;
  geo: ReturnType<typeof loadCalifornia100Geo>;
  photos: ReturnType<typeof loadCalifornia100Photos>;
}) {
  const next = list.nextUp;
  const cheap = list.cheapestUnplayed;
  const tiles: StatTile[] = [
    {
      label: "Played",
      value: `${list.played}/100`,
      note: `${list.roundsOnList} rounds · ${list.linked - list.played} sister courses played`,
      accent: true,
      kind: "num",
    },
    {
      label: "Top 25",
      value: `${list.top25Played}/25`,
      note: `Top 50: ${list.top50Played}/50 · Amar Top 10: ${list.amarTenPlayed}/10`,
      kind: "num",
    },
    {
      label: "Next Up (SF)",
      value: next ? next.entry.name : "—",
      note: next
        ? `${feeLine(next.entry.fee)} · ${next.entry.value ?? "—"} · #${next.entry.rank}`
        : undefined,
      kind: "text",
    },
    {
      label: "Best Budget Pick",
      value: cheap ? cheap.entry.name : "—",
      note: cheap ? `${feeLine(cheap.entry.fee)} · #${cheap.entry.rank}` : undefined,
      kind: "text",
    },
  ];

  const getBits = (t: California100["trips"][number]) => ({
    stops: tripStops(t, geo),
    photos: tripPhotos(t, photos),
  });

  return (
    <>
      {/* ── HERO & PROGRESS SLAB ─────────────────────────────────────────── */}
      <section>
        <p className="kicker">The To-Play List</p>
        <h1 className="display-poster mt-2 text-ink-0">California 100.</h1>
        <p className="deck mt-4 max-w-2xl">
          The hundred best public-access courses in California laid against the record —
          what&rsquo;s played, what to book next from San Francisco, and nine ready-to-send weekend
          trips.
        </p>

        <div className="slab-ink mt-6 p-1">
          <div className="bg-[var(--slab-bg)] px-5 py-3.5">
            <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.16em] slab-ink-muted">
              <span>Quest Progress</span>
              <span className="slab-ink-accent">{list.played}% complete</span>
            </div>
            <div className="mt-2 h-2 w-full bg-[var(--slab-bg-2)]">
              <div
                className="h-full bg-accent"
                style={{ width: `${Math.min(100, list.played)}%` }}
              />
            </div>
          </div>
          <StatTiles
            variant="slab"
            tiles={tiles}
            className="grid grid-cols-2 gap-px bg-[var(--slab-rule)] lg:grid-cols-4"
          />
        </div>
      </section>

      {/* ── 01: PROMOTED WEEKEND TRIP PHOTO STRIP (ABOVE THE 100-ROW TABLE) ─ */}
      {file.trips && <TripStrip trips={list.trips} bits={getBits} />}

      {/* ── 02: THE FULL 100 (INTERACTIVE PRESETS + CLICKABLE AREA CHIPS) ── */}
      <section className="rule-broadsheet mt-12" id="full-100">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="kicker">02 / Master Ledger</p>
            <h2 className="section-title mt-1">The Full 100</h2>
          </div>
          <span className="stamp text-ink-3">
            Sort by any column · click any course for yardage, fees &amp; notes
          </span>
        </div>

        <LocationBar context="california" />

        <CaliforniaList
          rows={tableRows(list, file, geo)}
          byArea={list.byArea}
          access={file.access}
          areas={file.areas}
          tags={file.tags}
          housing={file.housing}
        />
      </section>

      {/* ── 03: FULL WEEKEND TRIP CARDS ──────────────────────────────────── */}
      {file.trips && (
        <div className="rule-broadsheet mt-12">
          <Trips trips={list.trips} note={file.trips.note} geo={geo} bits={getBits} />
        </div>
      )}

      {/* ── 04: CURATED SHORTLISTS (2-COLUMN BROADSHEET) ─────────────────── */}
      <section className="rule-broadsheet mt-12 grid gap-8 lg:grid-cols-2">
        {file.amar && (
          <div>
            <p className="kicker">04 / Architecture First</p>
            <h2 className="section-title mt-1">Top 10 by Architecture &amp; Drama</h2>
            <p className="mt-2 text-[14px] leading-6 text-ink-2">
              Ranked by Amar Score — weighted toward architecture, coastal drama, and what&rsquo;s
              worth the drive from San Francisco.
            </p>
            <ol className="mt-4 space-y-1.5">
              {list.order.amar.slice(0, 10).map((i) => {
                const r = list.rows[i];
                return (
                  <li
                    key={r.entry.slug}
                    className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-l-[3px] bg-paper-1 px-3.5 py-2.5"
                    style={{ borderColor: r.state === "played" ? "var(--accent)" : "var(--line)" }}
                  >
                    <span className="w-7 shrink-0 font-mono text-[11px] font-semibold tabular-nums text-ink-3">
                      #{r.entry.amar.rank}
                    </span>
                    <a
                      href={`#r-${r.entry.rank}`}
                      className="text-[15px] font-medium text-ink-0 hover:text-accent-ink"
                    >
                      {r.entry.name}
                    </a>
                    <span
                      className="font-mono text-[11px] tabular-nums text-ink-2"
                      title={componentsLine(r)}
                    >
                      {r.entry.amar.score.toFixed(1)} · {r.entry.drive.label}
                    </span>
                    <span
                      className={`ml-auto shrink-0 font-mono text-[10px] uppercase tracking-[0.08em] ${
                        r.state === "played" ? "text-accent-ink" : "text-ink-3"
                      }`}
                    >
                      {recordLine(r)}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        <div>
          <p className="kicker">05 / Toughest Tests</p>
          <h2 className="section-title mt-1">Hardest by slope</h2>
          <p className="mt-2 text-[14px] leading-6 text-ink-2">
            Slope isn&rsquo;t quality — it&rsquo;s which courses can beat you up from the rated back
            tees.
          </p>
          <ol className="mt-4 space-y-1.5">
            {list.hardest.map((r) => (
              <li
                key={r.entry.slug}
                className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-l-[3px] bg-paper-1 px-3.5 py-2.5"
                style={{ borderColor: r.state === "played" ? "var(--accent)" : "var(--line)" }}
              >
                <span className="w-7 shrink-0 font-mono text-[11px] tabular-nums text-ink-3">
                  #{r.entry.rank}
                </span>
                <a
                  href={`#r-${r.entry.rank}`}
                  className="text-[15px] font-medium text-ink-0 hover:text-accent-ink"
                >
                  {r.entry.name}
                </a>
                <span className="font-mono text-[11px] tabular-nums text-ink-2">
                  slope {r.entry.tee.slope} ·{" "}
                  {r.entry.tee.yards === null
                    ? "—"
                    : `${r.entry.tee.yards.toLocaleString("en-US")} yd`}
                </span>
                <span
                  className={`ml-auto shrink-0 font-mono text-[10px] uppercase tracking-[0.08em] ${
                    r.state === "played" ? "text-accent-ink" : "text-ink-3"
                  }`}
                >
                  {recordLine(r)}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── COLLAPSIBLE COLOPHON ─────────────────────────────────────────── */}
      <Colophon
        sources={buildSources({ history, california: list }).filter(
          (s) => s.id === "map" || s.id === "california",
        )}
        note={
          <>
            Compiled {list.compiledAt} ({list.verified}/100 rows fully verified · {list.checks}/500
            individual claim checks) from Golfweek, Golf Digest, and GOLF lists, joined live to{" "}
            <code>public/data/courses.json</code> captured {list.capturedAt}.
          </>
        }
      />
    </>
  );
}
