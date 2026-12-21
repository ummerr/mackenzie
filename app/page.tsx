import Link from "next/link";
import {
  feeLine,
  joinCalifornia100,
  tripFeeLine,
  tripPhotos,
  tripStops,
} from "@/lib/california100";
import { BAG_ORDER, short } from "@/lib/clubs";
import { courseClubSpreads, shotRounds } from "@/lib/garmin-shots";
import {
  loadCalifornia100,
  loadCalifornia100Geo,
  loadCalifornia100Photos,
  loadFacilityIndex,
  loadHistory,
} from "@/lib/load";
import { lastNDistinct } from "@/lib/round-history";
import { buildSiteData } from "@/lib/site-data";
import { photoSrc } from "./california/photo";
import { ShareTrip } from "./california/share";
import { buildTripPitch, directionsUrl, tripPath } from "./california/trips";
import {
  fmtVal,
  goalProgressLine,
  goalStatusBadge,
  goalTitle,
} from "./goal-row";
import { clubColor, VERDICT } from "./palette";
import { SectionBar } from "./section-bar";
import { ShareButton } from "./share-button";

export const metadata = {
  title: "MACKENZIE — Chasing 79 & 100 California Courses",
  description:
    "One golfer's living almanac: the Break-80 playbook, launch-monitor stock yardages, five seasons of rounds, and the California Public 100.",
};

