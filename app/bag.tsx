"use client";

import { useEffect, useState } from "react";
import {
  BagChart,
  clubColorsOf,
  drawableOf,
  mergeDomains,
  plotDomain,
  type ShotDot,
} from "./bag-chart";
import { VERDICT } from "./palette";
import { SectionBar } from "./section-bar";
import { ShareButton } from "./share-button";
import { short, type BagClub } from "@/lib/clubs";
import {
  DEFAULT_GAPS,
  MIN_SHOTS_TO_DISPLAY,
  type BagCoverage,
  type ClubProfile,
  type CoverageGap,
  type DistanceBasis,
  type Gap,
} from "@/lib/stats";
import {
  WEDGE_MATRIX_THRESHOLDS,
  WEDGE_SWINGS,
  type WedgeCell,
  type WedgeMatrix,
} from "@/lib/wedge-matrix";

export interface BasisView {
  bag: ClubProfile[];
  gaps: Gap[];
  dots: ShotDot[];
}

export interface BagProps {
  views: Record<DistanceBasis, BasisView>;
  sessionCount: number;
  shotCount: number;
  excludedCount: number;
  coverage: CoverageGap[];
  rollout: [string, number][];
  clubs: BagClub[];
  bagCoverage: BagCoverage | null;
  course: CourseMedians | null;
  wedgeMatrix: WedgeMatrix;
}

export interface CourseMedians {
  rounds: number;
  clubs: { club: string; shots: number; medianYd: number }[];
}

const yd = (v: number | null, d = 0) => (v === null ? "—" : v.toFixed(d));
const QUICK_YARDS = [75, 100, 125, 150, 175, 200] as const;

