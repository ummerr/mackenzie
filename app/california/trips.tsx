import Link from "next/link";
import {
  feeLine,
  tripFeeLine,
  type California100Geo,
  type Photo,
  type TripPhotos,
  type TripStop,
  type TripView,
} from "@/lib/california100";
import { Hero, photoSrc, Picture } from "./photo";
import { ShareTrip } from "./share";
import { FromAbove, TripMap } from "./trip-map";

export const tripPath = (slug: string) => `/california/trips/${slug}`;

/** Google Maps multi-stop driving route: airport, then courses in order. */
export function directionsUrl(stops: TripStop[]): string | null {
  if (stops.length < 2) return null;
  const q = (s: TripStop) => `${s.point.lat.toFixed(5)},${s.point.lon.toFixed(5)}`;
  const u = new URL("https://www.google.com/maps/dir/");
  u.searchParams.set("api", "1");
  u.searchParams.set("origin", q(stops[0]));
  u.searchParams.set("destination", q(stops[stops.length - 1]));
  if (stops.length > 2) u.searchParams.set("waypoints", stops.slice(1, -1).map(q).join("|"));
  u.searchParams.set("travelmode", "driving");
  return u.toString();
}

/** Crisp 6-line iMessage/WhatsApp pitch ready to drop into a golf group chat. */
export function buildTripPitch(t: TripView, directions: string | null): string {
  const { trip } = t;
  const fee = tripFeeLine(t.fee);
  const courses = t.rows
    .map((r) => `#${r.entry.rank} ${r.entry.name} (${feeLine(r.entry.fee)})`)
    .join(" · ");
  const lines = [
    `⛳ ${trip.title} (${trip.nights} nights · Fly ${trip.airport.code}, ${trip.airport.drive})`,
    `Courses: ${courses}`,
    fee !== "—" ? `Est. green fees: ${fee}/player` : null,
    `Base: ${trip.base} · Best: ${trip.when}`,
    directions ? `Driving route: ${directions}` : null,
  ];
  return lines.filter(Boolean).join("\n");
}

export interface TripBits {
  stops: TripStop[];
  photos: TripPhotos;
}

/** Compact horizontal photo strip rendered above the 100-row table on /california
 *  so visitors immediately discover all nine ready-to-send weekend itineraries. */
