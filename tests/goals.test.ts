import { describe, expect, it } from "vitest";
import type { GarminRound, GarminShots } from "../lib/garmin-shots";
import {
  buildGoalProgress,
  daysAfter,
  METRICS,
  parseGoalsFile,
  proposalForLeak,
  proposalForPlan,
  rollGoals,
  type GoalEntry,
  type GoalInputs,
} from "../lib/goals";
import type { Break80, Opportunity } from "../lib/break80";
import { LEAK_TARGETS, type Leak } from "../lib/leaks";
import type { PlayedRound, RoundHistory } from "../lib/round-history";

/* Goals run on record time: statuses derive from the newest capture, never
 * the wall clock, so a test (and `pnpm profile --check`) reads the same on
 * any machine on any day. Malformed entries are a rendered state. */

function played(over: Partial<PlayedRound>): PlayedRound {
  return {
    roundId: "r1",
    date: "2026-08-20",
    courseName: null,
    teeName: null,
    entry: "full",
    holes: 18,
    strokes: 90,
    putts: 34,
    holeStrokes: null,
    holePutts: null,
    fairwayCodes: null,
    penaltyCodes: null,
    ...over,
  };
}

function history(over: Partial<RoundHistory> = {}): RoundHistory {
  return {
    capturedAt: "2026-08-23",
    source: "test",
    handicapIndex: null,
    rounds: [played({})],
    differentials: [],
    ...over,
  };
}

function inputs(over: Partial<GoalInputs> = {}): GoalInputs {
  return {
    roundHistory: history(),
    garminShots: null,
    profiles: [],
    wedgeMatrix: null,
    leaks: [],
    tasks: [],
    recentMonths: 18,
    pars: new Map(),
    linked: new Map(),
    plan: null,
    ...over,
  };
}

const CTX = { weekOf: "2026-08-17", weekEnd: "2026-08-24" };

const goal = (over: Partial<GoalEntry> = {}): GoalEntry => ({
  id: "g1",
  metricId: "gir-last-20",
  target: 9,
  ...over,
});

const file = (weekOf: string, goals: GoalEntry[]) => ({ weeks: [{ weekOf, goals }] });

describe("daysAfter", () => {
  it("does pure UTC calendar arithmetic", () => {
    expect(daysAfter("2026-08-24", 7)).toBe("2026-08-31");
    expect(daysAfter("2026-08-28", 7)).toBe("2026-09-04");
    expect(daysAfter("2026-12-29", 7)).toBe("2027-01-05");
    expect(daysAfter("2024-02-26", 7)).toBe("2024-03-04");
  });
});

describe("parseGoalsFile", () => {
  it("throws only on a shape that cannot be read at all", () => {
    expect(() => parseGoalsFile(null)).toThrow();
    expect(() => parseGoalsFile({ weeks: "no" })).toThrow();
  });

  it("drops malformed weeks and sorts by weekOf", () => {
    const parsed = parseGoalsFile({
      weeks: [
        { weekOf: "2026-09-01", goals: [] },
        { weekOf: "not a date", goals: [] },
        { weekOf: "2026-08-24", goals: [] },
        { badWeek: true },
      ],
    });
    expect(parsed.weeks.map((w) => w.weekOf)).toEqual(["2026-08-24", "2026-09-01"]);
  });
});

