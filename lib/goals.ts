/* Weekly goals: the one asserted intent file, measured by the record.
 *
 * lib/tasks.ts refuses hand-written goals for a good reason — a static list
 * goes on claiming things the data has disproved. This file is the narrow
 * exception that keeps the rule: data/goals.json asserts only INTENT ("this
 * week I am working on X toward Y"), which no ledger can know, and everything
 * about how the week is going is derived from the record through the metric
 * registry below. The engine proposes (scripts/propose-goals.ts, from the
 * plan's ledger — the next round's doubles, greens, up-and-downs; never a
 * range-data goal, since 2026-09-29); the human commits — the round-links
 * pattern applied to intent.
 *
 * Time is record time, never wall time. A goal week is measured against the
 * newest capture (`asOf`), so `pnpm profile --check` reads the same on any
 * machine on any day: a week is "open" until the record outruns it, then
 * "achieved" or "missed" by what the record says — a status that can only
 * change when a capture lands, which is the point.
 *
 * Malformed or orphaned entries render as their own state and never crash a
 * page: the file is hand-edited, and absence-of-sense is a state too.
 */

import { approachBands } from "./approach";
import { doublesPerRound, holeViews, troublesomeTees, upAndDowns, type Break80 } from "./break80";
import { asOfGarmin, GARMIN_THRESHOLDS, shotRounds, type GarminShots } from "./garmin-shots";
import { LEAK_TARGETS, type Leak } from "./leaks";
import { parsFor, type ParIndex } from "./pars";
import {
  asOf,
  eighteenHole,
  lastNDistinct,
  mean,
  since,
  type PlayedRound,
  type RoundHistory,
} from "./round-history";
import { MIN_SHOTS_TO_DISPLAY, type ClubProfile } from "./stats";
import { isKnownTaskId, type Task } from "./tasks";
import { WEDGE_MATRIX_THRESHOLDS, type WedgeMatrix } from "./wedge-matrix";

/* ── the asserted file ────────────────────────────────────────────────────── */

export interface GoalEntry {
  id: string;
  /** Which metric measures the week — a key of METRICS. */
  metricId: string;
  /** The number to reach (direction comes from the metric). */
  target: number;
  /** For club-scoped metrics (usable-shots): which club. */
  club?: string;
  /** The leak this goal answers, joined for display; optional. */
  leakId?: string;
  /** The task this goal executes, joined for display; optional. */
  taskId?: string;
  note?: string;
}

export interface GoalWeek {
  /** YYYY-MM-DD — the day the week starts; it runs 7 days. */
  weekOf: string;
  goals: GoalEntry[];
}

export interface GoalsFile {
  weeks: GoalWeek[];
}

/** Validate an unknown parse into a GoalsFile. Throws on a shape that cannot
 *  be read at all (not JSON-object-shaped); entry-level nonsense survives to
 *  render as `invalid` — a hand-edited file's typo is a state, not a crash. */
export function parseGoalsFile(raw: unknown): GoalsFile {
  if (typeof raw !== "object" || raw === null || !Array.isArray((raw as GoalsFile).weeks)) {
    throw new Error("goals.json must be an object with a weeks array");
  }
  const weeks = (raw as { weeks: unknown[] }).weeks
    .filter((w): w is GoalWeek => {
      const week = w as GoalWeek;
      return (
        typeof week === "object" &&
        week !== null &&
        typeof week.weekOf === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(week.weekOf) &&
        Array.isArray(week.goals)
      );
    })
    .sort((a, b) => a.weekOf.localeCompare(b.weekOf));
  return { weeks };
}

/* ── the metric registry ──────────────────────────────────────────────────── */

export interface GoalInputs {
  roundHistory: RoundHistory | null;
  garminShots: GarminShots | null;
  profiles: ClubProfile[];
  wedgeMatrix: WedgeMatrix | null;
  leaks: Leak[];
  tasks: Task[];
  /** The recent window every claim on the site uses — passed in, because
   *  importing profile.ts here would cycle (profile.ts carries goals). */
  recentMonths: number;
  /** Par per Grint round, known only through the confirmed links. */
  pars: ParIndex;
  /** Garmin scorecardId → the Grint card, confirmed links only. */
  linked: Map<string, PlayedRound>;
  /** The plan the week is drawn from; null when the caller has none. */
  plan: Break80 | null;
}