export default function Home() {
  const d = buildSiteData();
  const history = loadHistory();
  const caFile = loadCalifornia100();
  const facIdx = loadFacilityIndex();
  const caGeo = loadCalifornia100Geo();
  const caPhotos = loadCalifornia100Photos();
  const ca = caFile && facIdx ? joinCalifornia100(caFile, facIdx.bySlug, facIdx.capturedAt) : null;

  const plan = d.plan;
  const topSaver =
    plan.ledger.find((o) => o.strokes !== null && o.strokes > 0) ?? plan.ledger[0] ?? null;
  const week = d.goals.latest;

  const drawn = d.profiles.filter((p) => !p.suppressed && p.medianDistanceYd !== null);
  /* The ladder: where each club's full swings stopped on the course, by the
   * watch — it refreshes with every captured round, and it knows the clubs
   * the monitor never measured (driver, hybrid, long irons). The range carry
   * rides beneath as the second number. A club the watch has under ten
   * swings for falls back to its range number, labelled. */
  const watchRounds = d.garminShots ? shotRounds(d.garminShots) : [];
  const onCourse = new Map(courseClubSpreads(watchRounds).map((c) => [c.club, c]));
  const rangeBy = new Map(drawn.map((p) => [p.club, p]));
  const ladder = BAG_ORDER.filter((c) => onCourse.has(c) || rangeBy.has(c)).map((club) => ({
    club,
    course: onCourse.get(club) ?? null,
    range: rangeBy.get(club) ?? null,
  }));
  const ladderColors = new Map(
    [...ladder].reverse().map((l, i) => [l.club, clubColor(i, ladder.length)]),
  );
  const watchThrough = watchRounds.map((r) => r.date).sort().pop() ?? null;
  const carrySpan =
    drawn.length >= 2
      ? `${Math.round(drawn[drawn.length - 1].medianDistanceYd!)}–${Math.round(drawn[0].medianDistanceYd!)}`
      : drawn.length === 1
        ? `${Math.round(drawn[0].medianDistanceYd!)}`
        : "—";
  const worstGap =
    d.gaps
      .filter((g) => !g.suppressed && (g.verdict === "hole" || g.verdict === "inverted"))
      .sort((a, b) => Math.abs(b.gapYd ?? 0) - Math.abs(a.gapYd ?? 0))[0] ?? null;

  const latestRound = d.roundHistory ? (lastNDistinct(d.roundHistory.rounds, 1)[0] ?? null) : null;
  const scorecardByRound = new Map<string, string>();
  for (const [scorecardId, r] of d.linked) scorecardByRound.set(r.roundId, scorecardId);
  const shotCountByCard = new Map(
    (d.garminShots?.rounds ?? []).map((r) => [r.scorecardId, r.shotCount]),
  );
  const latestCardId = latestRound ? (scorecardByRound.get(latestRound.roundId) ?? null) : null;
  const latestHeard = latestCardId ? (shotCountByCard.get(latestCardId) ?? null) : null;

  const featuredTrip =
    ca?.trips.find((t) => t.played < t.rows.length && tripPhotos(t, caPhotos).hero !== null) ??
    ca?.trips[0] ??
    null;
  const featuredHero = featuredTrip ? tripPhotos(featuredTrip, caPhotos).hero : null;
  const featuredStops = featuredTrip ? tripStops(featuredTrip, caGeo) : [];
  const featuredDirs = featuredTrip ? directionsUrl(featuredStops) : null;
  const featuredPitch = featuredTrip ? buildTripPitch(featuredTrip, featuredDirs) : undefined;

  const totalRounds = d.roundHistory?.rounds.length ?? 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <SectionBar
        dateline={`Golfer Almanac · Updated ${d.goals.asOf ?? "—"}`}
        right={
          <ShareButton
            path="/"
            title="MACKENZIE — Chasing 79 & 100 California Courses"
            text={`Index ${plan.yours.index ?? "—"} · ${history?.facilities ?? "—"} courses played · Chasing 79.`}
            label="Share Profile"
          />
        }
      />

      {/* ── HERO SPREAD ──────────────────────────────────────────────────── */}
      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-stretch lg:gap-8">
        <div className="flex flex-col justify-between py-1">
          <div>
            <p className="kicker">The Season Mission</p>
            <h1 className="display-poster mt-3 text-ink-0">
              Chasing <span className="italic text-accent-ink">79.</span>
            </h1>
            <p className="deck mt-5 max-w-xl">
              {plan.yours.index !== null && plan.indexGap !== null ? (
                <>
                  Down from <strong className="font-semibold text-ink-0">23.9</strong> to{" "}
                  <strong className="font-semibold text-ink-0">{plan.yours.index.toFixed(1)}</strong>{" "}
                  across {totalRounds} posted rounds —{" "}
                  <strong className="font-semibold text-ink-0">
                    {plan.indexGap.toFixed(1)} strokes
                  </strong>{" "}
                  from breaking 80 regularly. Every lever, yardage, and tee time on the road to 79.
                </>
              ) : (
                <>
                  Every swing on the launch monitor, every round on the scorecard, and every
                  public course worth driving to in California.
                </>
              )}
            </p>
          </div>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/plan"
              className="inline-flex items-center gap-2 border-2 border-ink-0 bg-ink-0 px-5 py-3 font-mono text-[11px] uppercase tracking-[0.16em] text-paper-0 transition-colors hover:border-accent hover:bg-accent hover:text-white"
            >
              <span>Break-80 Playbook</span>
              <span aria-hidden>→</span>
            </Link>
            <Link
              href="/bag"
              className="inline-flex items-center gap-2 border-2 border-ink-0 bg-paper-1 px-5 py-3 font-mono text-[11px] uppercase tracking-[0.16em] text-ink-0 transition-colors hover:bg-paper-2"
            >
              <span>Stock Yardage Card</span>
              <span aria-hidden>→</span>
            </Link>
          </div>
        </div>

        {/* Seamless Saul Bass dark ink scorecard slab */}
        <aside className="slab-ink flex flex-col justify-between p-1">
          <div className="flex items-center justify-between bg-[var(--slab-bg)] px-5 py-3.5">
            <span className="stamp slab-ink-muted">Season Ledger</span>
            <span className="stamp slab-ink-accent">
              {plan.yours.index !== null ? `Target ~${plan.target.indexApprox}` : "Active"}
            </span>
          </div>
          <dl className="grid flex-1 grid-cols-2 gap-px bg-[var(--slab-rule)]">
            <div className="bg-[var(--slab-bg)] p-4 sm:p-5">
              <dt className="stamp slab-ink-muted">Handicap Index</dt>
              <dd className="display-num mt-1.5 slab-ink-accent">
                {plan.yours.index !== null ? plan.yours.index.toFixed(1) : "—"}
              </dd>
              <p className="mt-1 font-mono text-[11px] slab-ink-muted">from 23.9 · WHS</p>
            </div>
            <div className="bg-[var(--slab-bg)] p-4 sm:p-5">
              <dt className="stamp slab-ink-muted">Courses Played</dt>
              <dd className="display-num mt-1.5 text-[var(--slab-fg)]">
                {history ? history.facilities : "—"}
              </dd>
              <p className="mt-1 font-mono text-[11px] slab-ink-muted">
                {history
                  ? `${history.usStates.length} states · ${history.countries.length} countries`
                  : "mapped"}
              </p>
            </div>
            <div className="bg-[var(--slab-bg)] p-4 sm:p-5">
              <dt className="stamp slab-ink-muted">CA Public 100</dt>
              <dd className="display-num mt-1.5 text-[var(--slab-fg)]">
                {ca ? (
                  <>
                    {ca.played}
                    <span className="text-[22px] slab-ink-muted">/100</span>
                  </>
                ) : (
                  "—"
                )}
              </dd>
              <p className="mt-1 font-mono text-[11px] slab-ink-muted">
                {ca ? `${ca.top25Played}/25 of the top 25` : "to-play list"}
              </p>
            </div>
            <div className="bg-[var(--slab-bg)] p-4 sm:p-5">
              <dt className="stamp slab-ink-muted">Stock Carry</dt>
              <dd className="mt-2 whitespace-nowrap font-serif text-[clamp(2rem,3.6vw,3.15rem)] leading-[0.95] tabular-nums text-[var(--slab-fg)]">
                {carrySpan}
              </dd>
              <p className="mt-1 font-mono text-[11px] slab-ink-muted">
                yd · {drawn.length} clubs measured
              </p>
            </div>
          </dl>
        </aside>
      </section>

      {/* ── BAND 1: BEFORE YOUR NEXT ROUND (3-Column Broadsheet Action Deck) ─ */}
      <section className="rule-broadsheet mt-12">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="kicker">01 / Action Deck</p>
            <h2 className="section-title mt-1">Before your next round</h2>
          </div>
          <span className="stamp text-ink-3">
            Top stroke saver, scorecard targets, and your next tee time
          </span>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {/* Card 1: #1 Stroke Saver */}
          <article
            className="card flex flex-col justify-between p-5"
            style={{ borderTopColor: "var(--accent)", borderTopWidth: 3 }}
          >
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="kicker">01 · #1 Lever</span>
                {topSaver?.strokes !== null && topSaver && (
                  <span className="font-mono text-[13px] font-semibold tabular-nums text-accent-ink">
                    −{topSaver.strokes} strokes/rd
                  </span>
                )}
              </div>
              <h3 className="mt-2 font-serif text-[30px] leading-[0.98] text-ink-0">
                {topSaver ? topSaver.label : "Break 80"}
              </h3>
              {topSaver && (
                <>
                  <p className="mt-2 font-mono text-[11px] tabular-nums text-ink-2">
                    You {fmtVal(topSaver.yours.value, topSaver.yours.unit)}
                    {topSaver.bench5
                      ? ` → 5-index ${fmtVal(topSaver.bench5.value, topSaver.bench5.unit)}`
                      : ""}
                  </p>
                  <p className="mt-3 text-[14px] leading-6 text-ink-1">{topSaver.move.course}</p>
                </>
              )}
            </div>
            <Link
              href={topSaver ? `/plan#${topSaver.id}` : "/plan"}
              className="mt-5 inline-flex items-center gap-1.5 border-t pt-3 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-0 rule hover:text-accent-ink"
            >
              <span>All {plan.rules.length} course rules &amp; 60-ball range card</span>
              <span aria-hidden>→</span>
            </Link>
          </article>

          {/* Card 2: Next-Round Targets */}
          <article className="card flex flex-col justify-between p-5">
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="stamp text-ink-3">02 · Scorecard Targets</span>
                {week && <span className="stamp text-ink-3">Set {week.weekOf}</span>}
              </div>
              <h3 className="mt-2 font-serif text-[30px] leading-[0.98] text-ink-0">
                Next-round targets
              </h3>
              {week ? (
                <ul className="mt-4 space-y-3">
                  {week.goals.map((g) => {
                    const hit = g.status === "achieved";
                    return (
                      <li key={g.goal.id} className="flex items-start gap-2.5 text-[14px] leading-5">
                        <span
                          aria-hidden
                          className="mt-1.5 inline-block h-2.5 w-2.5 shrink-0"
                          style={{
                            background: hit ? "var(--verdict-ok)" : "transparent",
                            border: hit ? "none" : "1.5px solid var(--accent-ink)",
                          }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-semibold text-ink-0">{goalTitle(g)}</span>
                            <span
                              className={`stamp ${
                                hit ? "text-[var(--verdict-ok)]" : "text-ink-3"
                              }`}
                            >
                              {goalStatusBadge(g.status)}
                            </span>
                          </div>
                          {g.status !== "invalid" && (
                            <div className="mt-0.5 font-mono text-[11px] tabular-nums text-ink-2">
                              {goalProgressLine(g)}
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-3 text-[14px] leading-6 text-ink-2">
                  No targets set yet. Open the playbook to set your next-round focus.
                </p>
              )}
            </div>
            <Link
              href="/plan#week"
              className="mt-5 inline-flex items-center gap-1.5 border-t pt-3 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-0 rule hover:text-accent-ink"
            >
              <span>Every round scored &amp; trends</span>
              <span aria-hidden>→</span>
            </Link>
          </article>

          {/* Card 3: Book Next in California */}
          <article className="card flex flex-col justify-between p-5">
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="stamp text-ink-3">03 · Book Next</span>
                {ca?.nextUp && (
                  <span className="stamp text-accent-ink">CA #{ca.nextUp.entry.rank}</span>
                )}
              </div>
              <h3 className="mt-2 font-serif text-[30px] leading-[0.98] text-ink-0">
                {ca?.nextUp ? ca.nextUp.entry.name : "California Public 100"}
              </h3>
              {ca?.nextUp ? (
                <>
                  <p className="mt-2 font-mono text-[11px] tabular-nums text-ink-2">
                    {feeLine(ca.nextUp.entry.fee)} · {ca.nextUp.entry.value ?? "—"} ·{" "}
                    {ca.nextUp.entry.drive.label} from SF
                  </p>
                  <p className="mt-3 text-[14px] leading-6 text-ink-1">
                    Highest-value unplayed course within driving range of San Francisco.{" "}
                    {ca.cheapestUnplayed &&
                    ca.cheapestUnplayed.entry.slug !== ca.nextUp.entry.slug ? (
                      <>
                        Best under-the-radar value:{" "}
                        <strong className="font-medium text-ink-0">
                          {ca.cheapestUnplayed.entry.name}
                        </strong>{" "}
                        ({feeLine(ca.cheapestUnplayed.entry.fee)}).
                      </>
                    ) : null}
                  </p>
                </>
              ) : (
                <p className="mt-3 text-[14px] leading-6 text-ink-1">
                  Browse all 100 public-access courses in California ranked by architecture, value,
                  and drive time.
                </p>
              )}
            </div>
            <div className="mt-5 flex items-center justify-between gap-2 border-t pt-3 rule">
              <Link
                href={ca?.nextUp ? `/california#r-${ca.nextUp.entry.rank}` : "/california"}
                className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-0 hover:text-accent-ink"
              >
                <span>Inspect pick</span>
                <span aria-hidden>→</span>
              </Link>
              <Link
                href="/california"
                className="stamp text-ink-3 hover:text-accent-ink"
              >
                All 100 →
              </Link>
            </div>
          </article>
        </div>
      </section>

      {/* ── BAND 2: IN THE BAG & ON THE ROAD ─────────────────────────────── */}
      <section className="rule-broadsheet mt-12 grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        {/* Left: Quick Stock Yardage Ladder (each tile deep-links into Bag Club Finder) */}
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="kicker">02 / Stock Yardages</p>
              <h2 className="section-title mt-1">Know your numbers</h2>
            </div>
            <Link href="/bag" className="stamp text-ink-2 hover:text-accent-ink">
              Full dispersion chart &amp; gaps →
            </Link>
          </div>

          <p className="mt-2 max-w-2xl font-mono text-[11px] leading-5 text-ink-3">
            {onCourse.size > 0
              ? `On the course, by the watch: where full swings stopped · ${watchRounds.length} rounds through ${watchThrough} · range carry beneath`
              : "Range carry, at the monitor"}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-px border bg-paper-2 rule sm:grid-cols-4">
            {ladder.map(({ club, course, range }) => {
              const rangeMed = range ? Math.round(range.medianDistanceYd!) : null;
              const big = course ? Math.round(course.medianYd) : rangeMed!;
              return (
                <Link
                  key={club}
                  href={`/bag?yd=${big}`}
                  className="group bg-paper-1 p-3.5 transition-colors hover:bg-paper-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[12px] font-semibold text-ink-0">
                      {short(club)}
                    </span>
                    <span
                      aria-hidden
                      className="inline-block h-2.5 w-2.5"
                      style={{ background: ladderColors.get(club) ?? "var(--ink-3)" }}
                    />
                  </div>
                  <div className="mt-2 font-serif text-[34px] leading-none tabular-nums text-ink-0 group-hover:text-accent-ink">
                    {big}
                    <span className="ml-0.5 font-mono text-[11px] text-ink-3">yd</span>
                  </div>
                  <div className="mt-1.5 font-mono text-[10px] tabular-nums text-ink-2">
                    {course
                      ? `${Math.round(course.p25Yd)}–${Math.round(course.p75Yd)} · ${course.shots} swings`
                      : "range carry · under 10 on course"}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] tabular-nums text-ink-3">
                    {course ? (rangeMed !== null ? `range ${rangeMed} carry` : "no range number") : " "}
                  </div>
                </Link>
              );
            })}
          </div>

          {worstGap && (
            <div
              className="mt-4 flex flex-wrap items-center justify-between gap-3 border-l-[3px] bg-paper-1 px-4 py-3"
              style={{ borderColor: VERDICT[worstGap.verdict].color }}
            >
              <div className="text-[14px] text-ink-1">
                <strong className="font-semibold text-ink-0">
                  {worstGap.verdict === "inverted"
                    ? `Inverted gapping (${Math.abs(worstGap.gapYd ?? 0).toFixed(1)} yd shorter)`
                    : `${Math.abs(worstGap.gapYd ?? 0).toFixed(1)} yd carry gap`}
                </strong>{" "}
                between {worstGap.longer} and {worstGap.shorter}, at the monitor.
              </div>
              <Link href="/bag" className="stamp text-accent-ink hover:underline">
                Inspect gaps →
              </Link>
            </div>
          )}
        </div>

        {/* Right: Featured Weekend Trip with 1-tap Group-Chat Pitch + 90-Course Map */}
        <div className="flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="kicker">03 / Golf Trips &amp; Map</p>
                <h2 className="section-title mt-1">Pack the travel bag</h2>
              </div>
              <Link href="/california/trips" className="stamp text-ink-2 hover:text-accent-ink">
                All {ca?.trips.length ?? 9} trips →
              </Link>
            </div>

            {featuredTrip && (
              <div className="mt-5 overflow-hidden border bg-paper-1 rule">
                <Link
                  href={tripPath(featuredTrip.trip.slug)}
                  className="group relative block overflow-hidden bg-[var(--slab-bg)]"
                >
                  {featuredHero ? (
                    <img
                      src={photoSrc(featuredHero)}
                      alt={featuredHero.caption}
                      width={featuredHero.width}
                      height={featuredHero.height}
                      className="block aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="aspect-[16/10] w-full bg-[var(--slab-bg-2)]" />
                  )}
                  <div
                    aria-hidden
                    className="absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(to top, rgba(16,20,16,0.92) 0%, rgba(16,20,16,0.45) 50%, rgba(16,20,16,0.12) 100%)",
                    }}
                  />
                  <div className="absolute inset-x-0 bottom-0 p-5 text-[#f6f2e8]">
                    <p className="stamp text-[#d6d0c4]">
                      {featuredTrip.trip.nights} nights · Fly {featuredTrip.trip.airport.code} ·{" "}
                      {tripFeeLine(featuredTrip.fee)}
                    </p>
                    <h3 className="mt-1.5 font-serif text-[34px] leading-[0.95]">
                      {featuredTrip.trip.title}
                    </h3>
                    <p className="mt-1.5 text-[13px] text-[#e5dfd0]">
                      {featuredTrip.rows.map((r) => r.entry.name).join(" · ")}
                    </p>
                  </div>
                </Link>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-paper-1 px-4 py-3 rule">
                  <ShareTrip
                    path={tripPath(featuredTrip.trip.slug)}
                    title={`${featuredTrip.trip.title} — California 100 Weekend Guide`}
                    pitch={featuredPitch}
                    directions={featuredDirs}
                    compact
                  />
                  <Link
                    href={tripPath(featuredTrip.trip.slug)}
                    className="stamp text-ink-2 hover:text-accent-ink"
                  >
                    Itinerary →
                  </Link>
                </div>
              </div>
            )}
          </div>

          <a
            href="/courses"
            className="mt-4 flex items-center justify-between gap-4 border bg-paper-1 px-4 py-3.5 transition-colors rule hover:border-ink-0 hover:bg-paper-2"
          >
            <div>
              <p className="stamp text-ink-3">Interactive Satellite Atlas</p>
              <p className="mt-0.5 text-[14px] font-medium text-ink-0">
                Every course played — {history?.facilities ?? 90} pins across{" "}
                {history?.usStates.length ?? 11} states &amp; {history?.countries.length ?? 3}{" "}
                countries
              </p>
            </div>
            <span className="font-mono text-[14px] text-accent-ink" aria-hidden>
              ↗
            </span>
          </a>
        </div>
      </section>

      {/* ── BAND 3: LATEST ROUND DISPATCH ────────────────────────────────── */}
      {latestRound && (
        <section className="rule-broadsheet mt-12">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="kicker">04 / Latest Round</span>
              <span className="font-mono text-[12px] tabular-nums text-ink-3">
                {latestRound.date}
              </span>
              <span className="font-serif text-[28px] leading-none text-ink-0">
                {latestRound.courseName ?? "—"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <div className="font-mono text-[13px] tabular-nums text-ink-1">
                <strong className="text-[18px] text-ink-0">{latestRound.strokes ?? "—"}</strong>{" "}
                strokes
                {latestRound.putts !== null ? ` · ${latestRound.putts} putts` : ""}
                {latestCardId && latestHeard !== null && (
                  <>
                    {" · "}
                    <Link
                      href={`/rounds#${latestCardId}`}
                      className="text-accent-ink underline underline-offset-2"
                    >
                      {latestHeard} GPS shots →
                    </Link>
                  </>
                )}
              </div>
              <Link
                href="/rounds"
                className="stamp border bg-paper-1 px-3 py-2 text-ink-0 rule hover:border-ink-0 hover:text-accent-ink"
              >
                Career Arc ({totalRounds} rounds) →
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