describe("buildGoalProgress — record time", () => {
  const gir = (values: number[]) =>
    history({
      rounds: [played({ date: "2026-08-20" })],
      series: {
        girPerRound: values.map((v) => ({ courseName: null, value: v })),
        parSavesPct: [],
      },
    });

  it("a week the record has not outrun stays open when unmet", () => {
    // newest card 2026-08-20; week of 2026-08-18 ends 2026-08-25 → not over.
    const p = buildGoalProgress(file("2026-08-18", [goal()]), inputs({ roundHistory: gir([5]) }));
    expect(p.latest?.over).toBe(false);
    expect(p.latest?.goals[0].status).toBe("open");
  });

  it("a week the record outran goes missed when unmet, achieved when met", () => {
    // newest card 2026-08-20; week of 2026-08-01 ended 2026-08-08 → over.
    const missed = buildGoalProgress(
      file("2026-08-01", [goal()]),
      inputs({ roundHistory: gir([5]) }),
    );
    expect(missed.latest?.goals[0].status).toBe("missed");
    const achieved = buildGoalProgress(
      file("2026-08-01", [goal()]),
      inputs({ roundHistory: gir([9, 10]) }),
    );
    expect(achieved.latest?.goals[0].status).toBe("achieved");
  });

  it("derives status from the record's asOf, never today", () => {
    // Same file, same records → same statuses, whatever day the test runs.
    const a = buildGoalProgress(file("2026-08-18", [goal()]), inputs({ roundHistory: gir([5]) }));
    const b = buildGoalProgress(file("2026-08-18", [goal()]), inputs({ roundHistory: gir([5]) }));
    expect(a).toEqual(b);
    expect(a.asOf).toBe("2026-08-20");
  });

  it("a down-direction metric achieves at or under its target", () => {
    const h = history({
      rounds: Array.from({ length: 3 }, (_, i) =>
        played({
          roundId: `r${i}`,
          date: `2026-08-1${i}`,
          holePutts: Array.from({ length: 18 }, () => 2),
        }),
      ),
    });
    const p = buildGoalProgress(
      file("2026-08-01", [goal({ metricId: "three-putt-share-last-20", target: 10 })]),
      inputs({ roundHistory: h }),
    );
    expect(p.latest?.goals[0].value).toBe(0);
    expect(p.latest?.goals[0].status).toBe("achieved");
  });

  it("renders nonsense as invalid, never a crash", () => {
    const p = buildGoalProgress(
      file("2026-08-01", [
        goal({ metricId: "no-such-metric" }),
        goal({ id: "g2", target: "nine" as unknown as number }),
        goal({ id: "g3", metricId: "usable-shots" }), // needs a club
      ]),
      inputs(),
    );
    expect(p.latest?.goals.map((g) => g.status)).toEqual(["invalid", "invalid", "invalid"]);
    expect(p.latest?.goals[0].label).toContain("unknown metric");
    expect(p.latest?.goals[2].label).toContain("needs a club");
  });

  it("marks an unresolvable leak join as orphaned but still measures", () => {
    const p = buildGoalProgress(
      file("2026-08-18", [goal({ leakId: "long-retired-leak" })]),
      inputs({ roundHistory: gir([5]) }),
    );
    const g = p.latest!.goals[0];
    expect(g.status).toBe("open");
    expect(g.orphaned).toContain("long-retired-leak");
  });

  it("the newest committed week is latest — position, not the clock", () => {
    const p = buildGoalProgress(
      {
        weeks: [
          { weekOf: "2026-08-10", goals: [goal()] },
          { weekOf: "2026-08-18", goals: [goal({ id: "g2" })] },
        ],
      },
      inputs({ roundHistory: gir([5]) }),
    );
    expect(p.latest?.weekOf).toBe("2026-08-18");
  });

  it("with no goals file there are no weeks and no latest", () => {
    const p = buildGoalProgress(null, inputs());
    expect(p.weeks).toEqual([]);
    expect(p.latest).toBeNull();
  });
});

describe("goal proposals agree with the leak targets", () => {
  const leak = (id: string): Leak => ({
    id,
    title: id,
    fact: "",
    cost: "",
    move: "",
    retiredWhen: "",
    source: "scorecards",
    costStrokes: null,
    coverage: 0,
    weight: 0,
  });

  it("gir-ceiling proposes the leak's own retire target", () => {
    const p = proposalForLeak(leak("gir-ceiling"));
    expect(p).toMatchObject({ metricId: "gir-last-20", target: LEAK_TARGETS.girPerRound });
  });

  it("putting-giveback proposes the three-putt retire line as a share", () => {
    const p = proposalForLeak(leak("putting-giveback"));
    expect(p).toMatchObject({
      metricId: "three-putt-share-last-20",
      target: 100 / LEAK_TARGETS.threePuttHoles,
    });
  });

  it("every proposed metric exists in the registry", () => {
    for (const id of ["gir-ceiling", "putting-giveback", "thin-sample", "short-game", "tee-unmeasured"]) {
      const p = proposalForLeak(leak(id));
      expect(p).not.toBeNull();
      expect(METRICS[p!.metricId]).toBeDefined();
    }
  });
});

describe("METRICS — the watch metrics", () => {
  const round = (id: string, flags: string[] = [], shotCount = 1): GarminRound => ({
    scorecardId: id,
    date: "2026-08-22",
    roundType: flags.includes("simulation") ? "SIMULATION" : "ALL",
    courseName: null,
    teeBox: null,
    teeBoxRating: null,
    teeBoxSlope: null,
    holesRecorded: 18,
    strokes: null,
    shotCount,
    holes: [],
    flags,
  });
  const g: GarminShots = {
    capturedAt: "2026-08-23",
    source: "test",
    rounds: [round("1"), round("2"), round("3", ["simulation"], 0)],
    stats: null,
  };

  it("counts shot-bearing rounds, not sim scorecards", () => {
    expect(METRICS["shot-bearing-rounds"].compute(inputs({ garminShots: g }), null, CTX).value).toBe(2);
  });

  it("uses the watch asOf when it is newer than the cards'", () => {
    const p = buildGoalProgress(
      file("2026-08-18", [goal()]),
      inputs({ roundHistory: history(), garminShots: g }),
    );
    expect(p.asOf).toBe("2026-08-22");
  });
});