/** The span a goal is measured over. A next-round goal stands from the day
 *  its targets were set until the next set replaces it (`weekEnd` is then
 *  the next set's weekOf, or OPEN_END for the standing set); every other
 *  metric keeps the seven-day week. */
export interface MetricContext {
  weekOf: string;
  /** First day the span no longer contains. */
  weekEnd: string;
}

/** The far end of a set nothing has replaced yet. */
export const OPEN_END = "9999-12-31";

export interface MetricValue {
  value: number | null;
  /** Sample behind the value — rounds, holes, shots, cells. */
  n: number;
  unit: string;
}

/** One round's own number against a standing target. */
export interface RoundResult {
  roundId: string;
  date: string;
  courseName: string | null;
  value: number;
  /** Sample behind the value — holes, chances, tee shots. */
  n: number;
  unit: string;
}

interface MetricDef {
  label: string;
  unit: string;
  /** Which way is better — the side of `target` that means achieved. */
  direction: "up" | "down";
  /** True when the metric needs a `club` on the goal entry. */
  needsClub?: boolean;
  /** True for a metric read off rounds: null until one lands, and a set
   *  replaced before any round could score it is "unplayed", not "missed". */
  nextRound?: boolean;
  /** Next-round metrics only: every round in the span it can score, oldest
   *  first. `compute` reports the newest of these. */
  perRound?: (inp: GoalInputs, ctx: MetricContext) => RoundResult[];
  compute: (inp: GoalInputs, club: string | null, ctx: MetricContext) => MetricValue;
}

const LAST_N = 20;

/* ── the rounds a target is scored on ─────────────────────────────────────
 *
 * Until 2026-12-21 a next-round goal read only the FIRST card inside a
 * seven-day week, so the targets set on 2026-09-29 were judged once, by the
 * 10-05 round, and every round after it scored nothing — the scorecard went
 * stale the day it was judged. Now the targets stand until replaced and
 * every full 18-hole card in the span is scored on its own number; the
 * goal's status is the newest round's. Each metric says what else it needs:
 * par (through a link), putts (a full card), or the watch (a linked
 * shot-bearing round). A round that lacks it is not scored — it is absent
 * from the list, never a miss. */

interface NextRound {
  card: PlayedRound;
  pars: number[] | null;
  /** The watch's hole views for this card, when it is linked and heard. */
  views: ReturnType<typeof holeViews>;
}

function roundsInSpan(inp: GoalInputs, ctx: MetricContext, need: "par" | "putts" | "watch"): NextRound[] {
  if (!inp.roundHistory) return [];
  const inSpan = inp.roundHistory.rounds
    .filter((r) => r.date >= ctx.weekOf && r.date < ctx.weekEnd && r.entry === "full" && r.holes === 18)
    .sort((a, b) => a.date.localeCompare(b.date) || a.roundId.localeCompare(b.roundId));
  const out: NextRound[] = [];
  for (const card of inSpan) {
    const pars = parsFor(inp.pars, card);
    let views: ReturnType<typeof holeViews> = [];
    if (inp.garminShots) {
      const scorecardId = [...inp.linked].find(([, r]) => r.roundId === card.roundId)?.[0] ?? null;
      const gr = scorecardId ? inp.garminShots.rounds.find((r) => r.scorecardId === scorecardId) : null;
      if (gr && gr.shotCount > 0) {
        views = holeViews({ ...inp.garminShots, rounds: [gr] }, inp.linked);
      }
    }
    if (need === "par" && (pars === null || card.holeStrokes === null)) continue;
    if (need === "putts" && card.holePutts === null) continue;
    if (need === "watch" && views.length === 0) continue;
    out.push({ card, pars, views });
  }
  return out;
}

/** A metric scored round by round. `score` returns null for a round it
 *  cannot read (a par metric on a card without putts, say). */
