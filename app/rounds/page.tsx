import Link from "next/link";
import { shotRounds } from "@/lib/garmin-shots";
import { loadLinkedGrint } from "@/lib/load";
import { buildRecentRounds, STAT_GROUPS, type RecentRounds } from "@/lib/recent-rounds";
import type { PlayedRound } from "@/lib/round-history";
import { buildSiteData } from "@/lib/site-data";
import { buildSources } from "@/lib/sources";
import { ArcChart, Mini } from "../charts";
import { Colophon } from "../colophon";
import { SectionBar } from "../section-bar";
import { ShareButton } from "../share-button";
import { StatTiles, type StatTile } from "../stat-tiles";
import { WatchSection } from "./watch";
import {
  asOf,
  decodePenaltyCode,
  describePenalties,
  eighteenHole,
  fairwaySplit,
  PENALTY_CODE,
  PENALTY_LETTERS,
  penaltyTally,
  puttsPerRound,
  roundPenalties,
  since,
  threePuttShare,
  yearlyMeans,
} from "@/lib/round-history";
import { PROFILE_THRESHOLDS } from "@/lib/profile";

export const metadata = {
  title: "Career Arc & Rounds",
  description:
    "Five seasons of scorecards: handicap progression from 23.9, scoring breakdown, last 10 rounds, and Garmin S70 GPS shot traces.",
  openGraph: {
    title: "Career Arc & Rounds — Mackenzie",
    description:
      "Five seasons of scorecards, recent form, and hole-by-hole watch traces over satellite imagery.",
  },
};