/* The next-round metrics score EVERY full card in the span the targets
 * stand for, need par through a link, and report the newest round. A set
 * replaced before any round could score it is "unplayed" — neither achieved
 * nor missed. Proposals come from the plan and are never range-data goals. */

describe("METRICS — the next round", () => {
  const pars = "444344534443544344".split("").map(Number);
  const card = (roundId: string, date: string, strokes: number[], putts: number[]): PlayedRound =>
    played({ roundId, date, holeStrokes: strokes, holePutts: putts, strokes: strokes.reduce((a, b) => a + b, 0) });
  // 4 doubles (holes 1–4 at +2), 3 three-putts, arithmetic GIR on holes 5–7.
  const strokes = pars.map((p, i) => (i < 4 ? p + 2 : i < 7 ? p : p + 1));
  const putts = pars.map((_, i) => (i < 3 ? 3 : 2));
  const week = { weekOf: "2026-09-21", weekEnd: "2026-09-28" };
  const withPar = (rounds: PlayedRound[]) =>
    inputs({
      roundHistory: history({ rounds }),
      pars: new Map(rounds.map((r) => [r.roundId, { pars, scorecardId: "s" }])),
    });

  it("is null until a round lands in the week", () => {
    const inp = withPar([card("r0", "2026-09-15", strokes, putts)]);
    expect(METRICS["next-round-doubles"].compute(inp, null, week).value).toBeNull();
  });

  it("scores every round in the span and reports the newest", () => {
    const inp = withPar([
      card("r1", "2026-09-22", strokes, putts),
      card("r2", "2026-09-26", pars.map((p) => p), putts),
    ]);
    expect(METRICS["next-round-doubles"].perRound!(inp, week).map((r) => [r.roundId, r.value])).toEqual([
      ["r1", 4],
      ["r2", 0],
    ]);
    expect(METRICS["next-round-doubles"].compute(inp, null, week).value).toBe(0);
    expect(METRICS["next-round-three-putts"].compute(inp, null, week).value).toBe(3);
    const first = withPar([card("r1", "2026-09-22", strokes, putts)]);
    expect(METRICS["next-round-gir"].compute(first, null, week).value).toBe(3);
  });

  it("skips a round without par for the par metrics but not for putts", () => {
    const rounds = [card("r1", "2026-09-22", strokes, putts)];
    const inp = inputs({ roundHistory: history({ rounds }) });
    expect(METRICS["next-round-doubles"].compute(inp, null, week).value).toBeNull();
    expect(METRICS["next-round-three-putts"].compute(inp, null, week).value).toBe(3);
  });

  const doubles = (target: number) => goal({ id: `d${target}`, metricId: "next-round-doubles", target });

  it("keeps a target standing past seven days and scores each later round", () => {
    // Set 09-21; rounds on 09-22 (4 doubles), 10-05 (4) and 12-17 (0).
    const inp = withPar([
      card("r1", "2026-09-22", strokes, putts),
      card("r2", "2026-10-05", strokes, putts),
      card("r3", "2026-12-17", pars, putts),
    ]);
    const p = buildGoalProgress(file("2026-09-21", [doubles(2)]), inp);
    const g = p.latest!.goals[0];
    expect(g.rounds.map((r) => [r.date, r.value, r.met])).toEqual([
      ["2026-09-22", 4, false],
      ["2026-10-05", 4, false],
      ["2026-12-17", 0, true],
    ]);
    expect(g.status).toBe("achieved");
    expect(g.value).toBe(0);
  });

  it("is open with no round yet, and unplayed once a newer set replaced it", () => {
    const inp = withPar([card("r9", "2026-10-05", strokes, putts)]);
    const two = {
      weeks: [
        { weekOf: "2026-09-01", goals: [doubles(2)] },
        { weekOf: "2026-09-08", goals: [doubles(3)] },
        { weekOf: "2026-10-06", goals: [doubles(4)] },
      ],
    };
    const p = buildGoalProgress(two, inp);
    // 09-01..09-08: no round → unplayed. 09-08..10-06: the 10-05 round, 4 > 3.
    expect(p.weeks.map((w) => w.goals[0].status)).toEqual(["unplayed", "missed", "open"]);
    expect(p.weeks.map((w) => w.supersededOn)).toEqual(["2026-09-08", "2026-10-06", null]);
  });

  it("achieves and misses on the newest round's own number", () => {
    const inp = withPar([card("r1", "2026-09-22", strokes, putts)]);
    const p = buildGoalProgress(
      file("2026-09-21", [
        goal({ id: "a", metricId: "next-round-doubles", target: 4 }),
        goal({ id: "b", metricId: "next-round-gir", target: 6 }),
      ]),
      inp,
    );
    expect(p.latest!.goals.map((g) => g.status)).toEqual(["achieved", "missed"]);
  });
});