function roundMetric(
  def: Pick<MetricDef, "label" | "unit" | "direction">,
  need: "par" | "putts" | "watch",
  sampleUnit: string,
  score: (r: NextRound) => { value: number; n: number } | null,
): MetricDef {
  const perRound = (inp: GoalInputs, ctx: MetricContext): RoundResult[] =>
    roundsInSpan(inp, ctx, need).flatMap((r) => {
      const v = score(r);
      return v === null
        ? []
        : [{ roundId: r.card.roundId, date: r.card.date, courseName: r.card.courseName, ...v, unit: sampleUnit }];
    });
  return {
    ...def,
    nextRound: true,
    perRound,
    compute: (inp, _club, ctx) => {
      const rounds = perRound(inp, ctx);
      const newest = rounds[rounds.length - 1];
      return newest
        ? { value: newest.value, n: newest.n, unit: sampleUnit }
        : { value: null, n: 0, unit: sampleUnit };
    },
  };
}

export const METRICS: Record<string, MetricDef> = {
  "gir-last-20": {
    label: `greens in regulation, last ${LAST_N} charted rounds`,
    unit: "greens/round",
    direction: "up",
    compute: ({ roundHistory }) => {
      const pts = roundHistory?.series?.girPerRound ?? [];
      const tail = pts.slice(-LAST_N).map((p) => p.value);
      return { value: mean(tail), n: tail.length, unit: "rounds" };
    },
  },
  "par3-hit-last-20": {
    label: `par-3 greens hit, last ${LAST_N} charted rounds`,
    unit: "%",
    direction: "up",
    compute: ({ roundHistory }) => {
      const pts = roundHistory?.series?.par3HitPct ?? [];
      const tail = pts.slice(-LAST_N).map((p) => p.value);
      return { value: mean(tail), n: tail.length, unit: "rounds" };
    },
  },
  "three-putt-share-last-20": {
    label: `holes three-putted, last ${LAST_N} putted rounds`,
    unit: "%",
    direction: "down",
    compute: ({ roundHistory }) => {
      if (!roundHistory) return { value: null, n: 0, unit: "holes" };
      const withPutts = eighteenHole(roundHistory).filter((r) => r.holePutts !== null);
      let holes = 0;
      let three = 0;
      for (const r of lastNDistinct(withPutts, LAST_N)) {
        for (const p of r.holePutts ?? []) {
          if (p === null) continue;
          holes += 1;
          if (p >= 3) three += 1;
        }
      }
      return { value: holes ? (three / holes) * 100 : null, n: holes, unit: "holes" };
    },
  },
  "rounds-in-window": {
    label: "rounds posted in the recent window",
    unit: "rounds",
    direction: "up",
    compute: ({ roundHistory, recentMonths }) => {
      if (!roundHistory) return { value: null, n: 0, unit: "rounds" };
      const newest = asOf(roundHistory.rounds);
      const n = newest ? since(roundHistory.rounds, recentMonths, newest).length : 0;
      return { value: n, n, unit: "rounds" };
    },
  },
  "shot-bearing-rounds": {
    label: `rounds the watch has heard (findings switch on at ${GARMIN_THRESHOLDS.minShotRounds})`,
    unit: "rounds",
    direction: "up",
    compute: ({ garminShots }) => {
      const n = garminShots ? shotRounds(garminShots).length : 0;
      return { value: garminShots ? n : null, n, unit: "rounds" };
    },
  },
  "inside-150-green-rate": {
    label: "approaches inside 150 yd finding the green, on the course",
    unit: "%",
    direction: "up",
    compute: ({ garminShots }) => {
      const inside = approachBands(garminShots)?.course.inside150;
      return {
        value: inside?.greenHitPct ?? null,
        n: inside?.attempts ?? 0,
        unit: "approaches",
      };
    },
  },
  "usable-shots": {
    label: "usable shots on file with the club",
    unit: "shots",
    direction: "up",
    needsClub: true,
    compute: ({ profiles }, club) => {
      if (club === null) return { value: null, n: 0, unit: "shots" };
      const p = profiles.find((x) => x.club === club);
      return { value: p?.n ?? 0, n: p?.n ?? 0, unit: "shots" };
    },
  },
  "next-round-doubles": roundMetric(
    { label: "doubles or worse, newest round since the targets were set", unit: "holes", direction: "down" },
    "par",
    "holes",
    (r) => {
      const pars = r.pars as number[];
      let doubles = 0;
      let holes = 0;
      (r.card.holeStrokes as (number | null)[]).forEach((s, i) => {
        if (s === null) return;
        holes++;
        if (s - pars[i] >= 2) doubles++;
      });
      return { value: doubles, n: holes };
    },
  ),
  "next-round-gir": roundMetric(
    { label: "greens in regulation, newest round since the targets were set", unit: "greens", direction: "up" },
    "par",
    "holes",
    (r) => {
      // Arithmetic GIR: strokes − putts ≤ par − 2. A holed chip counts as a
      // green; the definition is printed with the number.
      if (r.card.holePutts === null) return null;
      const pars = r.pars as number[];
      let gir = 0;
      let holes = 0;
      (r.card.holeStrokes as (number | null)[]).forEach((s, i) => {
        const p = (r.card.holePutts as (number | null)[])[i];
        if (s === null || p === null) return;
        holes++;
        if (s - p <= pars[i] - 2) gir++;
      });
      return { value: gir, n: holes };
    },
  ),
  "next-round-three-putts": roundMetric(
    { label: "three-putts, newest round since the targets were set", unit: "holes", direction: "down" },
    "putts",
    "holes",
    (r) => {
      let three = 0;
      let holes = 0;
      for (const p of r.card.holePutts as (number | null)[]) {
        if (p === null) continue;
        holes++;
        if (p >= 3) three++;
      }
      return { value: three, n: holes };
    },
  ),
  "next-round-up-and-downs": roundMetric(
    { label: "up-and-downs, newest watch round since the targets were set", unit: "holes", direction: "up" },
    "watch",
    "chances",
    (r) => {
      const ud = upAndDowns(r.views);
      return { value: ud.made, n: ud.chances };
    },
  ),
  "next-round-troublesome-tees": roundMetric(
    { label: "troublesome tee balls, newest watch round since the targets were set", unit: "tee shots", direction: "down" },
    "watch",
    "tee shots",
    (r) => {
      const t = troublesomeTees(r.views);
      return { value: t.troublesome, n: t.teeShots };
    },
  ),
  "measured-wedge-cells": {
    label: "partial-wedge cells measured as labeled blocks",
    unit: "cells",
    direction: "up",
    compute: ({ wedgeMatrix }) => {
      if (!wedgeMatrix) return { value: null, n: 0, unit: "cells" };
      const lit = wedgeMatrix.cells.filter(
        (c) =>
          c.source === "blocks" && c.active >= WEDGE_MATRIX_THRESHOLDS.minShotsPerCell,
      ).length;
      return { value: lit, n: wedgeMatrix.cells.length, unit: "cells" };
    },
  },
};

