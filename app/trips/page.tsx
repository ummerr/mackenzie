import type { Metadata } from "next";
import { feeLine, tripFeeLine } from "@/lib/california100";
import { loadHistory } from "@/lib/load";
import { SectionBar } from "../section-bar";
import { ShareButton } from "../share-button";
import { StatTiles, type StatTile } from "../stat-tiles";
import { loadAllTrips } from "./bits";
import { TripsExplorer, type ExplorerState, type ExplorerTrip } from "./explorer";
import { buildUnifiedPitch, unifiedDirectionsUrl, unifiedPhotoSrc } from "./trip-views";

export const metadata: Metadata = {
  title: "US & Canada Golf Trips — Mackenzie",
  description:
    "Ready-to-book weekend golf trips across all 50 US states and 10 Canadian provinces: public-access courses, airports, lodging, atlas maps, green fees, and day-by-day plans.",
  openGraph: {
    title: "US & Canada Golf Trips — Mackenzie",
    description:
      "Ready-to-book public-access golf weekends across all 50 US states and 10 Canadian provinces — courses, airports, maps, and group-chat pitches.",
  },
};

/** Hand-ranked North American bucket-list order so the hub opens with true
 *  pilgrimages rather than alphabetical Alabama -> Alaska -> Alberta. */
const FEATURED_ORDER: readonly string[] = [
  "bandon-dunes-pilgrimage",
  "pebble-once",
  "pinehurst-sandhills-flagship",
  "ns-cabot-cape-breton",
  "kohler-erin-hills",
  "kiawah-charleston-coast-flagship",
  "ab-banff-kananaskis-rockies",
  "streamsong-central-florida-flagship",
  "scottsdale-desert-classics",
  "sand-valley-central-wisconsin",
  "long-island-public-legends",
  "northern-michigan-dunes",
  "mackenzie-weekend",
  "maui-kapalua-wailea",
  "puget-sound-chambers-bay",
  "st-george-red-rock",
  "hilton-head-lowcountry",
  "bc-whistler-sea-to-sky",
  "southern-pines-ross-classics",
  "chattanooga-cumberland-plateau",
  "ozarks-big-cedar-lodge",
  "french-lick-southern-indiana",
  "sea-island-golden-isles-flagship",
  "on-muskoka-canadian-shield",
];

const FEATURED_RANK = new Map(FEATURED_ORDER.map((slug, idx) => [slug, idx + 1]));