export function TripStrip({
  trips,
  bits,
}: {
  trips: TripView[];
  bits: (t: TripView) => TripBits;
}) {
  if (trips.length === 0) return null;
  return (
    <section className="rule-broadsheet mt-12">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="kicker">01 / Ready-To-Book Weekends</p>
          <h2 className="section-title mt-1">Nine California golf trips</h2>
        </div>
        <Link
          href="/california/trips"
          className="stamp border bg-paper-1 px-3 py-1.5 text-ink-0 rule hover:border-ink-0 hover:text-accent-ink"
        >
          All {trips.length} full itineraries →
        </Link>
      </div>
      <div className="pan-x mt-5 -mx-4 px-4 pb-2 sm:mx-0 sm:px-0">
        <ol className="flex gap-3.5">
          {trips.map((t) => {
            const { photos } = bits(t);
            const fee = tripFeeLine(t.fee);
            return (
              <li key={t.trip.slug} className="w-[260px] shrink-0 sm:w-[280px]">
                <Link
                  href={tripPath(t.trip.slug)}
                  className="group block overflow-hidden border bg-paper-1 transition-colors rule hover:border-ink-0"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--slab-bg)]">
                    {photos.hero ? (
                      <img
                        src={photoSrc(photos.hero)}
                        alt={photos.hero.caption}
                        width={photos.hero.width}
                        height={photos.hero.height}
                        loading="lazy"
                        className="block h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    ) : null}
                    <div
                      aria-hidden
                      className="absolute inset-0"
                      style={{
                        background:
                          "linear-gradient(to top, rgba(16,20,16,0.86) 0%, rgba(16,20,16,0.15) 60%, rgba(16,20,16,0) 100%)",
                      }}
                    />
                    <span className="stamp absolute left-2.5 top-2 bg-[rgba(16,20,16,0.72)] px-2 py-0.5 text-[#f6f2e8]">
                      {t.trip.nights}N · {t.trip.airport.code}
                    </span>
                    <span className="stamp absolute bottom-2 left-2.5 text-[#f6f2e8]">
                      {fee === "—" ? `${t.rows.length} rounds` : `${fee}/player`}
                    </span>
                  </div>
                  <div className="p-3.5">
                    <h3 className="font-serif text-[22px] leading-tight text-ink-0 group-hover:text-accent-ink">
                      {t.trip.title}
                    </h3>
                    <p className="mt-1 truncate font-mono text-[10px] text-ink-2">
                      {t.rows.map((r) => r.entry.name).join(" · ")}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

export function Trips({
  trips,
  note,
  geo,
  bits,
}: {
  trips: TripView[];
  note: string;
  geo: California100Geo | null;
  bits: (t: TripView) => TripBits;
}) {
  if (trips.length === 0) return null;
  const nights = trips.reduce((n, t) => n + t.trip.nights, 0);
  const rounds = trips.reduce((n, t) => n + t.rows.length, 0);
  const played = trips.reduce((n, t) => n + t.played, 0);
  void geo;
  void note;
  return (
    <section id="trips">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <div>
          <p className="kicker">03 / Group-Chat Ready</p>
          <h2 className="section-title mt-1">Weekend golf trips</h2>
        </div>
        <Link
          href="/california/trips"
          className="stamp border bg-paper-1 px-3 py-1.5 text-ink-0 rule hover:border-ink-0 hover:text-accent-ink"
        >
          Every trip on one shareable page →
        </Link>
      </div>
      <p className="mt-2 max-w-2xl text-[15px] leading-6 text-ink-1">
        Nine ready-to-book golf weekends across California — two or three public standouts
        anchored around one home base, complete with airports, lodging, and a day-by-day plan.
      </p>
      <p className="stamp mt-3 text-ink-3">
        {trips.length} weekends · {rounds} rounds · {nights} nights · {played} of {rounds} played
      </p>
      <ol className="mt-5 space-y-6">
        {trips.map((t) => (
          <TripCard key={t.trip.slug} t={t} {...bits(t)} />
        ))}
      </ol>
      <p className="mt-4 font-mono text-[10px] text-ink-3">
        Green-fee totals are estimated per golfer before carts and lodging.
      </p>
    </section>
  );
}

const STATE = (r: TripView["rows"][number]) =>
  r.state === "played"
    ? `Played${r.timesPlayed > 1 ? ` ${r.timesPlayed}×` : ""}`
    : r.state === "facility-played"
      ? "Sister course played"
      : "To play";

function stampLine(t: TripView): string {
  const { trip } = t;
  const fee = tripFeeLine(t.fee);
  return [
    `${trip.nights} night${trip.nights === 1 ? "" : "s"}`,
    `Fly ${trip.airport.code}`,
    `${trip.airport.drive} to first tee`,
    `${t.drive.label} from SF`,
    fee === "—" ? null : `Est. ${fee}/player`,
    t.played ? `${t.played}/${t.rows.length} played` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

function milesLine(stops: TripStop[], i: number): string {
  const stop = stops[i + 1];
  if (!stop || stop.milesFromPrev === null) return "";
  return ` · ${stop.milesFromPrev} mi from ${i === 0 ? stops[0].label : `#${stops[i].label}`}`;
}

function CourseRows({ t, stops }: { t: TripView; stops: TripStop[] }) {
  return (
    <ol className="mt-4 space-y-px" aria-label="The courses">
      {t.rows.map((r, i) => (
        <li
          key={r.entry.slug}
          className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-l-[3px] bg-paper-2 px-3 py-2 sm:px-4"
          style={{ borderColor: r.state === "played" ? "var(--accent)" : "var(--line)" }}
        >
          <span className="w-8 shrink-0 font-mono text-[11px] font-semibold tabular-nums text-ink-3">
            #{r.entry.rank}
          </span>
          <Link
            href={`/california#r-${r.entry.rank}`}
            className="text-[14px] font-medium leading-snug text-ink-0 hover:text-accent-ink"
          >
            {r.entry.name}
          </Link>
          <span className="font-mono text-[11px] tabular-nums text-ink-2">
            {r.entry.locality} · {feeLine(r.entry.fee)} · {r.entry.value ?? "—"} value ·{" "}
            {r.entry.drive.label} from SF
            {milesLine(stops, i)}
          </span>
          <span
            className={`ml-auto shrink-0 font-mono text-[10px] uppercase tracking-[0.08em] ${
              r.state === "played" ? "text-accent-ink" : "text-ink-3"
            }`}
          >
            {STATE(r)}
          </span>
        </li>
      ))}
    </ol>
  );
}

function CoursePictures({
  t,
  stops,
  photos,
}: {
  t: TripView;
  stops: TripStop[];
  photos: TripPhotos;
}) {
  const cells = t.rows.map((r, i) => {
    const ph = photos.byCourse[r.entry.slug]?.[0] ?? null;
    const stop = stops[i + 1] ?? null;
    return { r, ph, stop };
  });
  if (!cells.some((c) => c.ph || (c.stop && c.stop.precision === "course_feature"))) return null;
  return (
    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
      {cells.map(({ r, ph, stop }) => (
        <div key={r.entry.slug}>
          {ph ? (
            <Picture ph={ph} />
          ) : stop && stop.precision === "course_feature" ? (
            <FromAbove point={stop.point} name={r.entry.name} precision={stop.precision} />
          ) : (
            <div className="flex aspect-[4/3] items-end border bg-paper-2 p-3 font-mono text-[10px] leading-4 text-ink-3 rule">
              Course photo unavailable · {r.entry.locality}
            </div>
          )}
          <p className="mt-1.5 font-mono text-[11px] text-ink-1">
            <span className="text-ink-3">#{r.entry.rank}</span> {r.entry.name}
          </p>
        </div>
      ))}
    </div>
  );
}

function Gallery({ photos }: { photos: Photo[] }) {
  if (photos.length === 0) return null;
  return (
    <div className={`mt-4 grid grid-cols-1 gap-3 ${photos.length === 1 ? "" : "sm:grid-cols-2"}`}>
      {photos.map((ph) => (
        <Picture key={ph.file} ph={ph} aspect={photos.length === 1 ? "21 / 9" : "3 / 2"} />
      ))}
    </div>
  );
}

function Facts({ t }: { t: TripView }) {
  const { trip } = t;
  return (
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
  );
}

function Plan({ t }: { t: TripView }) {
  if (t.trip.days.length === 0) return null;
  return (
    <ol className="mt-4 space-y-2 border-t pt-4 rule" aria-label="Day-by-day itinerary">
      {t.trip.days.map((d, i) => (
        <li key={i} className="text-[14px] leading-6 text-ink-1">
          {d}
        </li>
      ))}
    </ol>
  );
}

export function TripCard({ t, stops, photos }: { t: TripView } & TripBits) {
  const { trip } = t;
  const dirs = directionsUrl(stops);
  const pitch = buildTripPitch(t, dirs);
  const share = (
    <ShareTrip
      path={tripPath(trip.slug)}
      title={`${trip.title} — California 100 Weekend Guide`}
      pitch={pitch}
      directions={dirs}
    />
  );
  return (
    <li id={`trip-${trip.slug}`} className="card">
      {photos.hero ? (
        <Link href={tripPath(trip.slug)} className="block">
          <Hero ph={photos.hero}>
            <p className="stamp text-[#e5dfd0]">{stampLine(t)}</p>
            <h3 className="mt-1.5 font-serif text-[34px] leading-[0.95] sm:text-[44px]">
              {trip.title}
            </h3>
            <p className="mt-1.5 font-mono text-[12px] text-[#e5dfd0]">{trip.tagline}</p>
          </Hero>
        </Link>
      ) : (
        <div className="px-4 pt-4 sm:px-5">
          <h3 className="font-serif text-[26px] leading-tight text-ink-0">
            <Link href={tripPath(trip.slug)}>{trip.title}</Link>
          </h3>
          <p className="stamp mt-2 text-ink-3">{stampLine(t)}</p>
        </div>
      )}
      <div className="px-4 pb-4 sm:px-5">
        <div className="mt-4 grid gap-4 md:grid-cols-[1fr_minmax(0,300px)] md:items-start">
          <p className="max-w-2xl text-[15px] leading-6 text-ink-1">{trip.story}</p>
          {stops.length > 0 && <TripMap stops={stops} width={600} height={420} caption={false} />}
        </div>
        <CourseRows t={t} stops={stops} />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3.5 rule">
          {share}
          <Link
            href={tripPath(trip.slug)}
            className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-0 hover:text-accent-ink"
          >
            Full itinerary, map &amp; photos →
          </Link>
        </div>
      </div>
    </li>
  );
}

export function TripFull({ t, stops, photos }: { t: TripView } & TripBits) {
  const { trip } = t;
  const dirs = directionsUrl(stops);
  const pitch = buildTripPitch(t, dirs);
  const title = (
    <>
      <p className="stamp">
        <Link href="/california/trips" className="hover:text-accent-ink">
          California 100
        </Link>{" "}
        · Weekend Guide
      </p>
      <h1 className="mt-2 font-serif text-[42px] leading-[0.92] tracking-[-0.01em] sm:text-[64px]">
        {trip.title}
      </h1>
      <p className="mt-2 font-mono text-[12px]">{trip.tagline}</p>
      <p className="stamp mt-2">{stampLine(t)}</p>
    </>
  );
  return (
    <article>
      {photos.hero ? (
        <Hero ph={photos.hero}>
          <div className="text-[#f7f4ec] [&_.stamp]:text-[#e5dfd0] [&_p.font-mono]:text-[#e5dfd0]">
            {title}
          </div>
        </Hero>
      ) : (
        <div className="text-ink-0 [&_.stamp]:text-ink-3 [&_p.font-mono]:text-ink-2">{title}</div>
      )}
      <div className="mt-4">
        <ShareTrip
          path={tripPath(trip.slug)}
          title={`${trip.title} — California 100 Weekend Guide`}
          pitch={pitch}
          directions={dirs}
        />
      </div>

      <div className="mt-6 grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-start">
        <p className="max-w-2xl text-[16px] leading-7 text-ink-1">{trip.story}</p>
        {stops.length > 0 && <TripMap stops={stops} width={640} height={560} />}
      </div>

      <h2 className="kicker mt-10">The Courses</h2>
      <CourseRows t={t} stops={stops} />
      <CoursePictures t={t} stops={stops} photos={photos} />

      {photos.gallery.length > 0 && (
        <>
          <h2 className="kicker mt-10">Off the Course</h2>
          <Gallery photos={photos.gallery} />
        </>
      )}

      <h2 className="kicker mt-10">Trip Logistics</h2>
      <Facts t={t} />
      <Plan t={t} />
    </article>
  );
}