/* ── proposals: a leak or task, translated to its own retire line ─────────── */

export interface GoalProposal {
  metricId: string;
  target: number;
  club?: string;
  leakId?: string;
  taskId?: string;
  why: string;
}

/** The metric + target a leak's own retire line names. The command center
 *  uses this to print "now → target" beside a leak; `pnpm goals:propose`
 *  uses it to draft the week. Null for a leak no metric measures yet. */
export function proposalForLeak(leak: Leak): GoalProposal | null {
  switch (leak.id) {
    case "gir-ceiling":
      return {
        metricId: "gir-last-20",
        target: LEAK_TARGETS.girPerRound,
        leakId: leak.id,
        why: leak.title,
      };
    case "putting-giveback":
      return {
        metricId: "three-putt-share-last-20",
        target: 100 / LEAK_TARGETS.threePuttHoles,
        leakId: leak.id,
        why: leak.title,
      };
    case "thin-sample":
      return {
        metricId: "rounds-in-window",
        target: LEAK_TARGETS.sustainRounds,
        leakId: leak.id,
        why: leak.title,
      };
    case "short-game":
      return {
        metricId: "shot-bearing-rounds",
        target: GARMIN_THRESHOLDS.minShotRounds,
        leakId: leak.id,
        why: leak.title,
      };
    case "tee-unmeasured":
      return {
        metricId: "usable-shots",
        club: "Driver",
        target: MIN_SHOTS_TO_DISPLAY,
        leakId: leak.id,
        why: leak.title,
      };
    default:
      return null;
  }
}

