import Link from "next/link";
import type { Benchmark } from "@/lib/benchmarks";
import type { Measured, Opportunity, Rule } from "@/lib/break80";
import { buildSiteData } from "@/lib/site-data";
import { buildSources } from "@/lib/sources";
import type { Task } from "@/lib/tasks";
import { Bullet, GapBar, Mini } from "../charts";
import { Colophon } from "../colophon";
import { GoalRow, goalStatusBadge, goalTarget, goalTitle } from "../goal-row";
import { SectionBar } from "../section-bar";
import { ShareButton } from "../share-button";
import { StatTiles, type StatTile } from "../stat-tiles";
import { RangeCard, type RangeBlock } from "./range-card";

export const metadata = {
  title: "Break 80 Playbook",
  description:
    "How this golfer breaks 80: six zero-practice on-course rules, a 60-ball range card, every stroke gap priced against 5–7 index benchmarks, and standing targets scored on every round.",
  openGraph: {
    title: "Break 80 Playbook — Mackenzie",
    description:
      "Six zero-practice on-course rules, a 60-ball range card, and every stroke between your current index and 79 priced against sourced benchmarks.",
  },
};

const fmt = (v: number | null, unit = "") => {
  if (v === null) return "—";
  const n = Number.isInteger(v) ? String(v) : v.toFixed(1);
  return unit === "%" ? `${n}%` : n;
};

const cap = (s: string) => (s.length > 0 ? s.charAt(0).toUpperCase() + s.slice(1) : s);

function splitRule(text: string): { lead: string; rest: string } {
  const idx = text.indexOf(". ");
  if (idx === -1) return { lead: text, rest: "" };
  return { lead: text.slice(0, idx + 1), rest: text.slice(idx + 2) };
}