describe("proposalForPlan", () => {
  const opp = (id: Opportunity["id"], strokes: number | null, over: Partial<Opportunity> = {}): Opportunity => ({
    id,
    label: id,
    direction: "up",
    yours: { value: 15, n: 33, unit: "%", source: "t", definition: "d" },
    bench13: { id: "b13", metric: "m", band: "15", value: 35, unit: "%", definition: "d", population: "p", source: "https://x", sourceTitle: "t", checked: "2026-09-29", verified: true, confidence: "medium" },
    bench5: { id: "b5", metric: "m", band: "5", value: 47, unit: "%", definition: "d", population: "p", source: "https://x", sourceTitle: "t", checked: "2026-09-29", verified: true, confidence: "medium" },
    strokes,
    formula: "f",
    confidence: "medium",
    move: { course: "c", practice: "p" },
    retiredWhen: "r",
    ...over,
  });
  const plan: Break80 = {
    target: { score: 79, indexApprox: 6.5, differentialAt: [], breakShare: null },
    yours: { index: 13.1, girLast20: 5.1, parSavesLast20: 14, threePuttPct: 9.2, threePuttsPerRound: 1.65, watchRounds: 5, linkedRounds: 5 },
    ledger: [opp("short-game", 4.1), opp("approach", 2.1, { bench13: { ...opp("approach", 0).bench13!, value: 5.3 } }), opp("putting", 0.6), opp("tee", 0.5), opp("doubles", null)],
    ledgerTotal: 7.3,
    indexGap: 6.6,
    rules: [],
    trend: { gir: [], parSaves: [], threePutt: [] },
    coverage: { holes: 90, pinSnapped: 28 },
  };

  it("proposes the two biggest priced areas as next-round targets, then doubles", () => {
    const p = proposalForPlan(plan);
    expect(p.map((x) => x.metricId)).toEqual(["next-round-up-and-downs", "next-round-gir", "next-round-doubles"]);
    // 33 chances over 5 rounds × 35% → 3 up-and-downs; 13-band GIR 5.3 → 5 greens; doubles ≤ 2.
    expect(p.map((x) => x.target)).toEqual([3, 5, 2]);
  });

  it("never proposes a range-data goal, and every metric exists", () => {
    for (const x of proposalForPlan(plan)) {
      expect(METRICS[x.metricId]).toBeDefined();
      expect(["usable-shots", "measured-wedge-cells"]).not.toContain(x.metricId);
    }
  });

  /* rollGoals: the engine opens a new set only after a round has scored the
   * standing one AND the plan's metrics or targets have moved. */
  describe("rollGoals", () => {
    const pars = "444344534443544344".split("").map(Number);
    const round = played({ roundId: "r1", date: "2026-10-05", holeStrokes: pars, holePutts: pars.map(() => 2) });
    const progress = (weekOf: string, goals: GoalEntry[]) =>
      buildGoalProgress(
        file(weekOf, goals),
        inputs({
          roundHistory: history({ rounds: [round] }),
          pars: new Map([["r1", { pars, scorecardId: "s" }]]),
          plan,
        }),
      );
    const set = (doublesTarget: number) => [
      goal({ id: "a", metricId: "next-round-up-and-downs", target: 3 }),
      goal({ id: "b", metricId: "next-round-gir", target: 5 }),
      goal({ id: "c", metricId: "next-round-doubles", target: doublesTarget }),
    ];

    it("leaves a set standing while the plan proposes the same targets", () => {
      expect(rollGoals(progress("2026-09-29", set(2)), plan)).toBeNull();
    });

    it("opens a new set the day after the newest capture once a scored round moved the targets", () => {
      const next = rollGoals(progress("2026-09-29", set(3)), plan);
      expect(next?.weekOf).toBe("2026-10-06");
      expect(next?.setBy).toBe("engine");
      expect(next?.goals.map((g) => [g.metricId, g.target])).toEqual([
        ["next-round-up-and-downs", 3],
        ["next-round-gir", 5],
        ["next-round-doubles", 2],
      ]);
    });

    it("never replaces a set no round has scored yet", () => {
      // Set the day after the only round: nothing in its span.
      expect(rollGoals(progress("2026-10-06", set(3)), plan)).toBeNull();
    });

    it("carries the plan's current wording on the standing set", () => {
      const g = progress("2026-09-29", set(2)).latest!.goals[2];
      expect(g.liveNote).toMatch(/second dropped stroke/);
    });
  });
});