export default async function UsTripsPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>;
}) {
  const sp = await searchParams;
  const { all } = loadAllTrips();
  const history = loadHistory();
  const caCount = all.byState.get("CA")?.length ?? 0;
  const canadaCount = all.trips.filter((t) => t.stateMeta.country === "CA").length;
  const totalJurisdictions = all.statesCovered + all.provincesCovered;

  const initialState =
    sp.state && all.byState.has(sp.state.toUpperCase()) ? sp.state.toUpperCase() : null;

  const tiles: StatTile[] = [
    {
      label: "US & Canada",
      value: `${all.statesCovered} + ${all.provincesCovered}`,
      note: `${all.statesCovered}/50 US states · ${all.provincesCovered}/10 Canadian provinces`,
      accent: true,
      kind: "num",
    },
    {
      label: "Weekend Trips",
      value: String(all.trips.length),
      note: `${all.trips.length - canadaCount} US · ${canadaCount} Canada · ${all.totalNights} nights`,
      kind: "num",
    },
    {
      label: "Public Courses",
      value: String(all.totalCourses),
      note: "Verified daily-fee, muni & resort access",
      kind: "num",
    },
    {
      label: "Played on List",
      value: `${all.totalPlayed}/${all.totalCourses}`,
      note: `${all.statesPlayed} US states · ${all.provincesPlayed} Canadian province${all.provincesPlayed === 1 ? "" : "s"}`,
      kind: "num",
    },
  ];

  const explorerStates: ExplorerState[] = all.states.map((s) => ({
    code: s.state.code,
    name: s.state.name,
    country: s.state.country,
    region: s.state.region,
    col: s.state.col,
    row: s.state.row,
    tripCount: s.tripCount,
    courseCount: s.courseCount,
    playedCount: s.playedCount,
    flagshipSlug: s.flagshipSlug,
  }));

  const explorerTrips: ExplorerTrip[] = all.trips.map((t) => {
    const firstCourseStop = t.stops.find((s) => s.kind === "course") ?? t.stops[0] ?? null;
    const directions = unifiedDirectionsUrl(t.stops);
    const pitch = buildUnifiedPitch(t, directions);
    return {
      slug: t.trip.slug,
      state: t.trip.state,
      stateName: t.stateMeta.name,
      country: t.stateMeta.country,
      region: t.stateMeta.region,
      tier: t.trip.tier,
      featuredRank: FEATURED_RANK.get(t.trip.slug) ?? (t.trip.tier === "flagship" ? 100 : 200),
      title: t.trip.title,
      tagline: t.trip.tagline,
      story: t.trip.story,
      nights: t.trip.nights,
      airportCode: t.trip.airport.code,
      airportDrive: t.trip.airport.drive,
      seasons: t.trip.seasons,
      feeLow: t.fee.low,
      feeHigh: t.fee.high,
      feeLabel: tripFeeLine(t.fee),
      played: t.played,
      courseCount: t.courses.length,
      courses: t.courses.map((c) => ({
        name: c.name,
        locality: c.locality,
        architect: c.architect,
        feeLabel: feeLine(c.fee),
        played: c.statePlayed === "played",
      })),
      heroSrc: t.photos.hero ? unifiedPhotoSrc(t.photos.basePath, t.photos.hero) : null,
      heroAlt: t.photos.hero?.caption ?? t.trip.title,
      heroWidth: t.photos.hero?.width ?? 1100,
      heroHeight: t.photos.hero?.height ?? 619,
      lat: firstCourseStop?.point.lat ?? null,
      lon: firstCourseStop?.point.lon ?? null,
      directions,
      pitch,
      searchText: [
        t.trip.title,
        t.trip.tagline,
        t.trip.state,
        t.stateMeta.name,
        t.stateMeta.country === "CA" ? "canada canadian" : "usa united states",
        t.trip.airport.code,
        t.trip.airport.name,
        t.trip.base,
        ...t.courses.flatMap((c) => [c.name, c.locality, c.architect ?? ""]),
      ]
        .join(" ")
        .toLowerCase(),
    };
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <SectionBar
        tabs={[
          { href: "/trips", label: `US & Canada (${all.trips.length})`, active: true },
          { href: "/california/trips", label: `California (${caCount})` },
          { href: "/california", label: "CA Public 100" },
          {
            href: "/courses",
            label: `Played Map${history ? ` (${history.facilities})` : ""}`,
            native: true,
          },
        ]}
        right={
          <ShareButton
            path="/trips"
            title="US & Canada Golf Trips — Mackenzie"
            text={`${all.trips.length} ready-to-book public golf weekends across all 50 US states and 10 Canadian provinces — courses, airports, maps, and itineraries.`}
            label="Share Trip Guide"
          />
        }
      />

      <section>
        <p className="kicker">Send To The Group Chat · Coast To Coast</p>
        <h1 className="display-poster mt-2 text-ink-0">North American Golf Trips.</h1>
        <p className="deck mt-4 max-w-2xl">
          Every US state and every Canadian province, one ready-to-book weekend at a time — two or
          three verified public-access standouts anchored around one airport and one home base, with
          National Geographic atlas maps, estimated green fees (USD), and a day-by-day plan.
        </p>

        <div className="slab-ink mt-6 p-1">
          <div className="bg-[var(--slab-bg)] px-5 py-3.5">
            <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.16em] slab-ink-muted">
              <span>Continental Coverage</span>
              <span className="slab-ink-accent">
                {all.statesCovered}/50 US states · {all.provincesCovered}/10 Canadian provinces ·{" "}
                {all.trips.length} itineraries
              </span>
            </div>
            <div className="mt-2 h-2 w-full bg-[var(--slab-bg-2)]">
              <div
                className="h-full bg-accent"
                style={{ width: `${Math.min(100, (totalJurisdictions / 60) * 100)}%` }}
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

      <TripsExplorer
        states={explorerStates}
        trips={explorerTrips}
        initialState={initialState}
      />
    </div>
  );
}