export default function Plan() {
  const d = buildSiteData();
  const p = d.plan;
  const week = d.goals.latest;
  const pastWeeks = [...d.goals.weeks].reverse();
  const priced = p.ledger.filter((o) => o.strokes !== null && o.strokes > 0);

  const sf = p.target.differentialAt.filter((t) => t.rating >= 70);
  const diffs = sf.map((t) => t.differential);
  const diffBand = diffs.length
    ? `${fmt(Math.min(...diffs))}–${fmt(Math.max(...diffs))}`
    : "—";

  const tiles: StatTile[] = [
    {
      label: "Handicap Gap",
      value: p.yours.index === null ? "—" : `${fmt(p.yours.index)} → ~${p.target.indexApprox}`,
      note: p.indexGap === null ? undefined : `${fmt(p.indexGap)} strokes/rd to a 5–7 index`,
      accent: true,
      kind: "num",
    },
    {
      label: "Strokes On The Table",
      value: p.ledgerTotal === null ? "—" : `${fmt(p.ledgerTotal)}`,
      note: "across four overlapping areas, ranked by impact",
      kind: "num",
    },
    {
      label: "What A 79 Takes",
      value: diffBand,
      note: sf.length ? `differential across ${sf.length} rated SF tees` : "no rated watch round yet",
      kind: "num",
    },
    {
      label: "5-Index Sub-80 Rate",
      value: p.target.breakShare ? `${fmt(p.target.breakShare.value)}%` : "—",
      note: "roughly two in five rounds",
      kind: "num",
    },
  ];

  /* Build today's actionable 60-ball range card directly from live levers + top task. */
  const rangeBlocks: RangeBlock[] = [];
  if (d.tasks[0]) {
    rangeBlocks.push({
      id: `cal-${d.tasks[0].id}`,
      tag: "Bag Calibration",
      balls: 15,
      title: d.tasks[0].title,
      drill: d.tasks[0].action,
      target: d.tasks[0].doneWhen,
    });
  }
  if (priced[0]) {
    rangeBlocks.push({
      id: `lever-${priced[0].id}`,
      tag: `#1 Lever · −${fmt(priced[0].strokes)} str/rd`,
      balls: 20,
      title: priced[0].label,
      drill: priced[0].move.practice,
      target: cap(priced[0].retiredWhen),
    });
  }
  if (priced[1]) {
    rangeBlocks.push({
      id: `lever-${priced[1].id}`,
      tag: `#2 Lever · −${fmt(priced[1].strokes)} str/rd`,
      balls: 15,
      title: priced[1].label,
      drill: priced[1].move.practice,
      target: cap(priced[1].retiredWhen),
    });
  }
  rangeBlocks.push({
    id: "pressure-finish",
    tag: "First-Tee Pressure",
    balls: 10,
    title: "Play 5 simulated tee-to-green pairs",
    drill:
      "Alternate tee club and approach club every ball — full pre-shot routine, aim middle of green past 140 yd, never hit the same club twice.",
    target: "8 of 10 balls in play or on target",
  });

  const bench5 = (o: Opportunity) => o.bench5?.value ?? null;
  const idxText = p.yours.index !== null ? p.yours.index.toFixed(1) : "here";

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <SectionBar
        tabs={[
          { href: "#rules", label: "Free Rules", native: true },
          { href: "#range", label: "Range Card", native: true },
          { href: "#levers", label: "Stroke Levers", native: true },
          { href: "#trends", label: "Trends", native: true },
          { href: "#week", label: "Scorecard", native: true },
        ]}
        dateline={`As of ${d.goals.asOf ?? "—"} · ${p.yours.watchRounds} watch rounds`}
        right={
          <ShareButton
            path="/plan"
            title="Break 80 Playbook — Mackenzie"
            text={`Six zero-practice on-course rules and the exact stroke breakdown from ${idxText} to 79.`}
            label="Share Playbook"
            showPrint
          />
        }
      />

      {/* ── HERO ──────────────────────────────────────────────────────────── */}
      <section>
        <p className="kicker">The Playbook</p>
        <h1 className="display-poster mt-2 text-ink-0">Break 80.</h1>
        <p className="deck mt-4 max-w-2xl">
          The difference between a 13 and a 5–7 index is greens hit and up-and-downs —
          not driving distance. Here are the free decisions to take to the first tee,
          a 60-ball range card, and every stroke priced against sourced benchmarks.
        </p>

        <div className="slab-ink mt-6 p-1">
          <StatTiles
            variant="slab"
            tiles={tiles}
            className="grid grid-cols-2 gap-px bg-[var(--slab-rule)] lg:grid-cols-4"
          />
        </div>

        {priced.length > 0 && (
          <div className="card mt-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="stamp text-ink-2">
                Where the strokes are · strokes/round vs 5-index
              </span>
              <span className="font-mono text-[11px] text-ink-3">
                Click any bar to jump to its drill
              </span>
            </div>
            <div className="mt-3">
              <GapBar
                items={priced.map((o) => ({
                  id: o.id,
                  label: o.label,
                  strokes: o.strokes as number,
                }))}
                total={p.ledgerTotal}
                gap={p.indexGap}
                hrefBase="/plan"
              />
            </div>
          </div>
        )}
      </section>

      {/* ── 01: BEFORE YOU TEE OFF (6 FREE DECISIONS) ────────────────────── */}
      <section className="rule-broadsheet mt-12" id="rules">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="kicker">01 / Before You Tee Off</p>
            <h2 className="section-title mt-1">Six decisions that cost zero practice</h2>
          </div>
          <span className="stamp text-ink-3">Course management · backed by your own misses</span>
        </div>

        <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {p.rules.map((r, i) => (
            <RuleCard key={r.id} r={r} rank={i + 1} />
          ))}
        </ol>
      </section>

      {/* ── 02: TODAY'S 45-MIN 60-BALL RANGE CARD ────────────────────────── */}
      <RangeCard blocks={rangeBlocks} />

      {/* ── 03: THE STROKE LEVERS (OPPORTUNITIES) ────────────────────────── */}
      <section className="rule-broadsheet mt-12" id="levers">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="kicker">03 / Priced By Area</p>
            <h2 className="section-title mt-1">Where to earn the strokes</h2>
          </div>
          <span className="stamp text-ink-3">Ranked by strokes/round vs 5-index benchmark</span>
        </div>

        <ol className="mt-6 space-y-5">
          {p.ledger.map((o, i) => (
            <OpportunityCard key={o.id} o={o} rank={i + 1} first={i === 0 && o.strokes !== null} />
          ))}
        </ol>
      </section>

      {/* ── 04: IS IT MOVING (TRENDS) ────────────────────────────────────── */}
      {(p.trend.gir.length > 1 || p.trend.threePutt.length > 1) && (
        <section className="rule-broadsheet mt-12" id="trends">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="kicker">04 / Momentum</p>
              <h2 className="section-title mt-1">Is it moving?</h2>
            </div>
            <span className="stamp text-ink-3">
              Last {p.trend.gir.length} rounds · dashed line = 5-index benchmark
            </span>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            {p.trend.gir.length > 1 && (
              <Mini
                title="Greens in regulation"
                min={0}
                max={12}
                ariaSuffix="over the last 20 rounds"
                pts={p.trend.gir.map((t, i) => ({ y: t.label || String(i + 1), v: t.value, n: 1 }))}
                xLabels={["−19", "now"]}
                refLine={
                  bench5(p.ledger.find((o) => o.id === "approach")!) !== null
                    ? { value: bench5(p.ledger.find((o) => o.id === "approach")!) as number, label: "5-index" }
                    : undefined
                }
              />
            )}
            {p.trend.parSaves.length > 1 && (
              <Mini
                title="Scrambling (par saves)"
                min={0}
                max={60}
                unit="%"
                ariaSuffix="over the last 20 rounds"
                pts={p.trend.parSaves.map((t, i) => ({ y: t.label || String(i + 1), v: t.value, n: 1 }))}
                xLabels={["−19", "now"]}
              />
            )}
            {p.trend.threePutt.length > 1 && (
              <Mini
                title="Three-putt rate"
                min={0}
                max={20}
                unit="%"
                ariaSuffix="over the last 20 cards"
                pts={p.trend.threePutt.map((t) => ({ y: t.label, v: +t.value.toFixed(1), n: 1 }))}
                xLabels={[p.trend.threePutt[0].label, "now"]}
                refLine={
                  bench5(p.ledger.find((o) => o.id === "putting")!) !== null
                    ? { value: bench5(p.ledger.find((o) => o.id === "putting")!) as number, label: "5-index" }
                    : undefined
                }
              />
            )}
          </div>
        </section>
      )}

      {/* ── 05: THIS WEEK'S SCORECARD ─────────────────────────────────────── */}
      <section className="rule-broadsheet mt-12" id="week">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="kicker">05 / Scorecard</p>
            <h2 className="section-title mt-1">
              {week ? `Targets set ${week.weekOf}` : "Targets"}
            </h2>
          </div>
          <span className="stamp text-ink-3">
            Standing targets · every round scored · record through {d.goals.asOf ?? "—"}
          </span>
        </div>
        {week && (
          <p className="mt-3 max-w-3xl text-[13px] leading-5 text-ink-2">
            The targets stand until a new set replaces them, and every round captured since is
            scored on its own number; the badge is the newest round&rsquo;s verdict. Greens and
            doubles need par, which only the watch records, so a round without a linked watch
            scorecard is not scored on them.
          </p>
        )}

        {week === null ? (
          <p className="mt-4 text-[15px] text-ink-2">
            No targets set yet. The next refresh sets them from the plan; see the{" "}
            <Link href="/status" className="text-ink-0 underline underline-offset-2 hover:text-accent-ink">
              Data Desk
            </Link>
            .
          </p>
        ) : (
          <ul className="mt-5 space-y-3">
            {week.goals.map((g) => (
              <GoalRow key={g.goal.id} g={g} />
            ))}
          </ul>
        )}

        {pastWeeks.length > 1 && (
          <details className="colophon mt-5 border-t pt-3 rule">
            <summary className="flex cursor-pointer items-center justify-between py-1 text-ink-2 hover:text-ink-0">
              <span className="stamp">Earlier targets ({pastWeeks.length - 1})</span>
              <span className="colophon-toggle stamp text-ink-3">Show</span>
            </summary>
            <ul className="mt-3 space-y-2 font-mono text-[11px] leading-5">
              {pastWeeks.slice(1).map((w) => (
                <li key={w.weekOf} className="flex flex-wrap gap-x-4">
                  <span className="w-24 shrink-0 font-semibold text-ink-0">{w.weekOf}</span>
                  <span className="text-ink-2">
                    {w.goals
                      .map((g) => `${goalStatusBadge(g.status)}: ${goalTitle(g)} (${goalTarget(g)})`)
                      .join(" · ")}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      {/* ── RANGE BAG-FILL CHECKLIST (COLLAPSIBLE) ───────────────────────── */}
      {d.tasks.length > 0 && (
        <details className="colophon no-print mt-12 border-t-2 pt-4 rule-hard">
          <summary className="group flex cursor-pointer items-center justify-between gap-3 py-1">
            <div>
              <span className="stamp text-ink-3">Monitor Sessions</span>
              <p className="mt-0.5 font-serif text-[26px] leading-tight text-ink-0">
                Build out your yardage card ({d.tasks.length} clubs to measure)
              </p>
            </div>
            <span className="colophon-toggle stamp text-ink-2 group-hover:text-accent-ink">
              Open list
            </span>
          </summary>
          <p className="mt-2 max-w-2xl text-[14px] leading-6 text-ink-2">
            Ordered by the biggest gaps in your{" "}
            <Link href="/bag" className="text-ink-0 underline underline-offset-2 hover:text-accent-ink">
              bag chart
            </Link>{" "}
            — unmeasured clubs first. Best saved for a launch-monitor session.
          </p>
          <ol className="mt-4 space-y-2">
            {d.tasks.map((t, i) => (
              <TaskRow key={t.id} task={t} rank={i + 1} />
            ))}
          </ol>
        </details>
      )}

      {/* ── COLLAPSIBLE COLOPHON ──────────────────────────────────────────── */}
      <Colophon
        sources={buildSources({
          shots: d.shots,
          sessions: d.sessions,
          roundHistory: d.roundHistory,
          garminShots: d.garminShots,
        }).filter((s) => s.id !== "map")}
        note={
          <>
            {p.coverage.pinSnapped} of {p.coverage.holes} watch holes end their last heard shot
            on the pin itself (no putts on AutoShot) and are excluded from leave and short-of-hole
            rates. Every external benchmark carries a source URL, population, and definition in{" "}
            <code>data/benchmarks.json</code>.
          </>
        }
      />
    </div>
  );
}

/* ── one pocket rule card ─────────────────────────────────────────────────── */

function RuleCard({ r, rank }: { r: Rule; rank: number }) {
  const { lead, rest } = splitRule(r.text);
  return (
    <li className="card flex flex-col justify-between p-5">
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="kicker">{String(rank).padStart(2, "0")}</span>
          {r.yours && (
            <span className="bg-paper-2 px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-ink-0">
              Your rate: {fmt(r.yours.value, r.yours.unit)}
              {r.yours.unit === "%" ? "" : ` ${r.yours.unit}`}
            </span>
          )}
        </div>
        <h3 className="mt-2.5 text-[16px] font-semibold leading-snug text-ink-0">{lead}</h3>
        {rest && <p className="mt-1.5 text-[14px] leading-5 text-ink-2">{rest}</p>}
      </div>
      {r.benchmark && (
        <div className="mt-4 border-t pt-2.5 font-mono text-[10px] leading-4 text-ink-3 rule">
          <a
            href={r.benchmark.source}
            target="_blank"
            rel="noreferrer"
            className="underline decoration-dotted underline-offset-2 hover:text-accent-ink"
          >
            {r.benchmark.sourceTitle}
          </a>
        </div>
      )}
    </li>
  );
}

/* ── one priced opportunity card ──────────────────────────────────────────── */

function measuredLine(m: Measured): string {
  return `${fmt(m.value, m.unit)}${m.unit === "%" ? "" : ` ${m.unit}`} (n=${m.n})`;
}

function benchLine(b: Benchmark | null, band: string): string {
  if (!b) return `${band}-index: —`;
  return `${band}-index ${fmt(b.value, b.unit)}${b.unit === "%" ? "" : ` ${b.unit}`}`;
}

function OpportunityCard({ o, rank, first }: { o: Opportunity; rank: number; first: boolean }) {
  return (
    <li
      id={o.id}
      className="card scroll-mt-20 p-5 sm:p-6"
      style={{
        borderTopColor: first ? "var(--accent)" : "var(--ink-0)",
        borderTopWidth: first ? 3 : 2,
      }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b pb-4 rule">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span
            className={`font-mono text-[12px] font-semibold tabular-nums ${
              first ? "text-accent-ink" : "text-ink-3"
            }`}
          >
            {String(rank).padStart(2, "0")}
          </span>
          <h3 className="font-serif text-[30px] leading-[0.98] text-ink-0 sm:text-[34px]">
            {o.label}
          </h3>
        </div>
        <div className="text-right">
          <span
            className={`font-serif text-[28px] leading-none tabular-nums sm:text-[34px] ${
              first ? "text-accent-ink" : "text-ink-0"
            }`}
          >
            {o.strokes === null ? "Outcome" : `${fmt(o.strokes)}`}
          </span>
          {o.strokes !== null && (
            <span className="ml-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-3">
              strokes / rd
            </span>
          )}
        </div>
      </div>

      {/* Scale + benchmark strip */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="w-full max-w-[380px]">
          <Bullet
            value={o.yours.value}
            bench13={o.bench13?.value ?? null}
            bench5={o.bench5?.value ?? null}
            unit={o.yours.unit}
            ariaLabel={`${o.label}: you ${fmt(o.yours.value, o.yours.unit)}; 13 band ${o.bench13 ? fmt(o.bench13.value, o.bench13.unit) : "unknown"}; 5 band ${o.bench5 ? fmt(o.bench5.value, o.bench5.unit) : "unknown"}`}
          />
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-[11px] tabular-nums text-ink-2">
          <span>
            <strong className="text-ink-0">You:</strong> {measuredLine(o.yours)}
          </span>
          <span>{benchLine(o.bench13, "13")}</span>
          <span>{benchLine(o.bench5, "5")}</span>
        </div>
      </div>

      {/* Actionable side-by-side playbooks */}
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div
          className="border-l-[3px] bg-paper-0/70 px-4 py-3.5"
          style={{ borderColor: "var(--accent)" }}
        >
          <p className="stamp text-accent-ink">On the course</p>
          <p className="mt-1.5 text-[14px] leading-6 text-ink-0">{o.move.course}</p>
        </div>
        <div
          className="border-l-[3px] bg-paper-0/70 px-4 py-3.5"
          style={{ borderColor: "var(--ink-0)" }}
        >
          <p className="stamp text-ink-2">At the range</p>
          <p className="mt-1.5 text-[14px] leading-6 text-ink-1">{o.move.practice}</p>
        </div>
      </div>

      {/* Retirement condition + collapsible receipts */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3 rule">
        <p className="font-mono text-[11px] text-ink-2">
          <span className="uppercase tracking-[0.12em] text-ink-3">Done when: </span>
          {cap(o.retiredWhen)}
        </p>
        <details className="colophon">
          <summary className="cursor-pointer">
            <span className="colophon-toggle stamp text-ink-3 hover:text-accent-ink">
              Sources &amp; math
            </span>
          </summary>
          <dl className="mt-3 space-y-1.5 border-t pt-2.5 font-mono text-[11px] leading-5 text-ink-2 rule">
            <div className="flex gap-3">
              <dt className="w-20 shrink-0 text-ink-3">Confidence</dt>
              <dd>{cap(o.confidence)}</dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-20 shrink-0 text-ink-3">Formula</dt>
              <dd>{o.formula}</dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-20 shrink-0 text-ink-3">You count</dt>
              <dd>{o.yours.definition}</dd>
            </div>
            {[o.bench13, o.bench5].map((b, i) =>
              b ? (
                <div key={b.id} className="flex gap-3">
                  <dt className="w-20 shrink-0 text-ink-3">{i === 0 ? "13-index" : "5-index"}</dt>
                  <dd>
                    {b.definition} ({b.population}) —{" "}
                    <a
                      href={b.source}
                      target="_blank"
                      rel="noreferrer"
                      className="underline decoration-dotted underline-offset-2 hover:text-accent-ink"
                    >
                      {b.sourceTitle}
                    </a>
                  </dd>
                </div>
              ) : null,
            )}
          </dl>
        </details>
      </div>
    </li>
  );
}

/* ── one range calibration task ───────────────────────────────────────────── */

function TaskRow({ task, rank }: { task: Task; rank: number }) {
  return (
    <li className="card px-4 py-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2.5">
          <span className="font-mono text-[11px] tabular-nums text-ink-3">
            {String(rank).padStart(2, "0")}
          </span>
          <h3 className="text-[15px] font-medium text-ink-0">{task.title}</h3>
        </div>
        <span className="stamp text-ink-3">{task.category}</span>
      </div>
      <p className="mt-1.5 text-[13px] leading-5 text-ink-1">{task.action}</p>
      <p className="mt-1 font-mono text-[11px] text-ink-3">
        Why: {task.evidence} · Done when: {task.doneWhen}
      </p>
    </li>
  );
}