/** The top open task, translated the same way. Range-measurement tasks map
 *  to usable-shots on their club; wedge blocks to measured cells; putting
 *  tasks to the three-putt share. A task with no metric yet returns null
 *  rather than a guessed number. */
export function proposalForTask(task: Task, measuredWedgeCells: number): GoalProposal | null {
  const club = (prefix: string) =>
    task.id.startsWith(prefix) ? task.id.slice(prefix.length) : null;
  const unrecorded = club("unrecorded-") ?? club("coverage-");
  if (unrecorded !== null) {
    return {
      metricId: "usable-shots",
      club: unrecorded,
      target: MIN_SHOTS_TO_DISPLAY,
      taskId: task.id,
      why: task.title,
    };
  }
  if (task.id === "wedge-matrix-empty" || task.id.startsWith("wedge-cell-")) {
    return {
      metricId: "measured-wedge-cells",
      target: measuredWedgeCells + 1,
      taskId: task.id,
      why: task.title,
    };
  }
  if (task.id === "three-putts" || task.id === "recent-putting") {
    return {
      metricId: "three-putt-share-last-20",
      target: 100 / LEAK_TARGETS.threePuttHoles,
      taskId: task.id,
      why: task.title,
    };
  }
  return null;
}

/* ── proposals from the plan ──────────────────────────────────────────────── */

/** The week the plan proposes: the two biggest priced areas as next-round
 *  targets, then the doubles line. Never a range-data goal — a club
 *  measured at a monitor is a number on the bag page, not a stroke. */
export function proposalForPlan(plan: Break80): GoalProposal[] {
  const out: GoalProposal[] = [];
  const priced = plan.ledger.filter((o) => o.id !== "doubles" && o.strokes !== null).slice(0, 2);
  for (const o of priced) {
    switch (o.id) {
      case "short-game": {
        const chances = plan.ledger.find((x) => x.id === "short-game")?.yours.n ?? 0;
        const perRound = plan.yours.linkedRounds ? chances / plan.yours.linkedRounds : 6;
        const rate = (o.bench13?.value ?? 35) / 100;
        out.push({
          metricId: "next-round-up-and-downs",
          target: Math.max(1, Math.ceil(perRound * rate)),
          why: `${o.label}: you get up and down ${o.yours.value ?? "—"}% of the time, a 13 index ${o.bench13?.value ?? "—"}%. ${o.move.course}`,
        });
        break;
      }
      case "approach":
        out.push({
          metricId: "next-round-gir",
          target: Math.round(o.bench13?.value ?? 5),
          why: `${o.label}: ${o.yours.value ?? "—"} greens a round, a 13 index ${o.bench13?.value ?? "—"}. ${o.move.course}`,
        });
        break;
      case "putting":
        out.push({
          metricId: "next-round-three-putts",
          target: 1,
          why: `${o.label}: ${o.yours.value ?? "—"}% of holes three-putted, a 5 index ${o.bench5?.value ?? "—"}%. ${o.move.course}`,
        });
        break;
      case "tee":
        out.push({
          metricId: "next-round-troublesome-tees",
          target: Math.round(o.bench5?.value ?? 2),
          why: `${o.label}: ${o.yours.value ?? "—"} a round, a 70s scorer ${o.bench5?.value ?? "—"}. ${o.move.course}`,
        });
        break;
      default:
        break;
    }
  }
  const dbl = plan.ledger.find((o) => o.id === "doubles");
  out.push({
    metricId: "next-round-doubles",
    target: 2,
    why: `${dbl?.label ?? "Doubles or worse"}: ${dbl?.yours.value ?? "—"} a round, a 5 index ${dbl?.bench5?.value ?? "—"}. Bogey is fine; the second dropped stroke is the one to refuse.`,
  });
  return out;
}

