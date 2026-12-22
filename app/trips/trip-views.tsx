import Link from "next/link";
import { feeLine, photoCredit, teeLine, tripFeeLine, type Photo } from "@/lib/california100";
import {
  parseDriveMinutes,
  tripCourseSpread,
  type TripScoreBreakdown,
} from "@/lib/trip-ranking";
import type { CourseScorecard } from "@/lib/trip-scorecards";
import {
  US_REGION_LABEL,
  type UnifiedCourseRow,
  type UnifiedTripStop,
  type UnifiedTripView,
} from "@/lib/us-trips";
import { ShareTrip } from "../california/share";
import { WeekendBudgetEstimator } from "./budget-estimator";
import { CourseScorecardPanel } from "./course-scorecard";
import { TripTravelBadge } from "./travel-badge";
import { UnifiedFromAbove, UnifiedTripMap } from "./trip-map";

export const usTripPath = (slug: string) => `/trips/${slug}`;

export function unifiedPhotoSrc(basePath: string, ph: Photo): string {
  return `${basePath}/${ph.file}`;
}

export function unifiedDirectionsUrl(stops: UnifiedTripStop[]): string | null {
  if (stops.length < 2) return null;
  const q = (s: UnifiedTripStop) => `${s.point.lat.toFixed(5)},${s.point.lon.toFixed(5)}`;
  const u = new URL("https://www.google.com/maps/dir/");
  u.searchParams.set("api", "1");
  u.searchParams.set("origin", q(stops[0]));
  u.searchParams.set("destination", q(stops[stops.length - 1]));
  if (stops.length > 2) u.searchParams.set("waypoints", stops.slice(1, -1).map(q).join("|"));
  u.searchParams.set("travelmode", "driving");
  return u.toString();
}

export function buildUnifiedPitch(t: UnifiedTripView, directions: string | null): string {
  const { trip, stateMeta } = t;
  const fee = tripFeeLine(t.fee);
  const courses = t.courses
    .map((c) => `${c.caRank ? `#${c.caRank} ` : ""}${c.name} (${feeLine(c.fee)})`)
    .join(" · ");
  const lines = [
    `⛳ ${trip.title} — ${stateMeta.name} (${trip.nights} nights · Fly ${trip.airport.code}, ${trip.airport.drive})`,
    `Courses: ${courses}`,
    fee !== "—" ? `Est. green fees: ${fee}/player` : null,
    `Base: ${trip.base} · Best: ${trip.when}`,
    directions ? `Driving route: ${directions}` : null,
  ];
  return lines.filter(Boolean).join("\n");
}

function PhotoCredit({ ph, className = "" }: { ph: Photo; className?: string }) {
  return (
    <span className={className}>
      <a
        href={ph.source.page}
        target="_blank"
        rel="noopener noreferrer"
        className="hover:text-accent-ink"
      >
        {photoCredit(ph)}
      </a>
    </span>
  );
}

function UnifiedHero({
  basePath,
  ph,
  children,
}: {
  basePath: string;
  ph: Photo;
  children: React.ReactNode;
}) {
  return (
    <figure className="relative overflow-hidden border rule">
      <img
        src={unifiedPhotoSrc(basePath, ph)}
        alt={ph.caption}
        width={ph.width}
        height={ph.height}
        loading="eager"
        fetchPriority="high"
        className="block aspect-[4/3] w-full object-cover sm:aspect-[21/9]"
      />
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(to top, rgba(10,12,10,0.92) 0%, rgba(10,12,10,0.62) 38%, rgba(10,12,10,0.16) 62%, rgba(10,12,10,0) 78%, rgba(10,12,10,0.48) 100%)",
        }}
      />
      <div className="absolute inset-x-0 bottom-0 p-4 text-[#f7f4ec] sm:p-6">{children}</div>
      <figcaption className="absolute right-2 top-2 bg-[rgba(10,12,10,0.58)] px-1.5 py-0.5 font-mono text-[9px] leading-4 text-[#e5dfd0]">
        {ph.caption} · <PhotoCredit ph={ph} />
      </figcaption>
    </figure>
  );
}