const f1 = (n: number) => n.toFixed(1);
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export default function Rounds() {
  const data = buildSiteData();
  const h = data.roundHistory;
  if (!h) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <p className="kicker">Career Record</p>
        <h1 className="display-poster mt-2">The Rounds.</h1>
        <p className="deck mt-4 max-w-2xl">
          No scorecard archive on this checkout yet. Check the{" "}
          <Link href="/status" className="underline underline-offset-2">
            Data Desk
          </Link>{" "}
          for capture commands.
        </p>
        <WatchSection garmin={data.garminShots} linked={loadLinkedGrint()} />
      </div>
    );
  }

  const scored = eighteenHole(h);
  const years = yearlyMeans(scored);
  const withPutts = scored.filter((r) => r.putts !== null);
  const pp = puttsPerRound(withPutts);
  const meanStrokes = mean(withPutts.map((r) => r.strokes as number));
  const tp = threePuttShare(h.rounds);
  const threePuttsPerRound = withPutts.length ? tp.threePutts / withPutts.length : null;
  const fw = fairwaySplit(h.rounds);
  const fwTotal = fw.classified;
  const best = h.differentials.reduce((a, b) => (b.differential < a.differential ? b : a));
  const last20 = [...h.differentials.slice(-20)].sort((a, b) => a.differential - b.differential);
  const best8 = mean(last20.slice(0, 8).map((p) => p.differential));
  const gir = h.series?.girPerRound.map((p) => p.value) ?? [];
  const girMean = mean(gir);
  const girLast20 = gir.length >= 20 ? mean(gir.slice(-20)) : null;
  const saves = h.series?.parSavesPct.map((p) => p.value) ?? [];
  const savesMean = mean(saves);
  const bestPutts = withPutts.length ? Math.min(...withPutts.map((r) => r.putts as number)) : null;

  const newest = asOf(h.rounds);
  const recentRounds = newest
    ? since(h.rounds, PROFILE_THRESHOLDS.recentMonths, newest).length
    : 0;
  const recentLabel = `the last ${PROFILE_THRESHOLDS.recentMonths} months`;
  const rounds2022 = h.rounds.filter((r) => r.date.startsWith("2022")).length;

  const penCareer = penaltyTally(scored);
  const penRecent = newest
    ? penaltyTally(
        since(h.rounds, PROFILE_THRESHOLDS.recentMonths, newest).filter(
          (r) => r.holes === 18 && r.strokes !== null,
        ),
      )
    : null;
  const penEvents = PENALTY_LETTERS.reduce((n, l) => n + penCareer.byCode[l], 0);
  const perCard = (n: number, cards: number) => (cards > 0 ? f1(n / cards) : "—");

  const puttYears = years.filter((y) => y.rounds > 0);
  const puttSeries = puttYears
    .map((y) => {
      const rs = scored.filter((r) => r.date.startsWith(y.year) && r.putts !== null);
      const m = mean(rs.map((r) => r.putts as number));
      return m === null ? null : { y: y.year, v: +m.toFixed(1), n: rs.length };
    })
    .filter((p): p is { y: string; v: number; n: number } => p !== null);
  const tpSeries = puttYears
    .map((y) => {
      const rs = h.rounds.filter((r) => r.date.startsWith(y.year));
      const t = threePuttShare(rs);
      return t.holes === 0
        ? null
        : { y: y.year, v: +((t.threePutts / t.holes) * 100).toFixed(1), n: rs.length };
    })
    .filter((p): p is { y: string; v: number; n: number } => p !== null);

  const { garminShots } = data;
  const recent = buildRecentRounds({ roundHistory: h, garminShots, linked: data.linked });
  const watchShots = garminShots
    ? shotRounds(garminShots).reduce((a, r) => a + r.shotCount, 0)
    : 0;
  const watchRounds = garminShots ? shotRounds(garminShots).length : 0;

  const spec: StatTile[] = [
    {
      value: h.handicapIndex === null ? "—" : f1(h.handicapIndex),
      label: "Handicap Index",
      note: "down from 23.9",
      accent: true,
    },
    {
      value: String(best.differential),
      label: "Best Differential",
      note: `across ${h.rounds.length} rounds`,
    },
    {
      value: pp === null ? "—" : f1(pp),
      label: "Putts / Round",
      note: bestPutts !== null ? `career best ${bestPutts}` : undefined,
    },
    {
      value: girMean === null ? "—" : `${f1(girMean)}/18`,
      label: "Greens In Reg",
      note: girLast20 !== null ? `last 20: ${f1(girLast20)}/18` : undefined,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <SectionBar
        tabs={[
          { href: "#arc", label: "Career Arc", native: true },
          { href: "#scoring", label: "Scoring", native: true },
          { href: "#recent", label: `Last ${recent?.count ?? 10}`, native: true },
          { href: "#watch", label: `Watch Diary (${watchRounds})`, native: true },
        ]}
        dateline={`${h.rounds.length} rounds · ${h.rounds[0]?.date.slice(0, 4)}–${h.rounds[h.rounds.length - 1]?.date.slice(0, 4)}`}
        right={
          <ShareButton
            path="/rounds"
            title="Career Arc & Rounds — Mackenzie"
            text={`Index down from 23.9 to ${h.handicapIndex !== null ? f1(h.handicapIndex) : "—"} across ${h.rounds.length} posted rounds.`}
            label="Share Career Arc"
          />
        }
      />

      {/* ── HERO ──────────────────────────────────────────────────────────── */}
      <section>
        <p className="kicker">Five Seasons On File</p>
        <h1 className="display-poster mt-2 text-ink-0">The Rounds.</h1>
        <p className="deck mt-4 max-w-2xl">
          Handicap halved from <strong className="font-semibold text-ink-0">23.9</strong> to{" "}
          <strong className="font-semibold text-ink-0">
            {h.handicapIndex !== null ? f1(h.handicapIndex) : "—"}
          </strong>{" "}
          while raw scores stayed steady — the same numbers posted on progressively harder courses.
        </p>

        <div className="slab-ink mt-6 p-1">
          <StatTiles
            variant="slab"
            tiles={spec}
            className="grid grid-cols-2 gap-px bg-[var(--slab-rule)] lg:grid-cols-4"
          />
        </div>
      </section>

      {/* ── 01: CAREER ARC ───────────────────────────────────────────────── */}
      <section className="rule-broadsheet mt-12" id="arc">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="kicker">01 / Handicap Progression</p>
            <h2 className="section-title mt-1">The career arc</h2>
          </div>
          <span className="stamp text-ink-3">
            {h.differentials.length} differentials · best 8 avg {best8 === null ? "—" : best8.toFixed(2)}
          </span>
        </div>

        <figure className="card m-0 mt-5 p-4 sm:p-5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
            <figcaption className="stamp text-ink-3">
              Differentials &amp; trending index · scratch at zero
            </figcaption>
            <div className="flex flex-wrap gap-4 font-mono text-[11px] text-ink-2">
              <span className="inline-flex items-center gap-1.5">
                <i className="inline-block h-[3px] w-3.5" style={{ background: "var(--accent-ink)" }} />
                trending handicap
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="inline-block h-2 w-2 rounded-full opacity-70" style={{ background: "var(--chart-2)" }} />
                round differential
              </span>
            </div>
          </div>
          <ArcChart pts={h.differentials} handicapIndex={h.handicapIndex} />
        </figure>

        <p className="mt-4 max-w-3xl text-[15px] leading-6 text-ink-1">
          Career-low differential:{" "}
          <strong className="font-semibold text-ink-0">{f1(best.differential)}</strong>. Annual
          scoring average shifted from {years[0] ? f1(years[0].meanStrokes) : "—"} to{" "}
          {years.length ? f1(years[years.length - 1].meanStrokes) : "—"} while the index fell{" "}
          {h.handicapIndex !== null ? f1(23.9 - h.handicapIndex) : "—"} strokes.
        </p>
      </section>

      {/* ── 02: SCORING BREAKDOWN ────────────────────────────────────────── */}
      <section className="rule-broadsheet mt-12" id="scoring">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="kicker">02 / Anatomy Of A Round</p>
            <h2 className="section-title mt-1">Where the strokes live</h2>
          </div>
          {pp !== null && meanStrokes !== null && (
            <span className="stamp text-ink-3">
              Putting = {Math.round((pp / meanStrokes) * 100)}% of all strokes ·{" "}
              {threePuttsPerRound !== null ? `${f1(threePuttsPerRound)} 3-putts/rd` : ""}
            </span>
          )}
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <Mini
            title="mean 18-hole score"
            min={84}
            max={94}
            pts={years.map((y) => ({ y: y.year, v: +y.meanStrokes.toFixed(1), n: y.rounds }))}
          />
          <Mini title="putts per round" min={32} max={38} pts={puttSeries} />
          <Mini title="three-putt rate" min={0} max={18} unit="%" pts={tpSeries} />
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          {fwTotal > 0 && (
            <div className="card p-4 sm:p-5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="stamp font-semibold text-ink-0">Fairway results</h3>
                <span className="stamp text-ink-3">{fwTotal} driven holes</span>
              </div>
              <div className="mt-3 space-y-1.5">
                {([
                  ["Hit", fw.hit],
                  ["Missed left", fw.left],
                  ["Missed right", fw.right],
                  ["Missed, no side", fw.missed],
                ] as const).map(([label, count]) => (
                  <div key={label} className="grid grid-cols-[110px_1fr_44px] items-center gap-3">
                    <span className="font-mono text-[11px] text-ink-2">{label}</span>
                    <span className="relative block h-3.5 bg-paper-2">
                      <span
                        className="block h-full min-w-0.5"
                        style={{
                          width: `${((count / fwTotal) * 100).toFixed(1)}%`,
                          background: label === "Hit" ? "var(--chart-2)" : "var(--ink-2)",
                        }}
                      />
                    </span>
                    <span className="text-right font-mono text-[12px] font-medium tabular-nums text-ink-0">
                      {Math.round((count / fwTotal) * 100)}%
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-3.5 text-[13px] leading-5 text-ink-2">
                Two-way miss is dead even ({Math.round((fw.left / fwTotal) * 100)}% left,{" "}
                {Math.round((fw.right / fwTotal) * 100)}% right).
                {girMean !== null && savesMean !== null && (
                  <> Approach hits {f1(girMean)} GIR; par saved {f1(savesMean)}% when missed.</>
                )}
              </p>
            </div>
          )}

          {penCareer.cards > 0 && penEvents > 0 && (
            <div className="card p-4 sm:p-5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="stamp font-semibold text-ink-0">Penalties &amp; bunkers</h3>
                <span className="stamp text-ink-3">{penCareer.cards} cards</span>
              </div>
              <div className="mt-3 space-y-1.5">
                {PENALTY_LETTERS.map((l) => {
                  const count = penCareer.byCode[l];
                  return (
                    <div key={l} className="grid grid-cols-[136px_1fr_44px] items-center gap-3">
                      <span className="font-mono text-[11px] text-ink-2">
                        <b className="text-ink-0">{l}</b> {PENALTY_CODE[l].label}
                      </span>
                      <span className="relative block h-3.5 bg-paper-2">
                        <span
                          className="block h-full min-w-0.5"
                          style={{
                            width: `${((count / penEvents) * 100).toFixed(1)}%`,
                            background: PENALTY_CODE[l].stroke ? "var(--accent-ink)" : "var(--chart-2)",
                          }}
                        />
                      </span>
                      <span className="text-right font-mono text-[12px] font-medium tabular-nums text-ink-0">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="mt-3.5 text-[13px] leading-5 text-ink-2">
                At least{" "}
                <strong className="text-ink-0">
                  {perCard(penCareer.penaltyStrokes, penCareer.cards)} penalty strokes
                </strong>{" "}
                and {perCard(penCareer.bunkerShots, penCareer.cards)} bunker shots per round
                {penRecent && penRecent.cards > 0
                  ? ` (${perCard(penRecent.penaltyStrokes, penRecent.cards)} / ${perCard(penRecent.bunkerShots, penRecent.cards)} over ${recentLabel}; older blank rows aren't counted).`
                  : " (older blank rows aren't counted)."}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* ── 03: LAST 10 ROUNDS ───────────────────────────────────────────── */}
      {recent && <RecentRoundsSection recent={recent} />}

      {/* ── 04: WATCH GPS DIARY ──────────────────────────────────────────── */}
      <div className="rule-broadsheet mt-12">
        <WatchSection garmin={garminShots} linked={loadLinkedGrint()} />
      </div>

      {/* ── EDITORIAL HANDOFF TO BREAK-80 PLAYBOOK (REPLACES DUPLICATE #LEAKS) */}
      <section className="slab-ink mt-12 flex flex-wrap items-center justify-between gap-6 p-6 sm:p-8">
        <div className="max-w-xl">
          <p className="stamp slab-ink-accent">Next Step</p>
          <h2 className="mt-2 font-serif text-[34px] leading-[0.98] text-[var(--slab-fg)] sm:text-[42px]">
            Where do the next {data.plan.indexGap !== null ? data.plan.indexGap.toFixed(1) : "7"} strokes come from?
          </h2>
          <p className="mt-2.5 text-[15px] leading-6 slab-ink-muted">
            Every area of this record is priced against 5-index benchmarks — with six zero-practice
            course rules and a 60-ball range card — in one place on the Break-80 Playbook.
          </p>
        </div>
        <Link
          href="/plan"
          className="inline-flex items-center gap-2 bg-accent px-5 py-3 font-mono text-[11px] uppercase tracking-[0.16em] text-white transition-opacity hover:opacity-90"
        >
          <span>Open Break-80 Playbook</span>
          <span aria-hidden>→</span>
        </Link>
      </section>

      {/* ── COLLAPSIBLE CRITIQUE & COLOPHON ──────────────────────────────── */}
      <Colophon
        summary="Sample caveats, methodology & data sources"
        sources={buildSources({ roundHistory: h, garminShots }).filter(
          (s) => s.id === "scorecards" || s.id === "watch",
        )}
        note={
          <>
            GIR and scramble rates read from TheGrint&apos;s per-round charts · fairway codes
            decoded from Grint&apos;s legend (1 left · 2 right · 3 hit · 4 missed) · penalty codes:
            W penalty area, D drop, O OB, S greenside bunker, F fairway bunker (blank = uncounted
            floor) · watch joins arrive via human-confirmed <code>data/round-links.json</code>.
          </>
        }
      >
        <div>
          <p className="stamp text-ink-2">Honest caveats on the sample</p>
          <ul className="mt-2.5 max-w-3xl list-disc space-y-1.5 pl-5 text-[13px] leading-5 text-ink-2 marker:text-accent-ink">
            <li>
              <strong className="text-ink-0">Thin recent sample ({recentRounds} rounds in {recentLabel}):</strong>{" "}
              volume dropped from {rounds2022} rounds in 2022; one buddies trip can shift recent means.
            </li>
            <li>
              <strong className="text-ink-0">Un-joined datasets:</strong> Grint&apos;s {h.differentials.length} differential points and {h.rounds.length} scorecards are not joined by position.
            </li>
            <li>
              <strong className="text-ink-0">Penalty floors:</strong> {penCareer.cards - penCareer.cardsMarked} of {penCareer.cards} cards have blank penalty rows, indistinguishable from clean holes.
            </li>
            <li>
              <strong className="text-ink-0">Range vs. grass:</strong>{" "}
              {watchShots > 0
                ? `${watchShots} AutoShot watch swings bridge range and course, but no launch-monitor shot was struck on grass.`
                : "No launch-monitor shot was struck on grass."}
            </li>
          </ul>
        </div>
      </Colophon>
    </div>
  );
}

/* ── last 10 rounds ───────────────────────────────────────────────────────── */

function RecentRoundsSection({ recent }: { recent: RecentRounds }) {
  const dash = (v: number | null) => (v === null ? "—" : String(v));
  const signed = (v: number) => (v > 0 ? `+${v}` : String(v));
  return (
    <section className="rule-broadsheet mt-12" id="recent">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="kicker">03 / Recent Form</p>
          <h2 className="section-title mt-1">The last {recent.count} rounds</h2>
        </div>
        <span className="stamp text-ink-3">
          {recent.from} → {recent.asOf} · {recent.heard}/{recent.count} on watch
        </span>
      </div>

      {recent.reads.length > 0 && (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {recent.reads.map((r) => (
            <li
              key={r}
              className="border-l-[3px] bg-paper-1 px-4 py-3 text-[14px] leading-6 text-ink-1"
              style={{ borderColor: "var(--accent)" }}
            >
              {r}
            </li>
          ))}
        </ul>
      )}

      <ul className="mt-6 space-y-2">
        {recent.rounds.map((l) => {
          const r = l.round;
          const bits: string[] = [];
          if (l.overPar !== null) bits.push(`${signed(l.overPar)} to par`);
          if (r.putts !== null) bits.push(`${r.putts} putts`);
          if (l.onePutts !== null) bits.push(`${l.onePutts} one-putt${l.onePutts === 1 ? "" : "s"}`);
          if (l.threePutts !== null) bits.push(`${l.threePutts} three-putt${l.threePutts === 1 ? "" : "s"}`);
          if (l.fairways !== null) bits.push(`${l.fairways.hit}/${l.fairways.classified} fairways`);
          if (l.doublesOrWorse !== null) bits.push(`${l.doublesOrWorse} doubles+`);
          if (l.worstHole !== null)
            bits.push(`worst: ${l.worstHole.strokes} on No. ${l.worstHole.hole} (par ${l.worstHole.par})`);
          return (
            <li key={r.roundId} className="card px-4 py-3.5 sm:px-5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                  <span className="font-mono text-[11px] tabular-nums text-ink-3">{r.date}</span>
                  <span className="font-serif text-[22px] leading-none text-ink-0">
                    {r.courseName ?? "—"}
                  </span>
                  {r.teeName && <span className="stamp text-ink-3">{r.teeName}</span>}
                </div>
                <div className="flex items-baseline gap-3 font-mono text-[12px] tabular-nums">
                  <span>
                    <strong className="text-[18px] text-ink-0">{dash(r.strokes)}</strong>{" "}
                    <span className="text-ink-3">strokes</span>
                  </span>
                  {l.scorecardId !== null && l.shotsHeard !== null && (
                    <Link
                      href={`#${l.scorecardId}`}
                      className="text-accent-ink underline underline-offset-2"
                    >
                      {l.shotsHeard} GPS shots →
                    </Link>
                  )}
                </div>
              </div>
              {bits.length > 0 && (
                <p className="mt-1.5 font-mono text-[11px] leading-5 text-ink-2">
                  {bits.join(" · ")}
                </p>
              )}
              <PenaltyRow round={r} />
            </li>
          );
        })}
      </ul>

      <details className="colophon mt-6 border-t pt-4 rule">
        <summary className="group flex cursor-pointer items-center justify-between gap-3 py-1 text-ink-1 hover:text-ink-0">
          <span className="stamp">Last {recent.count} vs. career comparison table</span>
          <span className="colophon-toggle stamp text-ink-3 group-hover:text-accent-ink">Expand</span>
        </summary>
        <div className="card mt-3 overflow-x-auto pan-x">
          <table className="w-full border-collapse font-mono text-[11px] sm:min-w-[600px]">
            <thead>
              <tr className="border-b bg-paper-2 text-ink-2 rule">
                <th scope="col" className="stamp px-4 py-2.5 text-left">Metric</th>
                <th scope="col" className="stamp px-4 py-2.5 text-left">Last {recent.count}</th>
                <th scope="col" className="stamp px-4 py-2.5 text-left">Career</th>
              </tr>
            </thead>
            {STAT_GROUPS.map((group) => {
              const rows = recent.rows.filter((r) => r.group === group);
              if (rows.length === 0) return null;
              return (
                <tbody key={group}>
                  <tr>
                    <th
                      scope="rowgroup"
                      colSpan={3}
                      className="border-t bg-paper-0 px-4 py-2 text-left font-normal rule"
                    >
                      <span className="stamp text-ink-2">{group}</span>
                    </th>
                  </tr>
                  {rows.map((row) => (
                    <tr key={row.label} className="border-t border-[var(--line-soft)] align-top">
                      <th scope="row" className="w-[40%] px-4 py-2 text-left font-normal text-ink-1">
                        {row.label}
                        {row.note ? (
                          <span className="block text-[10px] text-ink-3">{row.note}</span>
                        ) : null}
                      </th>
                      <td className="px-4 py-2 font-semibold tabular-nums text-ink-0">{row.recent}</td>
                      <td className="px-4 py-2 tabular-nums text-ink-2">{row.career}</td>
                    </tr>
                  ))}
                </tbody>
              );
            })}
          </table>
        </div>
      </details>
    </section>
  );
}

function PenaltyRow({ round }: { round: PlayedRound }) {
  const pen = roundPenalties(round);
  if (pen === null) return null;
  const cells = (round.penaltyCodes ?? []).map((c, i) => ({
    hole: i + 1,
    strokes: round.holeStrokes?.[i] ?? null,
    hp: decodePenaltyCode(c),
  }));
  const played = cells.filter((c) => c.strokes !== null);
  const marked = played.filter((c) => c.hp !== null);
  if (marked.length === 0) return null;

  return (
    <div className="mt-2.5 w-full">
      <div
        className="grid gap-px"
        style={{ gridTemplateColumns: `repeat(${played.length || 1}, minmax(0, 1fr))` }}
      >
        {played.map((c) => (
          <div
            key={c.hole}
            className="bg-paper-2 py-1 text-center font-mono leading-none"
            title={
              c.hp === null
                ? `Hole ${c.hole} · ${c.strokes}`
                : `Hole ${c.hole} · ${c.strokes} · ${describePenalties(c.hp)}`
            }
          >
            <div className="text-[9px] text-ink-3">{c.hole}</div>
            <div
              className={`mt-0.5 text-[11px] font-bold ${
                c.hp === null
                  ? "text-ink-3"
                  : c.hp.penaltyStrokes > 0
                    ? "text-accent-ink"
                    : "text-ink-1"
              }`}
            >
              {c.hp === null ? "·" : c.hp.code}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-1.5 font-mono text-[10px] leading-4 text-ink-2">
        {pen.penaltyStrokes} {pen.penaltyStrokes === 1 ? "penalty" : "penalties"},{" "}
        {pen.bunkerShots} {pen.bunkerShots === 1 ? "bunker" : "bunkers"}:{" "}
        {marked.map((c, i) => (
          <span key={c.hole}>
            {i > 0 ? " · " : ""}
            <b className={c.hp!.penaltyStrokes > 0 ? "text-accent-ink" : "text-ink-1"}>
              No. {c.hole}
            </b>{" "}
            {c.strokes} ({describePenalties(c.hp!)})
          </span>
        ))}
      </p>
    </div>
  );
}