/* ── rolling the targets ──────────────────────────────────────────────────
 *
 * Until 2026-12-21 a new set existed only when a person pasted one, and
 * nobody did for twelve weeks. Now `pnpm refresh` rolls them: once at least
 * one round has been scored against the standing set, and the plan's
 * proposal no longer names the same metrics and targets, the engine opens a
 * new set dated the day after the newest capture — record time, so the same
 * record rolls the same way on any machine. A set no round has scored yet is
 * never replaced, which is what keeps a hand-written set standing until it
 * has been played. The file stays hand-editable; the engine only appends. */

export function rollGoals(
  progress: GoalsProgress,
  plan: Break80 | null,
): (GoalWeek & { setBy: "engine" }) | null {
  if (!plan || progress.asOf === null) return null;
  const proposals = proposalForPlan(plan);
  if (proposals.length === 0) return null;
  const latest = progress.latest;
  const weekOf = daysAfter(progress.asOf, 1);
  if (latest) {
    if (weekOf <= latest.weekOf) return null;
    if (!latest.goals.some((g) => g.rounds.length > 0)) return null;
    const key = (m: string, t: number) => `${m}:${t}`;
    const standing = latest.goals.map((g) => key(g.goal.metricId, g.goal.target)).sort().join("|");
    const proposed = proposals.map((p) => key(p.metricId, p.target)).sort().join("|");
    if (standing === proposed) return null;
  }
  return {
    weekOf,
    setBy: "engine",
    goals: proposals.map((p, i) => {
      const { why, ...goal } = p;
      return { id: `${weekOf}-${i + 1}`, ...goal, note: why };
    }),
  };
}

/* ── progress, in record time ─────────────────────────────────────────────── */

/** `unplayed`: a next-round goal replaced by a newer set before any round
 *  could score it — neither achieved nor missed, and left out of the n/m
 *  tally. A next-round goal with rounds takes the newest round's verdict. */
export type GoalStatus = "achieved" | "open" | "missed" | "unplayed" | "invalid";

export interface GoalProgress {
  goal: GoalEntry;
  status: GoalStatus;
  /** The metric's printable label, or the reason the entry is invalid. */
  label: string;
  unit: string;
  direction: "up" | "down";
  value: number | null;
  /** Sample behind the value, with its own unit. */
  sample: { n: number; unit: string } | null;
  /** Next-round metrics: every round scored against the target since it
   *  was set, oldest first, each with its own verdict. Empty otherwise. */
  rounds: (RoundResult & { met: boolean })[];
  /** Next-round metrics: full 18-hole cards in the span this metric could
   *  not score — no linked watch scorecard for par or shots, or no putts.
   *  Named so a round's absence from `rounds` is never read as a miss. */
  unscored: { roundId: string; date: string; courseName: string | null }[];
  /** The plan's current wording for this target — today's numbers, where
   *  `goal.note` froze the numbers of the day it was written. Set only on
   *  the standing set, and only when the plan still proposes the metric. */
  liveNote: string | null;
  /** Set when leakId/taskId no longer resolves — the reference retired or
   *  was renamed; the goal still measures, the join is just gone. */
  orphaned: string | null;
}

export interface WeekProgress {
  weekOf: string;
  /** First day the week no longer contains — weekOf + 7 days. */
  weekEnd: string;
  /** The next set's weekOf — where this set's next-round targets stop
   *  being scored. Null for the standing (newest) set. */
  supersededOn: string | null;
  /** True once the record's asOf has reached weekEnd. */
  over: boolean;
  goals: GoalProgress[];
}

export interface GoalsProgress {
  weeks: WeekProgress[];
  /** The newest committed week — the command center's "this week". Position,
   *  not the clock, decides: the file is append-only by convention. */
  latest: WeekProgress | null;
  /** Newest capture date across the records — the clock goals run on. */
  asOf: string | null;
}