function UnifiedPicture({
  basePath,
  ph,
  aspect = "4 / 3",
}: {
  basePath: string;
  ph: Photo;
  aspect?: string;
}) {
  return (
    <figure>
      <img
        src={unifiedPhotoSrc(basePath, ph)}
        alt={ph.caption}
        width={ph.width}
        height={ph.height}
        loading="lazy"
        decoding="async"
        className="block w-full border bg-paper-2 object-cover rule"
        style={{ aspectRatio: aspect }}
      />
      <figcaption className="mt-1 flex flex-wrap justify-between gap-x-3 font-mono text-[10px] leading-4 text-ink-3">
        <span>{ph.caption}</span>
        <PhotoCredit ph={ph} />
      </figcaption>
    </figure>
  );
}

function stateLabel(c: UnifiedCourseRow): string {
  if (c.statePlayed === "played") return `Played${c.timesPlayed > 1 ? ` ${c.timesPlayed}×` : ""}`;
  if (c.statePlayed === "facility-played") return "Sister course played";
  return "To play";
}

function stampLine(t: UnifiedTripView): string {
  const { trip, stateMeta } = t;
  const fee = tripFeeLine(t.fee);
  return [
    stateMeta.name,
    `${trip.nights} night${trip.nights === 1 ? "" : "s"}`,
    `Fly ${trip.airport.code}`,
    `${trip.airport.drive} to first tee`,
    t.driveFromSf ? `${t.driveFromSf} from SF` : null,
    fee === "—" ? null : `Est. ${fee}/player`,
    t.played ? `${t.played}/${t.courses.length} played` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

function milesLine(stops: UnifiedTripStop[], i: number, isCa: boolean): string {
  const stop = stops[i + 1];
  if (!stop || stop.milesFromPrev === null) return "";
  const prevLabel = i === 0 ? stops[0].label : isCa ? `#${stops[i].label}` : `Stop ${stops[i].label}`;
  return ` · ${stop.milesFromPrev} mi from ${prevLabel}`;
}

export function UsTripFull({
  t,
  score = null,
  totalTrips = 101,
  scorecards = {},
  moreInState,
  nearbyTrips,
}: {
  t: UnifiedTripView;
  score?: TripScoreBreakdown | null;
  totalTrips?: number;
  scorecards?: Record<string, CourseScorecard>;
  moreInState: UnifiedTripView[];
  nearbyTrips: UnifiedTripView[];
}) {
  const { trip, stateMeta, stops, photos } = t;
  const isCa = t.source === "california-100";
  const dirs = unifiedDirectionsUrl(stops);
  const pitch = buildUnifiedPitch(t, dirs);
  const firstStop = stops.find((s) => s.kind === "course") ?? stops[0] ?? null;
  const spread = tripCourseSpread(stops);

  const title = (
    <>
      <p className="stamp">
        {score && (
          <>
            <span className="bg-accent px-1.5 py-0.5 text-white">
              Ranked #{score.rank} of {totalTrips} · {score.total.toFixed(1)} ({score.tier})
            </span>{" "}
            ·{" "}
          </>
        )}
        <Link href="/trips" className="hover:text-accent-ink">
          US &amp; Canada Golf Trips
        </Link>{" "}
        ·{" "}
        <Link href={`/trips?state=${stateMeta.code}`} className="hover:text-accent-ink">
          {stateMeta.name}
        </Link>{" "}
        · {US_REGION_LABEL[stateMeta.region]}
      </p>
      <h1 className="mt-2 font-serif text-[40px] leading-[0.93] tracking-[-0.01em] sm:text-[62px]">
        {trip.title}
      </h1>
      <p className="mt-2 font-mono text-[12px]">{trip.tagline}</p>
      <p className="stamp mt-2">{stampLine(t)}</p>
    </>
  );

  const courseCells = t.courses.map((c, i) => ({
    c,
    ph: photos.byCourse[c.slug]?.[0] ?? null,
    stop: stops[i + 1] ?? null,
    hasScorecard: Boolean(scorecards[c.slug]),
  }));
  const fallbackVisualCells = courseCells.filter(
    (x) => x.ph || (!x.hasScorecard && x.stop && x.stop.precision === "course_feature"),
  );
  const showCoursePictures = fallbackVisualCells.length > 0;

  return (
    <article>
      {photos.hero ? (
        <UnifiedHero basePath={photos.basePath} ph={photos.hero}>
          <div className="text-[#f7f4ec] [&_.stamp]:text-[#e5dfd0] [&_p.font-mono]:text-[#e5dfd0]">
            {title}
          </div>
        </UnifiedHero>
      ) : (
        <div className="text-ink-0 [&_.stamp]:text-ink-3 [&_p.font-mono]:text-ink-2">{title}</div>
      )}

      {score && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border bg-paper-1 px-4 py-2.5 font-mono text-[11px] rule">
          <span className="text-ink-0">
            <strong>Power Rank #{score.rank}</strong> of {totalTrips} · Score{" "}
            <strong>{score.total.toFixed(1)}</strong> ({score.tier})
          </span>
          <span className="flex flex-wrap gap-x-4 gap-y-1 text-ink-2">
            <span>Pedigree {score.components.pedigree.toFixed(1)}/10</span>
            <span>Value {score.components.value.toFixed(1)}/10</span>
            <span>Logistics {score.components.logistics.toFixed(1)}/10</span>
            <span>Season {score.components.season.toFixed(1)}/10</span>
            <span className="text-ink-0">{spread.label}</span>
          </span>
        </div>
      )}

      <TripTravelBadge
        lat={firstStop?.point.lat ?? null}
        lon={firstStop?.point.lon ?? null}
        airportDriveMin={parseDriveMinutes(trip.airport.drive)}
        overallScore={score?.total ?? 80}
      />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <ShareTrip
          path={usTripPath(trip.slug)}
          title={`${trip.title} — ${stateMeta.name} Golf Trip Guide`}
          pitch={pitch}
          directions={dirs}
        />
        <div className="flex flex-wrap items-center gap-1.5">
          {trip.seasons.map((s) => (
            <span
              key={s}
              className="stamp border bg-paper-2 px-2 py-0.5 text-ink-2 rule"
            >
              {s}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-start">
        <p className="max-w-2xl text-[16px] leading-7 text-ink-1">{trip.story}</p>
        {stops.length > 0 && (
          <UnifiedTripMap stops={stops} width={640} height={540} rankPrefix={isCa} />
        )}
      </div>

      <h2 className="kicker mt-10">The Courses</h2>
      <ol className="mt-4 space-y-2" aria-label="The courses">
        {t.courses.map((c, i) => (
          <li
            key={c.slug}
            className="border-l-[3px] bg-paper-2 px-3.5 py-3 sm:px-4"
            style={{
              borderColor: c.statePlayed === "played" ? "var(--accent)" : "var(--line)",
            }}
          >
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="w-7 shrink-0 font-mono text-[11px] font-semibold tabular-nums text-ink-3">
                {c.caRank ? `#${c.caRank}` : `0${i + 1}`}
              </span>
              {c.caRank ? (
                <Link
                  href={`/california#r-${c.caRank}`}
                  className="text-[15px] font-medium leading-snug text-ink-0 hover:text-accent-ink"
                >
                  {c.name}
                </Link>
              ) : c.url ? (
                <a
                  href={c.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[15px] font-medium leading-snug text-ink-0 hover:text-accent-ink"
                >
                  {c.name} ↗
                </a>
              ) : (
                <span className="text-[15px] font-medium leading-snug text-ink-0">{c.name}</span>
              )}
              <span className="font-mono text-[11px] tabular-nums text-ink-2">
                {c.locality}, {c.state} · {feeLine(c.fee)}
                {c.fee.note ? ` (${c.fee.note})` : ""}
                {c.architect ? ` · ${c.architect}` : ""}
                {c.tee.yards || c.tee.slope ? ` · ${teeLine(c.tee)}` : ""}
                {milesLine(stops, i, isCa)}
              </span>
              <span
                className={`ml-auto shrink-0 font-mono text-[10px] uppercase tracking-[0.08em] ${
                  c.statePlayed === "played" ? "text-accent-ink" : "text-ink-3"
                }`}
              >
                {stateLabel(c)}
              </span>
            </div>
            {c.highlight && (
              <p className="mt-1.5 pl-10 text-[13px] leading-5 text-ink-2">{c.highlight}</p>
            )}
            {scorecards[c.slug] && (
              <div className="pl-0 sm:pl-10">
                <CourseScorecardPanel
                  name={c.name}
                  scorecard={scorecards[c.slug]}
                  expectedYards={c.tee.yards}
                  mapPoint={stops[i + 1]?.point ?? null}
                  mapPrecision={stops[i + 1]?.precision ?? null}
                />
              </div>
            )}
          </li>
        ))}
      </ol>

      {showCoursePictures && (
        <div
          className={`mt-4 grid grid-cols-1 gap-3 ${
            fallbackVisualCells.length === 1
              ? "max-w-sm"
              : fallbackVisualCells.length === 2
                ? "sm:grid-cols-2"
                : "sm:grid-cols-3"
          }`}
        >
          {fallbackVisualCells.map(({ c, ph, stop }) => {
            const idx = t.courses.findIndex((x) => x.slug === c.slug);
            return (
              <div key={c.slug}>
                {ph ? (
                  <UnifiedPicture basePath={photos.basePath} ph={ph} />
                ) : stop && stop.precision === "course_feature" ? (
                  <UnifiedFromAbove
                    point={stop.point}
                    name={c.name}
                    precision={stop.precision}
                  />
                ) : (
                  <div className="flex aspect-[4/3] items-end border bg-paper-2 p-3 font-mono text-[10px] leading-4 text-ink-3 rule">
                    {c.locality}, {c.state}
                  </div>
                )}
                <p className="mt-1.5 font-mono text-[11px] text-ink-1">
                  <span className="text-ink-3">{c.caRank ? `#${c.caRank}` : `0${idx + 1}`}</span>{" "}
                  {c.name}
                  {!ph && " · Aerial GPS (no published scorecard)"}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {photos.gallery.length > 0 && (
        <>
          <h2 className="kicker mt-10">Off the Course</h2>
          <div
            className={`mt-4 grid grid-cols-1 gap-3 ${photos.gallery.length === 1 ? "" : "sm:grid-cols-2"}`}
          >
            {photos.gallery.map((ph) => (
              <UnifiedPicture
                key={ph.file}
                basePath={photos.basePath}
                ph={ph}
                aspect={photos.gallery.length === 1 ? "21 / 9" : "3 / 2"}
              />
            ))}
          </div>
        </>
      )}

      <h2 className="kicker mt-10">Trip Logistics</h2>
      <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-3">
        <div className="card p-4">
          <dt className="stamp text-ink-3">Airport</dt>
          <dd className="mt-1.5 text-[14px] leading-5 text-ink-1">
            <strong className="text-ink-0">{trip.airport.code}</strong> {trip.airport.name},{" "}
            {trip.airport.drive}
            {trip.airport.note ? ` — ${trip.airport.note}` : ""}
          </dd>
        </div>
        <div className="card p-4">
          <dt className="stamp text-ink-3">Where to stay</dt>
          <dd className="mt-1.5 text-[14px] leading-5 text-ink-1">{trip.base}</dd>
        </div>
        <div className="card p-4">
          <dt className="stamp text-ink-3">Best season</dt>
          <dd className="mt-1.5 text-[14px] leading-5 text-ink-1">{trip.when}</dd>
        </div>
      </dl>

      {trip.days.length > 0 && (
        <ol className="mt-4 space-y-2 border-t pt-4 rule" aria-label="Day-by-day itinerary">
          {trip.days.map((d, i) => (
            <li key={i} className="text-[14px] leading-6 text-ink-1">
              {d}
            </li>
          ))}
        </ol>
      )}

      <WeekendBudgetEstimator
        title={trip.title}
        nights={trip.nights}
        rounds={t.courses.length}
        feeLow={t.fee.low}
        feeHigh={t.fee.high}
      />

      {(moreInState.length > 0 || nearbyTrips.length > 0) && (
        <section className="rule-broadsheet mt-12">
          <p className="kicker">Keep Planning</p>
          <h2 className="section-title mt-1">
            {moreInState.length > 0
              ? `More trips in ${stateMeta.name}`
              : `More trips in ${US_REGION_LABEL[stateMeta.region]}`}
          </h2>
          <ol className="mt-4 grid gap-3 sm:grid-cols-3">
            {(moreInState.length > 0 ? moreInState : nearbyTrips).slice(0, 3).map((other) => (
              <li key={other.trip.slug} className="card p-4">
                <p className="stamp text-ink-3">
                  {other.stateMeta.name} · {other.trip.nights}N · {other.trip.airport.code}
                </p>
                <h3 className="mt-1.5 font-serif text-[22px] leading-tight text-ink-0">
                  <Link href={usTripPath(other.trip.slug)} className="hover:text-accent-ink">
                    {other.trip.title}
                  </Link>
                </h3>
                <p className="mt-1 font-mono text-[11px] text-ink-2">
                  {other.courses.map((c) => c.name).join(" · ")}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </article>
  );
}