export function Bag({
  views,
  sessionCount,
  shotCount,
  excludedCount,
  coverage,
  rollout,
  clubs,
  bagCoverage,
  course,
  wedgeMatrix,
}: BagProps) {
  const [basis, setBasis] = useState<DistanceBasis>("carry");
  const [targetInput, setTargetInput] = useState<string>("");
  const [windNudge, setWindNudge] = useState<-10 | 0 | 10>(0);

  /* Support deep-linking from Home Stock Yardages tiles (/bag?yd=157). */
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const y = params.get("yd");
      if (y && /^\d{2,3}$/.test(y)) setTargetInput(y);
    } catch {
      /* ignore */
    }
  }, []);

  const { bag, gaps, dots } = views[basis];
  const domain =
    mergeDomains(Object.values(views).map((v) => plotDomain(v.bag, v.dots))) ?? undefined;

  const shown = bag.filter((p) => !p.suppressed);
  const hidden = bag.filter((p) => p.suppressed);

  const unusable = bag.reduce((sum, p) => sum + p.unusable, 0);
  const lostClubs = bag
    .filter(
      (p) =>
        p.suppressed &&
        p.unusable > 0 &&
        views.carry.bag.find((c) => c.club === p.club)?.suppressed === false,
    )
    .map((p) => p.club);

  const chipColors = clubColorsOf(bag);
  const rolloutMap = new Map(rollout);
  const courseMap = new Map((course?.clubs ?? []).map((c) => [c.club, c]));

  const worst =
    gaps
      .filter((g) => !g.suppressed && (g.verdict === "hole" || g.verdict === "inverted"))
      .sort((a, b) => Math.abs(b.gapYd ?? 0) - Math.abs(a.gapYd ?? 0))[0] ?? null;

  /* ── Interactive Fairway Club Finder ──────────────────────────────────── */
  const parsedYd = /^\d{2,3}$/.test(targetInput.trim()) ? Number(targetInput.trim()) : null;
  const effectiveYd = parsedYd !== null ? Math.max(20, parsedYd + windNudge) : null;

  const finder = (() => {
    if (effectiveYd === null || shown.length === 0) return null;
    const stockSorted = [...shown]
      .filter((p) => p.medianDistanceYd !== null)
      .sort((a, b) => (a.medianDistanceYd as number) - (b.medianDistanceYd as number));
    if (stockSorted.length === 0) return null;

    const partialOptions = wedgeMatrix.cells
      .filter((c) => !c.suppressed && c.swing !== "full" && c.medianCarryYd !== null)
      .map((c) => ({
        club: c.club,
        swing: c.swing === "three-quarter" ? "¾" : "Half",
        med: c.medianCarryYd as number,
        diff: Math.abs((c.medianCarryYd as number) - effectiveYd),
      }))
      .sort((a, b) => a.diff - b.diff);

    const bestPartial = partialOptions[0] && partialOptions[0].diff <= 8 ? partialOptions[0] : null;

    const byDist = [...stockSorted].sort(
      (a, b) =>
        Math.abs((a.medianDistanceYd as number) - effectiveYd) -
        Math.abs((b.medianDistanceYd as number) - effectiveYd),
    );
    const nearest = byDist[0];
    const nearestMed = nearest.medianDistanceYd as number;
    const nearestDiff = Math.abs(nearestMed - effectiveYd);

    const longer = stockSorted.find((p) => (p.medianDistanceYd as number) >= effectiveYd) ?? null;
    const shorter =
      [...stockSorted].reverse().find((p) => (p.medianDistanceYd as number) <= effectiveYd) ?? null;

    const highlight = new Set<string>();
    let headline = "";
    let detail = "";

    if (effectiveYd > (stockSorted[stockSorted.length - 1].medianDistanceYd as number) + 8) {
      const top = stockSorted[stockSorted.length - 1];
      highlight.add(top.club);
      headline = `Beyond measured irons — ${short(top.club)} is your longest measured club (${Math.round(top.medianDistanceYd!)} yd)`;
      detail = "Reach for 3 Hybrid or Driver (still unmeasured on the monitor).";
    } else if (effectiveYd < (stockSorted[0].medianDistanceYd as number) - 6) {
      const low = stockSorted[0];
      highlight.add(low.club);
      headline = bestPartial
        ? `${bestPartial.swing} ${short(bestPartial.club)} (${Math.round(bestPartial.med)} yd carry)`
        : `Feel wedge — shorter than full ${short(low.club)} (${Math.round(low.medianDistanceYd!)} yd)`;
      detail = bestPartial
        ? "Matched from your labeled wedge matrix."
        : "Label partial wedge blocks to lock in exact inside-90 carries.";
    } else if (nearestDiff <= 4 || !longer || !shorter || longer.club === shorter.club) {
      highlight.add(nearest.club);
      const roll = rolloutMap.get(nearest.club);
      const onCourse = courseMap.get(nearest.club);
      headline = `Stock ${nearest.club} — ${Math.round(nearestMed)} yd ${basis}`;
      detail = [
        nearest.distanceP25Yd !== null && nearest.distanceP75Yd !== null
          ? `typical ${Math.round(nearest.distanceP25Yd)}–${Math.round(nearest.distanceP75Yd)} yd`
          : null,
        roll !== undefined ? `+${roll.toFixed(0)} yd roll` : null,
        onCourse ? `on-course med ${Math.round(onCourse.medianYd)} yd` : null,
        bestPartial ? `or ${bestPartial.swing} ${short(bestPartial.club)} (${Math.round(bestPartial.med)} yd)` : null,
      ]
        .filter(Boolean)
        .join(" · ");
    } else {
      highlight.add(longer.club);
      highlight.add(shorter.club);
      const span = Math.round((longer.medianDistanceYd as number) - (shorter.medianDistanceYd as number));
      headline = `Between clubs — smooth ${short(longer.club)} (${Math.round(longer.medianDistanceYd!)}) or full ${short(shorter.club)} (${Math.round(shorter.medianDistanceYd!)})`;
      detail = [
        `${span} yd gap between medians`,
        "Rule #1: when in doubt, take the longer club",
        bestPartial ? `${bestPartial.swing} ${short(bestPartial.club)} carries ${Math.round(bestPartial.med)} yd` : null,
      ]
        .filter(Boolean)
        .join(" · ");
    }

    return { highlight, headline, detail };
  })();

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <SectionBar
        tabs={[
          { href: "/bag", label: "Yardage Card", active: true },
          { href: "/ball-flight", label: "Ball Flight Report", native: true },
        ]}
        dateline={`${sessionCount} sessions · ${shotCount - excludedCount} trusted shots`}
        right={
          <ShareButton
            path="/bag"
            title="The Bag & Stock Yardage Card — Mackenzie"
            text={`Stock ${basis} yardages across ${shown.length} measured clubs.`}
            label="Share Bag"
            showPrint
          />
        }
      />

      {/* ── MASTHEAD ─────────────────────────────────────────────────────── */}
      <section className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="kicker">Stock Yardage Card</p>
          <h1 className="display-poster mt-2 text-ink-0">The Bag.</h1>
          <p className="deck mt-3 max-w-xl">
            Stock yardages across the bag — with gapping verdicts, a wedge matrix, and
            an on-course reality check.
          </p>
          <BasisPicker basis={basis} onChange={setBasis} />
        </div>

        {worst && (
          <div className="slab-ink min-w-[240px] px-5 py-4">
            <p className="stamp slab-ink-muted">Worst gap on {worst.basis}</p>
            <div className="display-num mt-1.5 slab-ink-accent">
              {Math.abs(worst.gapYd ?? 0).toFixed(1)}
              <span className="ml-1 font-mono text-[14px] uppercase slab-ink-muted">yd</span>
            </div>
            <p className="stamp mt-2 text-[var(--slab-fg)]">
              {VERDICT[worst.verdict].word} · {short(worst.longer)} → {short(worst.shorter)}
            </p>
          </div>
        )}
      </section>

      {/* ── ABOVE-THE-FOLD POCKET YARDAGE LADDER + FAIRWAY CLUB FINDER ──── */}
      <section className="slab-ink mt-7 p-4 sm:p-5" aria-label="Stock yardages">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b pb-2.5 slab-ink-rule">
          <span className="stamp text-[var(--slab-fg)]">
            Stock {basis} ladder ({shown.length}
            {bagCoverage ? ` of ${bagCoverage.owned}` : ""} clubs measured)
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] slab-ink-muted">
            Median · typical window · avg roll
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-px bg-[var(--slab-rule)] sm:grid-cols-4 lg:grid-cols-[repeat(auto-fit,minmax(120px,1fr))]">
          {shown.map((p) => {
            const roll = rolloutMap.get(p.club) ?? null;
            const picked = finder?.highlight.has(p.club) ?? false;
            return (
              <div
                key={p.club}
                className="relative bg-[var(--slab-bg)] px-3 py-3 transition-colors"
                style={
                  picked
                    ? {
                        background: "var(--slab-bg-2)",
                        boxShadow: "inset 0 0 0 2px var(--slab-accent)",
                      }
                    : undefined
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-[12px] font-semibold ${
                      picked ? "slab-ink-accent" : "text-[var(--slab-fg)]"
                    }`}
                  >
                    {short(p.club)}
                  </span>
                  <span
                    aria-hidden
                    className="inline-block h-2.5 w-2.5"
                    style={{ background: chipColors.get(p.club) ?? "var(--slab-muted)" }}
                  />
                </div>
                <div className="mt-2 font-serif text-[36px] leading-none tabular-nums text-[var(--slab-fg)]">
                  {yd(p.medianDistanceYd, 0)}
                </div>
                <div className="mt-1.5 font-mono text-[10px] tabular-nums slab-ink-muted">
                  {p.distanceP25Yd !== null && p.distanceP75Yd !== null
                    ? `${yd(p.distanceP25Yd, 0)}–${yd(p.distanceP75Yd, 0)}`
                    : "—"}
                  {roll !== null ? ` · +${roll.toFixed(0)} roll` : ""}
                </div>
              </div>
            );
          })}
        </div>

        {/* Fairway Club Finder bar */}
        <div className="no-print mt-4 border-t pt-3.5 slab-ink-rule">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <label htmlFor="club-finder-yd" className="stamp slab-ink-muted">
              What club from
            </label>
            <div className="inline-flex items-center border slab-ink-rule bg-[var(--slab-bg-2)] px-2.5">
              <input
                id="club-finder-yd"
                type="text"
                inputMode="numeric"
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
                placeholder="142"
                className="h-8 w-12 bg-transparent font-mono text-[13px] font-semibold text-[var(--slab-fg)] placeholder:text-[var(--slab-muted)] focus:outline-none"
              />
              <span className="font-mono text-[10px] uppercase slab-ink-muted">yd</span>
            </div>

            <div className="flex flex-wrap gap-1" role="group" aria-label="Quick distances">
              {QUICK_YARDS.map((q) => {
                const active = targetInput === String(q);
                return (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setTargetInput(active ? "" : String(q))}
                    aria-pressed={active}
                    className={`cursor-pointer border px-2 py-1 font-mono text-[10px] tabular-nums transition-colors ${
                      active
                        ? "border-[var(--slab-accent)] bg-accent text-white"
                        : "slab-ink-rule text-[var(--slab-muted)] hover:text-[var(--slab-fg)]"
                    }`}
                  >
                    {q}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1" role="group" aria-label="Wind or slope adjustment">
              {([-10, 0, 10] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setWindNudge(n)}
                  aria-pressed={windNudge === n}
                  className={`cursor-pointer border px-2 py-1 font-mono text-[10px] tabular-nums transition-colors ${
                    windNudge === n
                      ? "border-[var(--slab-fg)] bg-[var(--slab-fg)] text-[var(--slab-bg)]"
                      : "slab-ink-rule text-[var(--slab-muted)] hover:text-[var(--slab-fg)]"
                  }`}
                >
                  {n === 0 ? "Calm" : n > 0 ? "+10" : "−10"}
                </button>
              ))}
            </div>

            {targetInput !== "" && (
              <button
                type="button"
                onClick={() => {
                  setTargetInput("");
                  setWindNudge(0);
                }}
                className="cursor-pointer font-mono text-[10px] uppercase tracking-[0.12em] slab-ink-muted underline underline-offset-2 hover:text-[var(--slab-fg)]"
              >
                Clear
              </button>
            )}
          </div>

          {finder && (
            <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-l-2 pl-3" style={{ borderColor: "var(--slab-accent)" }}>
              <p className="text-[14px] font-medium text-[var(--slab-fg)]">
                {windNudge !== 0 && (
                  <span className="mr-2 font-mono text-[11px] slab-ink-accent">
                    Plays {effectiveYd} yd ·
                  </span>
                )}
                {finder.headline}
              </p>
              <p className="font-mono text-[11px] slab-ink-muted">{finder.detail}</p>
            </div>
          )}
        </div>
      </section>

      {/* ── PLAN VIEW & GAP SCORECARD ────────────────────────────────────── */}
      <section className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0">
          <BagChart profiles={bag} shots={dots} basis={basis} domain={domain}>
            {unusable > 0 && <UnmodelledNote unusable={unusable} lostClubs={lostClubs} />}
          </BagChart>
        </div>

        <aside className="min-w-0 space-y-4 self-start">
          <div className="card p-4">
            <h2 className="stamp font-semibold text-ink-0">Gaps on {basis}, in loft order</h2>
            <GapSpine views={views} basis={basis} colors={chipColors} />
            <table className="mt-3 w-full border-collapse font-mono text-[11px]">
              <tbody>
                {gaps.map((g) => (
                  <GapRow key={`${g.longer}->${g.shorter}`} gap={g} colors={chipColors} />
                ))}
              </tbody>
            </table>
            <GapScale />
            <p className="mt-2.5 text-[12px] leading-5 text-ink-2">
              Healthy window is {DEFAULT_GAPS.overlapUnderYd}–{DEFAULT_GAPS.holeOverYd} yd.
              Degrees show factory loft gap; dotted values span different head types.
            </p>
          </div>

          {hidden.length > 0 && (
            <div className="card p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="stamp text-ink-2">Needs more shots</h2>
                <span className="stamp text-ink-3">Min {MIN_SHOTS_TO_DISPLAY} shots</span>
              </div>
              <ul className="mt-3 space-y-1.5 font-mono text-[11px] text-ink-2">
                {hidden.map((p) => (
                  <li key={p.club} className="flex justify-between gap-3">
                    <span className="text-ink-0">{p.club}</span>
                    <span className="tabular-nums">
                      {p.active} shots (min {MIN_SHOTS_TO_DISPLAY})
                    </span>
                  </li>
                ))}
              </ul>
              {lostClubs.length > 0 && (
                <p className="mt-2.5 font-mono text-[10px] leading-4 text-ink-3">
                  {lostClubs.join(", ")} have enough carry shots, but lack roll data for total
                  distance.
                </p>
              )}
            </div>
          )}
        </aside>
      </section>

      {/* ── SCORING BAG & COURSE VS RANGE ────────────────────────────────── */}
      <section className="rule-broadsheet mt-12 grid gap-8 lg:grid-cols-2">
        <ScoringBag matrix={wedgeMatrix} basis={basis} />
        {course && course.clubs.length > 0 ? (
          <CourseBesideRange course={course} bag={bag} basis={basis} />
        ) : (
          <div className="card p-5">
            <p className="kicker">On-Course Reality</p>
            <h2 className="section-title mt-1">Course vs. range</h2>
            <p className="mt-3 text-[14px] leading-6 text-ink-2">
              Play watch-tracked rounds with Garmin AutoShot to compare on-course medians beside
              your range carries.
            </p>
          </div>
        )}
      </section>

      {/* ── WHAT'S IN THE BAG ────────────────────────────────────────────── */}
      {clubs.length > 0 && <WhatsInTheBag clubs={clubs} coverage={bagCoverage} bag={bag} />}

      {/* ── COLLAPSIBLE COMPLETE CLUB METRICS TABLE ──────────────────────── */}
      <details className="colophon no-print mt-12 border-t-2 pt-4 rule-hard">
        <summary className="group flex cursor-pointer items-center justify-between gap-3 py-1">
          <div>
            <span className="stamp text-ink-3">Complete Ledger</span>
            <p className="mt-0.5 font-serif text-[26px] leading-tight text-ink-0">
              Complete club metrics table ({bag.length} clubs · launch, spin &amp; dispersion)
            </p>
          </div>
          <span className="colophon-toggle stamp text-ink-2 group-hover:text-accent-ink">
            Expand
          </span>
        </summary>

        <ul className="mt-4 space-y-2 md:hidden">
          {bag.map((p) => (
            <ClubCard key={p.club} p={p} basis={basis} roll={rolloutMap.get(p.club) ?? null} />
          ))}
        </ul>

        <div className="card mt-4 hidden overflow-x-auto md:block pan-x">
          <table className="w-full min-w-[940px] border-collapse font-mono text-[11px]">
            <thead>
              <tr className="border-b bg-paper-2 text-ink-2 rule">
                {[
                  "Club",
                  "n",
                  "Used",
                  "Sessions",
                  `${basis} p25`,
                  "Median",
                  `${basis} p75`,
                  "Roll",
                  "Offline p10",
                  "Offline p90",
                  "Aim p10",
                  "Aim p90",
                  "Ball",
                  "Smash",
                  "Launch",
                  "Backspin",
                ].map((h, i) => (
                  <th
                    key={h}
                    className={`px-3 py-2.5 text-[10px] font-normal uppercase tracking-[0.12em] ${
                      i === 0 ? "text-left" : "text-right"
                    }`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bag.map((p) => (
                <tr
                  key={p.club}
                  className={`border-b border-[var(--line-soft)] ${
                    p.suppressed ? "text-ink-3" : "text-ink-1"
                  }`}
                >
                  <td className="px-3 py-1.5 whitespace-nowrap font-medium text-ink-0">
                    {p.club}
                    {p.suppressed && (
                      <span className="ml-2 text-[9px] uppercase tracking-[0.1em] text-ink-3">
                        needs shots
                      </span>
                    )}
                  </td>
                  <Num v={p.n} />
                  <Num v={p.active} />
                  <Num v={p.sessions} />
                  <Num v={p.distanceP25Yd} d={1} />
                  <Num v={p.medianDistanceYd} d={1} />
                  <Num v={p.distanceP75Yd} d={1} />
                  <Num v={rolloutMap.get(p.club) ?? null} d={1} />
                  <Num v={p.offlineP10Yd} d={1} />
                  <Num v={p.offlineP90Yd} d={1} />
                  <Num v={p.deviationP10Deg} d={1} />
                  <Num v={p.deviationP90Deg} d={1} />
                  <Num v={p.medianBallSpeedMph} d={1} />
                  <Num v={p.medianSmashFactor} d={3} />
                  <Num v={p.medianLaunchAngleDeg} d={1} />
                  <Num v={p.medianBackspinRpm} d={0} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      {/* ── COLLAPSIBLE CAVEATS & AUDIT LINKS ────────────────────────────── */}
      <Caveats
        profiles={shown}
        coverage={coverage}
        basis={basis}
        unusable={unusable}
        blockWarnings={wedgeMatrix.warnings}
      />
    </div>
  );
}

/* ── carry / total segmented toggle ───────────────────────────────────────── */

const OPTIONS: { key: DistanceBasis; word: string; gloss: string }[] = [
  { key: "carry", word: "Carry", gloss: "where it landed" },
  { key: "total", word: "Total", gloss: "where it stopped" },
];

function BasisPicker({
  basis,
  onChange,
}: {
  basis: DistanceBasis;
  onChange: (b: DistanceBasis) => void;
}) {
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const step = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1;
    const i = OPTIONS.findIndex((o) => o.key === basis);
    const next = OPTIONS[(i + step + OPTIONS.length) % OPTIONS.length];
    onChange(next.key);
    e.currentTarget
      .querySelector<HTMLButtonElement>(`[data-basis="${next.key}"]`)
      ?.focus();
  };

  return (
    <div className="no-print mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className="stamp text-ink-3" id="basis-label">
        Distance
      </span>
      <div
        role="radiogroup"
        aria-labelledby="basis-label"
        onKeyDown={onKeyDown}
        className="inline-flex border border-ink-0 bg-paper-1"
      >
        {OPTIONS.map((o) => {
          const on = basis === o.key;
          return (
            <button
              key={o.key}
              type="button"
              role="radio"
              data-basis={o.key}
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(o.key)}
              className={`cursor-pointer px-3.5 py-2 text-left font-mono text-[11px] uppercase tracking-[0.14em] transition-colors ${
                on
                  ? "bg-ink-0 text-paper-0"
                  : "text-ink-2 hover:bg-paper-2 hover:text-ink-0"
              }`}
            >
              {o.word}
              <span
                className={`ml-2 hidden normal-case tracking-normal sm:inline ${
                  on ? "opacity-75" : "text-ink-3"
                }`}
              >
                {o.gloss}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function UnmodelledNote({
  unusable,
  lostClubs,
}: {
  unusable: number;
  lostClubs: string[];
}) {
  return (
    <p
      className="mb-3 border-l-[3px] bg-paper-1 px-3 py-2 font-mono text-[11px] leading-5 text-ink-1"
      style={{ borderColor: VERDICT.overlap.color }}
    >
      <strong>{unusable} shots excluded on total</strong> — launch monitor logged carry without
      rollout.
      {lostClubs.length > 0 &&
        ` (${lostClubs.join(", ")} drop below the ${MIN_SHOTS_TO_DISPLAY}-shot minimum.)`}
    </p>
  );
}

function Num({ v, d = 0 }: { v: number | null; d?: number }) {
  return (
    <td className="px-3 py-1.5 text-right tabular-nums">{v === null ? "—" : v.toFixed(d)}</td>
  );
}

function ClubCard({
  p,
  basis,
  roll,
}: {
  p: ClubProfile;
  basis: DistanceBasis;
  roll: number | null;
}) {
  return (
    <li className="card p-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className={`text-[15px] font-medium ${p.suppressed ? "text-ink-2" : "text-ink-0"}`}>
          {p.club}
        </h3>
        <span className="stamp shrink-0 text-ink-3">
          {p.suppressed && "needs shots · "}n={p.active}
          {p.n !== p.active && ` of ${p.n}`} · {p.sessions} sess
        </span>
      </div>
      <dl className="mt-2.5 grid grid-cols-[4rem_minmax(0,1fr)] gap-y-1.5 font-mono text-[11px]">
        <CardRow
          label={basis}
          cells={[
            ["p25", yd(p.distanceP25Yd, 1)],
            ["med", yd(p.medianDistanceYd, 1)],
            ["p75", yd(p.distanceP75Yd, 1)],
            ["roll", yd(roll, 1)],
          ]}
        />
        <CardRow
          label="offline"
          cells={[
            ["p10", yd(p.offlineP10Yd, 1)],
            ["p90", yd(p.offlineP90Yd, 1)],
          ]}
        />
        <CardRow
          label="aim"
          cells={[
            ["p10", yd(p.deviationP10Deg, 1)],
            ["p90", yd(p.deviationP90Deg, 1)],
          ]}
        />
        <CardRow
          label="strike"
          cells={[
            ["ball", yd(p.medianBallSpeedMph, 1)],
            ["smash", yd(p.medianSmashFactor, 3)],
            ["launch", yd(p.medianLaunchAngleDeg, 1)],
            ["spin", yd(p.medianBackspinRpm, 0)],
          ]}
        />
      </dl>
    </li>
  );
}

function CardRow({ label, cells }: { label: string; cells: [string, string][] }) {
  return (
    <>
      <dt className="stamp self-center text-ink-3">{label}</dt>
      <dd className="flex flex-wrap gap-x-3 gap-y-0.5">
        {cells.map(([k, v]) => (
          <span key={k} className="whitespace-nowrap">
            <span className="text-ink-3">{k} </span>
            <span className="tabular-nums text-ink-1">{v}</span>
          </span>
        ))}
      </dd>
    </>
  );
}

/* ── gap ruler & spine (collision-free hemispheres) ───────────────────────── */

const RULER_W = 72;
const RULER_LO = -8;
const RULER_HI = 26;
const rulerX = (v: number) =>
  ((Math.min(Math.max(v, RULER_LO), RULER_HI) - RULER_LO) / (RULER_HI - RULER_LO)) * RULER_W;

const RULER_ZONES = [
  { at: RULER_LO, to: 0, v: VERDICT.inverted },
  { at: 0, to: DEFAULT_GAPS.overlapUnderYd, v: VERDICT.overlap },
  { at: DEFAULT_GAPS.overlapUnderYd, to: DEFAULT_GAPS.holeOverYd, v: VERDICT.ok },
  { at: DEFAULT_GAPS.holeOverYd, to: RULER_HI, v: VERDICT.hole },
];

function GapSpine({
  views,
  basis,
  colors,
}: {
  views: Record<DistanceBasis, BasisView>;
  basis: DistanceBasis;
  colors: Map<string, string>;
}) {
  const W = 300;
  const PL = 14;
  const PR = 14;
  const AXIS = 32;
  const medians = Object.values(views).flatMap((v) =>
    drawableOf(v.bag).map((p) => p.medianDistanceYd as number),
  );
  if (medians.length < 2) return null;
  const lo = Math.floor((Math.min(...medians) - 8) / 10) * 10;
  const hi = Math.ceil((Math.max(...medians) + 8) / 10) * 10;
  const x = (v: number) => PL + ((v - lo) / (hi - lo)) * (W - PL - PR);

  const drawn = drawableOf(views[basis].bag);
  const at = new Map(drawn.map((p) => [p.club, x(p.medianDistanceYd as number)]));
  const segments = views[basis].gaps.filter(
    (g) => !g.suppressed && at.has(g.longer) && at.has(g.shorter),
  );
  const ticks: number[] = [];
  for (let t = Math.ceil(lo / 50) * 50; t <= hi; t += 50) ticks.push(t);

  /* Clubs strictly above the axis (2-tier stagger with leader hairline when
   * neighboring medians sit within 24 SVG units), yardage ticks strictly below. */
  const orderedLeftToRight = [...drawn].sort(
    (a, b) => (at.get(a.club) as number) - (at.get(b.club) as number),
  );
  const raisedClubs = new Set<string>();
  let lastLowerX = -999;
  for (const p of orderedLeftToRight) {
    const cx = at.get(p.club) as number;
    if (cx - lastLowerX < 24) {
      raisedClubs.add(p.club);
    } else {
      lastLowerX = cx;
    }
  }

  return (
    <svg viewBox={`0 0 ${W} 58`} width="100%" aria-hidden className="mt-3 block">
      {ticks.map((t) => (
        <g key={t}>
          <line
            x1={x(t)}
            x2={x(t)}
            y1={AXIS + 3}
            y2={AXIS + 9}
            style={{ stroke: "var(--line-hard)" }}
            strokeWidth={1}
          />
          <text
            x={x(t)}
            y={54}
            textAnchor="middle"
            fontSize={7.5}
            fontFamily="var(--font-mono)"
            style={{ fill: "var(--ink-3)", fontVariantNumeric: "tabular-nums" }}
          >
            {t}
          </text>
        </g>
      ))}
      <line x1={PL} x2={W - PR} y1={AXIS} y2={AXIS} style={{ stroke: "var(--line)" }} strokeWidth={1} />
      {segments.map((g) => {
        const a = at.get(g.longer) as number;
        const b = at.get(g.shorter) as number;
        return (
          <rect
            key={`${g.longer}->${g.shorter}`}
            x={Math.min(a, b)}
            y={AXIS - 2}
            width={Math.max(Math.abs(a - b), 1.5)}
            height={4}
            style={{ fill: VERDICT[g.verdict].color }}
            fillOpacity={0.85}
          />
        );
      })}
      {drawn.map((p) => {
        const cx = at.get(p.club) as number;
        const raised = raisedClubs.has(p.club);
        const labelY = raised ? AXIS - 21 : AXIS - 9;
        return (
          <g key={p.club}>
            {raised && (
              <line
                x1={cx}
                x2={cx}
                y1={labelY + 2}
                y2={AXIS - 4}
                style={{ stroke: "var(--line)" }}
                strokeWidth={1}
              />
            )}
            <rect
              x={cx - 3}
              y={AXIS - 3}
              width={6}
              height={6}
              style={{
                fill: colors.get(p.club) ?? "var(--ink-3)",
                stroke: "var(--paper-1)",
              }}
              strokeWidth={1.25}
            />
            <text
              x={cx}
              y={labelY}
              textAnchor="middle"
              fontSize={8}
              fontFamily="var(--font-mono)"
              style={{ fill: "var(--ink-1)" }}
            >
              {short(p.club)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function GapScale() {
  return (
    <div className="mt-3 flex items-start gap-3 border-t pt-2.5 rule">
      <svg width={RULER_W} height={18} aria-hidden className="shrink-0">
        {RULER_ZONES.map((z) => (
          <rect
            key={z.v.word}
            x={rulerX(z.at)}
            y={0}
            width={rulerX(z.to) - rulerX(z.at)}
            height={5}
            style={{ fill: z.v.color }}
            fillOpacity={0.45}
          />
        ))}
        {[0, DEFAULT_GAPS.overlapUnderYd, DEFAULT_GAPS.holeOverYd].map((t) => (
          <text
            key={t}
            x={rulerX(t)}
            y={16}
            textAnchor="middle"
            fontSize={9}
            fontFamily="var(--font-mono)"
            style={{ fill: "var(--ink-3)", fontVariantNumeric: "tabular-nums" }}
          >
            {t}
          </text>
        ))}
      </svg>
      <p className="font-mono text-[9px] uppercase leading-[1.5] tracking-[0.08em] text-ink-3">
        Yards apart · inverted, overlap, ok, hole
      </p>
    </div>
  );
}

function ClubChip({ color }: { color: string | undefined }) {
  return (
    <span
      aria-hidden
      className="mr-[3px] inline-block h-[7px] w-[7px] align-[-0.5px]"
      style={color ? { background: color } : { border: "1px solid var(--line-hard)" }}
    />
  );
}

function GapRow({ gap, colors }: { gap: Gap; colors: Map<string, string> }) {
  const v = VERDICT[gap.verdict];
  const shownGap = gap.suppressed ? null : gap.gapYd;
  return (
    <tr className="border-b border-[var(--line-soft)]">
      <td className="py-2 pr-1.5 whitespace-nowrap text-ink-1">
        <ClubChip color={colors.get(gap.longer)} />
        {short(gap.longer)} <span className="text-ink-3">→</span>{" "}
        <ClubChip color={colors.get(gap.shorter)} />
        {short(gap.shorter)}
      </td>
      <td className="py-2 pr-1.5 text-right font-semibold tabular-nums text-ink-0">
        {shownGap === null ? "—" : shownGap.toFixed(1)}
      </td>
      <td
        className={`py-2 pr-1.5 text-right tabular-nums text-ink-3 ${
          gap.loftGapDeg !== null && !gap.loftComparable
            ? "decoration-dotted underline underline-offset-2"
            : ""
        }`}
      >
        {gap.loftGapDeg === null ? "—" : `${gap.loftGapDeg.toFixed(1)}°`}
      </td>
      <td className="py-2 pr-1.5">
        {shownGap !== null ? (
          <svg width={RULER_W} height={12} aria-hidden className="block">
            {RULER_ZONES.map((z) => (
              <rect
                key={z.v.word}
                x={rulerX(z.at)}
                y={0}
                width={rulerX(z.to) - rulerX(z.at)}
                height={12}
                style={{ fill: z.v.color }}
                fillOpacity={0.12}
              />
            ))}
            <line
              x1={rulerX(0)}
              x2={rulerX(0)}
              y1={0}
              y2={12}
              style={{ stroke: "var(--line-hard)" }}
              strokeWidth={1}
            />
            <rect
              x={Math.min(rulerX(0), rulerX(shownGap))}
              y={4.5}
              width={Math.max(Math.abs(rulerX(shownGap) - rulerX(0)), 1.5)}
              height={3}
              style={{ fill: v.color }}
            />
            <circle
              cx={rulerX(shownGap)}
              cy={6}
              r={2.75}
              style={{ fill: v.color, stroke: "var(--paper-1)" }}
              strokeWidth={1.25}
            />
          </svg>
        ) : (
          <span className="text-ink-3">needs shots</span>
        )}
      </td>
      <td className="py-2 text-right whitespace-nowrap">
        {shownGap !== null && (
          <span className="inline-flex items-center gap-1">
            <span
              aria-hidden
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{ background: v.color }}
            />
            <span className="text-[10px] uppercase tracking-[0.04em] text-ink-2">
              {v.word}
            </span>
          </span>
        )}
      </td>
    </tr>
  );
}

/* ── course vs range ──────────────────────────────────────────────────────── */

function CourseBesideRange({
  course,
  bag,
  basis,
}: {
  course: CourseMedians;
  bag: ClubProfile[];
  basis: DistanceBasis;
}) {
  return (
    <div className="min-w-0">
      <p className="kicker">On-Course Reality</p>
      <h2 className="section-title mt-1">Course vs. range</h2>
      <p className="mt-2 text-[14px] leading-6 text-ink-2">
        Median on-course distances across {course.rounds} Garmin watch rounds beside your
        launch-monitor {basis}.
      </p>
      <div className="card mt-4 overflow-x-auto pan-x">
        <table className="w-full border-collapse font-mono text-[12px]">
          <thead>
            <tr className="border-b bg-paper-2 text-left rule">
              <th className="stamp px-3.5 py-2.5 text-ink-2">Club</th>
              <th className="stamp px-3.5 py-2.5 text-right text-ink-2">Course</th>
              <th className="stamp px-3.5 py-2.5 text-right text-ink-2">Range ({basis})</th>
            </tr>
          </thead>
          <tbody>
            {course.clubs.map((c) => {
              const range = bag.find((p) => p.club === c.club);
              const rangeYd = range && !range.suppressed ? range.medianDistanceYd : null;
              return (
                <tr key={c.club} className="border-b border-[var(--line-soft)] last:border-b-0">
                  <td className="px-3.5 py-2.5 font-sans text-[14px] font-medium text-ink-0">
                    {c.club}
                  </td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-ink-0">
                    <strong>{c.medianYd.toFixed(0)} yd</strong>{" "}
                    <span className="text-[10px] text-ink-3">({c.shots})</span>
                  </td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-ink-2">
                    {rangeYd !== null ? `${rangeYd.toFixed(0)} yd` : "No range data"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ── scoring bag (wedge matrix) ───────────────────────────────────────────── */

function ScoringBag({ matrix, basis }: { matrix: WedgeMatrix; basis: DistanceBasis }) {
  const partials = matrix.cells.filter((c) => c.swing !== "full");
  const measured = partials.filter((c) => !c.suppressed).length;
  const wedges = [...new Set(matrix.cells.map((c) => c.club))];
  const columns = [...WEDGE_SWINGS, "full" as const];
  const swingWord = { half: "Half", "three-quarter": "¾ Swing", full: "Full" };

  return (
    <div className="min-w-0">
      <p className="kicker">Wedge Matrix</p>
      <h2 className="section-title mt-1">The scoring bag</h2>
      <p className="mt-2 text-[14px] leading-6 text-ink-2">
        Carry yardages by swing length ({measured} of {partials.length} partial swings mapped).
        {basis === "total" ? " Always shown on carry." : ""}
      </p>

      <div className="card mt-4 overflow-x-auto pan-x">
        <table className="w-full border-collapse text-left font-mono text-[12px]">
          <thead>
            <tr className="border-b bg-paper-2 rule">
              <th className="stamp px-3.5 py-2.5 text-ink-2">Wedge</th>
              {columns.map((s) => (
                <th key={s} className="stamp px-3.5 py-2.5 text-right text-ink-2">
                  {swingWord[s]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {wedges.map((club) => (
              <tr key={club} className="border-b last:border-b-0 rule">
                <td className="px-3.5 py-3 font-semibold text-ink-0">{short(club)}</td>
                {columns.map((s) => {
                  const c = matrix.cells.find((x) => x.club === club && x.swing === s);
                  return (
                    <td key={s} className="px-3.5 py-3 text-right align-top">
                      {c && <MatrixCell c={c} />}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MatrixCell({ c }: { c: WedgeCell }) {
  if (!c.suppressed && c.medianCarryYd !== null) {
    return (
      <>
        <div className="font-serif text-[22px] leading-none tabular-nums text-ink-0">
          {c.medianCarryYd.toFixed(0)}
        </div>
        {c.carryP25Yd !== null && c.carryP75Yd !== null && (
          <div className="mt-0.5 text-[10px] tabular-nums text-ink-3">
            {c.carryP25Yd.toFixed(0)}–{c.carryP75Yd.toFixed(0)}
          </div>
        )}
      </>
    );
  }
  const gate =
    c.source === "stock" ? MIN_SHOTS_TO_DISPLAY : WEDGE_MATRIX_THRESHOLDS.minShotsPerCell;
  return c.n > 0 ? (
    <span className="text-[11px] tabular-nums text-ink-3">
      — ({c.active}/{gate})
    </span>
  ) : (
    <span className="text-ink-3">—</span>
  );
}

/* ── what's in the bag ────────────────────────────────────────────────────── */

function WhatsInTheBag({
  clubs,
  coverage,
  bag,
}: {
  clubs: BagClub[];
  coverage: BagCoverage | null;
  bag: ClubProfile[];
}) {
  const shotsFor = new Map(bag.map((p) => [p.club, p]));
  const builds = [
    ...clubs
      .filter((c) => c.shaft || c.grip)
      .reduce((acc, c) => {
        const build = [c.shaft, c.grip].filter(Boolean).join(" · ");
        acc.set(build, [...(acc.get(build) ?? []), short(c.club)]);
        return acc;
      }, new Map<string, string[]>()),
  ].map(([build, names]) => ({
    build,
    clubs: names.length > 2 ? `${names[0]}–${names[names.length - 1]}` : names.join(", "),
  }));

  return (
    <section className="rule-broadsheet mt-12">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="kicker">Equipment</p>
          <h2 className="section-title mt-1">What&rsquo;s in the bag</h2>
        </div>
        {coverage && (
          <span className="stamp text-ink-2">
            {coverage.owned} owned · {coverage.neverRecorded.length} unmeasured
          </span>
        )}
      </div>

      <div className="card mt-5 w-full max-w-full overflow-x-auto pan-x">
        <table className="w-full border-collapse font-mono text-[11px] sm:min-w-[560px] sm:text-[12px]">
          <thead>
            <tr className="border-b bg-paper-2 text-left rule">
              <th className="stamp px-2.5 py-2.5 text-ink-2 sm:px-4">Club</th>
              <th className="stamp px-2 py-2.5 text-right text-ink-2 sm:px-4">Loft</th>
              <th className="stamp px-2.5 py-2.5 text-ink-2 sm:px-4">Head</th>
              <th className="stamp hidden px-4 py-2.5 text-ink-2 sm:table-cell">Shaft</th>
              <th className="stamp hidden px-4 py-2.5 text-ink-2 sm:table-cell">Grip</th>
              <th className="stamp px-2.5 py-2.5 text-right text-ink-2 sm:px-4">Shots</th>
            </tr>
          </thead>
          <tbody>
            {clubs.map((c) => {
              const p = shotsFor.get(c.club);
              const never = !p || p.n === 0;
              return (
                <tr
                  key={c.club}
                  className={`border-b border-[var(--line-soft)] last:border-b-0 ${never ? "text-ink-3" : ""}`}
                >
                  <td
                    className={`px-2.5 py-2.5 font-sans text-[13px] sm:px-4 sm:text-[14px] sm:whitespace-nowrap ${
                      never ? "" : "font-medium text-ink-0"
                    }`}
                  >
                    {c.club}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums sm:px-4">
                    {c.loftDeg ? `${c.loftDeg.value}°` : "—"}
                  </td>
                  <td className="px-2.5 py-2.5 font-sans text-[12px] sm:px-4 sm:text-[13px]">
                    {[c.brand, c.model].filter(Boolean).join(" ") || "—"}
                  </td>
                  <td className="hidden px-4 py-2.5 sm:table-cell">{c.shaft ?? "—"}</td>
                  <td className="hidden px-4 py-2.5 sm:table-cell">{c.grip ?? "—"}</td>
                  <td className="px-2.5 py-2.5 text-right tabular-nums whitespace-nowrap sm:px-4">
                    {never ? (
                      <span className="stamp text-accent-ink">none</span>
                    ) : (
                      <>
                        <strong className="text-ink-0">{p.active}</strong>
                        {p.n !== p.active && <span className="text-ink-3">/{p.n}</span>}
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {builds.length > 0 && (
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 font-mono text-[11px] text-ink-2">
          {builds.map((b) => (
            <div key={b.build} className="flex gap-2">
              <dt className="font-semibold text-ink-0">{b.clubs}:</dt>
              <dd>{b.build}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

/* ── collapsible caveats & audit ──────────────────────────────────────────── */

function Caveats({
  profiles,
  coverage,
  basis,
  unusable,
  blockWarnings,
}: {
  profiles: ClubProfile[];
  coverage: CoverageGap[];
  basis: DistanceBasis;
  unusable: number;
  blockWarnings: string[];
}) {
  const pooled = profiles.filter((p) => (p.sessionSpreadYd ?? 0) > 10);
  const gaps = coverage.filter((c) => c.field === "smashFactor" || c.field === "clubSpeedMph");
  const rollNote = basis === "total" && unusable > 0;

  return (
    <details className="colophon no-print mt-6 border-t pt-4 rule">
      <summary className="group flex cursor-pointer items-center justify-between gap-3 py-1 text-ink-2 hover:text-ink-0">
        <span className="stamp">
          Data caveats, ball flight &amp; shot audit
          {pooled.length + gaps.length + blockWarnings.length > 0
            ? ` (${pooled.length + gaps.length + blockWarnings.length} notes)`
            : ""}
        </span>
        <span className="colophon-toggle stamp text-ink-3 group-hover:text-accent-ink">
          Inspect
        </span>
      </summary>
      <div
        className="mt-3 space-y-2 border-l-2 pl-4 font-mono text-[11px] leading-5 text-ink-2"
        style={{ borderColor: VERDICT.overlap.color }}
      >
        {rollNote && (
          <p>
            <strong className="text-ink-0">Unmodelled rollouts:</strong> {unusable} shots had
            total equal to carry verbatim and were omitted on the total basis.
          </p>
        )}
        {pooled.map((p) => (
          <p key={p.club}>
            <strong className="text-ink-0">{p.club}:</strong> session medians vary by{" "}
            {yd(p.sessionSpreadYd, 1)} yd across {p.sessions} sessions (includes day-to-day drift).
          </p>
        ))}
        {gaps.map((c) => (
          <p key={c.field}>
            <strong className="text-ink-0">Missing {c.label}:</strong> absent on {c.missing} of{" "}
            {c.total} shots ({c.sessions.map((s) => s.slice(0, 10)).join(", ")}).
          </p>
        ))}
        {blockWarnings.map((w) => (
          <p key={w}>
            <strong className="text-ink-0">wedge-blocks.json:</strong> {w}
          </p>
        ))}
        <div className="flex flex-wrap gap-4 pt-2">
          <a
            href="/ball-flight"
            className="text-ink-0 underline underline-offset-2 hover:text-accent-ink"
          >
            Start line vs. curve report →
          </a>
          <a
            href="/sessions"
            className="text-ink-0 underline underline-offset-2 hover:text-accent-ink"
          >
            Audit excluded shots (/sessions) →
          </a>
        </div>
      </div>
    </details>
  );
}