/** date + n days in pure UTC arithmetic — no local timezone anywhere. */
export function daysAfter(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function progressOf(
  goal: GoalEntry,
  inp: GoalInputs,
  over: boolean,
  week: MetricContext,
  supersededOn: string | null,
): GoalProgress {
  const metric = typeof goal.metricId === "string" ? METRICS[goal.metricId] : undefined;
  if (!metric || typeof goal.target !== "number" || (metric.needsClub && !goal.club)) {
    return {
      goal,
      status: "invalid",
      label: !metric
        ? `unknown metric "${String(goal.metricId)}"`
        : typeof goal.target !== "number"
          ? "target is not a number"
          : `metric "${goal.metricId}" needs a club`,
      unit: metric?.unit ?? "",
      direction: metric?.direction ?? "up",
      value: null,
      sample: null,
      rounds: [],
      unscored: [],
      liveNote: null,
      orphaned: null,
    };
  }
  const hits = (v: number) => (metric.direction === "up" ? v >= goal.target : v <= goal.target);
  // A next-round target stands until the next set replaces it.
  const ctx: MetricContext = metric.nextRound
    ? { weekOf: week.weekOf, weekEnd: supersededOn ?? OPEN_END }
    : week;
  const { value, n, unit } = metric.compute(inp, goal.club ?? null, ctx);
  const rounds = (metric.perRound?.(inp, ctx) ?? []).map((r) => ({ ...r, met: hits(r.value) }));
  const scoredIds = new Set(rounds.map((r) => r.roundId));
  const unscored = metric.nextRound
    ? (inp.roundHistory?.rounds ?? [])
        .filter(
          (r) =>
            r.date >= ctx.weekOf &&
            r.date < ctx.weekEnd &&
            r.entry === "full" &&
            r.holes === 18 &&
            !scoredIds.has(r.roundId),
        )
        .sort((a, b) => a.date.localeCompare(b.date) || a.roundId.localeCompare(b.roundId))
        .map((r) => ({ roundId: r.roundId, date: r.date, courseName: r.courseName }))
    : [];
  const met = value !== null && hits(value);
  const status: GoalStatus = metric.nextRound
    ? value === null
      ? supersededOn === null
        ? "open"
        : "unplayed"
      : met
        ? "achieved"
        : "missed"
    : met
      ? "achieved"
      : !over
        ? "open"
        : "missed";
  const liveNote =
    supersededOn === null && metric.nextRound && inp.plan
      ? (proposalForPlan(inp.plan).find((p) => p.metricId === goal.metricId)?.why ?? null)
      : null;
  const orphaned =
    goal.leakId && !inp.leaks.some((l) => l.id === goal.leakId)
      ? `leak "${goal.leakId}" is no longer on the list — retired, or renamed`
      : goal.taskId && !isKnownTaskId(goal.taskId)
        ? `task id "${goal.taskId}" is not one the engine can emit`
        : null;
  return {
    goal,
    status,
    label: metric.label + (goal.club ? ` — ${goal.club}` : ""),
    unit: metric.unit,
    direction: metric.direction,
    value,
    sample: { n, unit },
    rounds,
    unscored,
    liveNote,
    orphaned,
  };
}

export function buildGoalProgress(file: GoalsFile | null, inp: GoalInputs): GoalsProgress {
  const recordAsOf = [
    inp.roundHistory ? asOf(inp.roundHistory.rounds) : null,
    inp.garminShots ? asOfGarmin(inp.garminShots) : null,
  ]
    .filter((d): d is string => d !== null)
    .sort()
    .pop() ?? null;

  const filed = file?.weeks ?? [];
  const weeks = filed.map((w, i): WeekProgress => {
    const weekEnd = daysAfter(w.weekOf, 7);
    const over = recordAsOf !== null && recordAsOf >= weekEnd;
    const supersededOn = filed[i + 1]?.weekOf ?? null;
    return {
      weekOf: w.weekOf,
      weekEnd,
      supersededOn,
      over,
      goals: w.goals.map((g) => progressOf(g, inp, over, { weekOf: w.weekOf, weekEnd }, supersededOn)),
    };
  });

  return {
    weeks,
    latest: weeks.length ? weeks[weeks.length - 1] : null,
    asOf: recordAsOf,
  };
}
