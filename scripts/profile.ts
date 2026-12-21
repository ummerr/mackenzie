/* the ledger + the course record  ->  PROFILE.md
 *
 *   pnpm profile              rewrite PROFILE.md from the current data
 *   pnpm profile --dry-run    print it, write nothing
 *   pnpm profile --check      exit non-zero if the file is out of date
 *
 * The page at /profile and this file render the same object from lib/profile.ts.
 * The page is for reading; the file is for remembering. A profile that only
 * exists as a rendered page has no history — it silently reads differently in
 * October than it did in July and nothing records that it changed, which is the
 * one thing a *living* spec has to do.
 *
 * `--check` is here so a future CI step, or a session that forgets, is told the
 * committed spec no longer matches the data it claims to describe.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { GARMIN_THRESHOLDS } from "../lib/garmin-shots";
import { loadHistory } from "../lib/load";
import { buildProfile, type GolferProfile } from "../lib/profile";
import { STAT_GROUPS } from "../lib/recent-rounds";
import { buildSiteData } from "../lib/site-data";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "PROFILE.md");

const dryRun = process.argv.includes("--dry-run");
const check = process.argv.includes("--check");

function render(p: GolferProfile): string {
  const out: string[] = [];

  out.push("# THE PLAYER");
  out.push("");
  out.push(
    "A living spec of one golfer, derived from every record this repo keeps: a",
    "launch-monitor ledger, a watch that hears the course, five seasons of",
    "scorecards, and a map of everywhere they happened.",
    "**Nothing here is written by hand.** `pnpm profile` regenerates it,",
    "and the diff is the point — this file exists so that a change in the golfer is",
    "a commit rather than a page that quietly reads differently than it did.",
  );
  out.push("");
  out.push(
    "Every finding carries the numbers that put it there and the condition that",
    "takes it off. Hit the shots and the sentence retires itself.",
  );
  out.push("");

  out.push("## The spec");
  out.push("");
  for (const g of p.spec) {
    out.push(`### ${g.label} — ${g.device}`);
    out.push("");
    if (g.missing) {
      out.push(`No artifact on this checkout — run \`${g.missing}\`.`);
      out.push("");
      continue;
    }
    out.push("| | |");
    out.push("|---|---|");
    for (const s of g.lines) {
      out.push(`| ${s.label} | **${s.value}**${s.note ? ` — ${s.note}` : ""} |`);
    }
    out.push("");
  }

  /* The committed week, measured in record time — the goals file asserts
   * intent, the record answers. Rendered before the leaks because it is the
   * week's answer to them. Absent goals are simply absent: intent is
   * optional, and an empty section would imply it isn't. */
  if (p.goals && p.goals.latest) {
    const wk = p.goals.latest;
    const fmt = (v: number | null, unit: string) =>
      v === null ? "—" : `${Number.isInteger(v) ? v : v.toFixed(1)}${unit === "%" ? "%" : ` ${unit}`}`;
    out.push("## Standing targets");
    out.push("");
    out.push(
      `Set ${wk.weekOf}, measured against the newest capture` +
        `${p.goals.asOf ? ` (${p.goals.asOf})` : ""} — record time, not wall time.`,
      "A next-round target stands until a new set replaces it, and every round",
      "since is scored on its own number; the status is the newest round's.",
      "`pnpm refresh` writes a new set when a scored round has moved the plan's",
      "targets (`pnpm goals:roll`); data/goals.json stays hand-editable.",
    );
    out.push("");
    for (const g of wk.goals) {
      const arrow = g.direction === "up" ? "→" : "→ at most";
      out.push(
        `- **${g.status}** — ${g.label}: ${fmt(g.value, g.unit)} ${arrow} ${fmt(g.goal.target, g.unit)}` +
          (g.sample ? ` (${g.sample.n} ${g.sample.unit})` : "") +
          ((g.liveNote ?? g.goal.note) ? ` — ${g.liveNote ?? g.goal.note}` : "") +
          (g.orphaned ? ` — ⚠ ${g.orphaned}` : ""),
      );
      for (const r of g.rounds) {
        out.push(
          `  - ${r.date} ${r.courseName ?? "unnamed course"}: ${r.value} of ${r.n} ${r.unit} — ${r.met ? "hit" : "missed"}`,
        );
      }
      for (const r of g.unscored) {
        out.push(`  - ${r.date} ${r.courseName ?? "unnamed course"}: not scored — no linked watch scorecard`);
      }
    }
    const past = p.goals.weeks.slice(0, -1);
    if (past.length > 0) {
      out.push("");
      out.push("Earlier sets: " +
        past
          .map((w) => {
            const done = w.goals.filter((g) => g.status === "achieved").length;
            return `${w.weekOf} (${done}/${w.goals.length} achieved)`;
          })
          .join(" · "));
    }
    out.push("");
  }

  /* The plan: the record priced against sourced benchmarks (lib/break80.ts).
   * Rendered before the leaks because it is what the week is drawn from. */
  if (p.plan) {
    const pl = p.plan;
    const n = (v: number | null, unit = "") =>
      v === null ? "—" : `${Number.isInteger(v) ? v : v.toFixed(1)}${unit === "%" ? "%" : unit ? ` ${unit}` : ""}`;
    out.push("## The plan");
    out.push("");
    out.push(
      `Break 80. A 79 is a differential of ${pl.target.differentialAt
        .filter((t) => t.rating >= 70)
        .map((t) => n(t.differential))
        .join(" / ")} at the rated tees the watch has heard; the 5–7 index the`,
      `benchmarks describe is ~${pl.target.indexApprox}, and the record's index is ${n(pl.yours.index)} —`,
      `${n(pl.indexGap)} strokes a round by the index, ${n(pl.ledgerTotal)} priced in the ledger below`,
      "(the areas overlap; the two are printed together, not summed).",
      pl.target.breakShare ? `A 5 index breaks 80 in ${n(pl.target.breakShare.value)}% of rounds.` : "",
    );
    out.push("");
    out.push("| Area | You | 13 band | 5 band | Strokes | Price |");
    out.push("|---|---|---|---|---|---|");
    for (const o of pl.ledger) {
      out.push(
        `| ${o.label} | ${n(o.yours.value, o.yours.unit)} (n ${o.yours.n}) | ${o.bench13 ? n(o.bench13.value, o.bench13.unit) : "—"} | ${o.bench5 ? n(o.bench5.value, o.bench5.unit) : "—"} | ${o.strokes === null ? "—" : n(o.strokes)} | ${o.formula} |`,
      );
    }
    out.push("");
    for (const o of pl.ledger) {
      out.push(`- **${o.label}** — on course: ${o.move.course} Practice: ${o.move.practice} Retired when ${o.retiredWhen}.`);
    }
    out.push("");
    out.push("On the course, for nothing:");
    out.push("");
    for (const r of pl.rules) {
      out.push(
        `- ${r.text}` +
          (r.yours ? ` You: ${n(r.yours.value, r.yours.unit)} (n ${r.yours.n}).` : "") +
          (r.benchmark ? ` Source: ${r.benchmark.sourceTitle}.` : ""),
      );
    }
    out.push("");
    out.push(
      `${pl.coverage.pinSnapped} of ${pl.coverage.holes} watch holes end their last heard shot on the pin itself` +
        " (no putts on the watch); those shots are excluded from every leave and short-of-the-hole call.",
    );
    out.push("");
  }

  if (p.leaks.length > 0) {
    out.push("## The leaks");
    out.push("");
    out.push(
      "Where the strokes go, ranked by what each leak costs: leaks the record can",
      "price come first, ranked in strokes; the ones whose cost is unknown by",
      "construction follow, ranked by how much of the record says they exist.",
      "Each move is the open practice task that addresses it, joined on render.",
    );
    out.push("");
    p.leaks.forEach((l, i) => {
      out.push(`### ${String(i + 1).padStart(2, "0")}. ${l.title}`);
      out.push("");
      out.push(`- **fact** — ${l.fact}`);
      out.push(`- **cost** — ${l.cost}`);
      out.push(`- **move** — ${l.move}`);
      out.push(`- **retired when** — ${l.retiredWhen}`);
      out.push(`- *${l.source}*`);
      out.push("");
    });
  }

  out.push("## The read");
  out.push("");
  out.push(
    "Ranked by how much of the record is behind each line, never by how bad it",
    "sounds. Every comparison is internal — this club against that club, these",
    "courses against those — because a benchmark without a source is the one kind",
    "of claim this repo refuses to print.",
  );
  out.push("");
  p.findings.forEach((f, i) => {
    out.push(`### ${String(i + 1).padStart(2, "0")}. ${f.claim}`);
    out.push("");
    out.push(`- **why** — ${f.evidence}`);
    out.push(`- **gone when** — ${f.falsifiedBy}`);
    out.push(`- *${f.lens} · ${f.confidence} confidence*`);
    out.push("");
  });

  /* The last ten cards — the same object /rounds renders, pre-formatted rows
   * and all, so the two cannot drift apart on the block that changes most
   * often. Both numbers always, per the rule in lib/yardages/club-profile.ts:
   * the window answers "now", career answers "ever". The watch and Grint's
   * charts each speak only where their own rules let them (lib/recent-rounds.ts). */
  if (p.recentRounds) {
    const rr = p.recentRounds;
    // Grint course names can carry a literal "|" (layout | facility), which
    // would split a table cell.
    const cell = (s: string) => s.replace(/\|/g, "\\|");
    const dash = (v: number | null | undefined) => (v === null || v === undefined ? "—" : String(v));
    const signed = (v: number) => (v > 0 ? `+${v}` : String(v));
    out.push(`## The last ${rr.count} rounds`);
    out.push("");
    out.push(
      `The last ${rr.count} distinct 18-hole cards, ${rr.from} → ${rr.asOf}, measured from the`,
      "newest card — never from today, so this file reads the same until the record",
      "changes. Quick-entry echoes of a card already on file are not counted twice.",
      `The watch heard ${rr.heard} of the ${rr.count} through a confirmed link; pars come from the`,
      "watch, so over par, double bogeys and the worst hole print only on those. A blank",
      "penalty cell is Grint's \"not counted\" — clean, or never entered — so every penalty",
      "figure is a floor.",
    );
    out.push("");
    out.push(
      "| Date | Course | Score | ± par | Putts | 1-putts | 3-putts | Fairways | Pen | Bunker | Dbl+ | Worst hole | Heard |",
    );
    out.push("|---|---|---|---|---|---|---|---|---|---|---|---|---|");
    for (const l of rr.rounds) {
      const r = l.round;
      const course = cell(r.courseName ?? "—") + (r.teeName ? ` (${cell(r.teeName)})` : "");
      const fw = l.fairways === null ? "—" : `${l.fairways.hit}/${l.fairways.classified}`;
      const worst =
        l.worstHole === null
          ? "—"
          : `${l.worstHole.strokes} on H${l.worstHole.hole} (par ${l.worstHole.par})`;
      const heard = l.shotsHeard === null ? "—" : `${l.shotsHeard} shots`;
      out.push(
        `| ${r.date} | ${course} | **${dash(r.strokes)}** | ${l.overPar === null ? "—" : signed(l.overPar)} | ${dash(r.putts)} | ` +
          `${dash(l.onePutts)} | ${dash(l.threePutts)} | ${fw} | ${dash(l.penaltyStrokes)} | ${dash(l.bunkerShots)} | ` +
          `${dash(l.doublesOrWorse)} | ${worst} | ${heard} |`,
      );
    }
    out.push("");
    out.push(
      "Fairways are hit over Grint's classified codes; Pen is penalty strokes (W, D, O) and",
      "Bunker is bunker shots (S, F) off the card's penalty row; Dbl+ is holes at double bogey",
      "or worse against the watch's par.",
    );
    out.push("");

    out.push("### The read");
    out.push("");
    for (const r of rr.reads) out.push(`- ${r}`);
    out.push("");

    out.push(`### Last ${rr.count} against the record`);
    out.push("");
    out.push(
      "Grint's chart rows are sliced by position and never joined to the cards" +
        (rr.chartNamesMatch === null
          ? "."
          : rr.chartNamesMatch
            ? `; their last ${rr.count} course names do match the cards' in order.`
            : `; their last ${rr.count} course names do not match the cards' in order.`),
    );
    out.push("");
    out.push(`| | Last ${rr.count} | Career | What was counted |`);
    out.push("|---|---|---|---|");
    for (const group of STAT_GROUPS) {
      const rows = rr.rows.filter((r) => r.group === group);
      if (rows.length === 0) continue;
      out.push(`| **${group}** | | | |`);
      for (const r of rows) {
        out.push(`| ${r.label} | **${cell(r.recent)}** | ${cell(r.career)} | ${cell(r.note)} |`);
      }
    }
    out.push("");
  }

  /* The on-course record, same object the page's "On the course" section
   * renders. Gate-independent by design: findings wait for minShotRounds, the
   * record does not — it just prints its sample sizes. */
  if (p.onCourse) {
    const oc = p.onCourse;
    const s = oc.split;
    const share = (n: number, d: number) => (d > 0 ? `${Math.round((n / d) * 100)}%` : "—");
    out.push("## On the course");
    out.push("");
    out.push(
      `What AutoShot heard over ${oc.rounds} round${oc.rounds === 1 ? "" : "s"} (as of ${oc.asOf};`,
      `the record's other ${oc.simRounds} rounds are simulator rounds with nothing to hear).`,
      `Findings from this data switch on at ${GARMIN_THRESHOLDS.minShotRounds} shot-bearing rounds —`,
      `until then this is the record, not a claim. The watch caught ${s.shots} of the`,
      `${s.strokes} strokes the scorecards count (${share(s.shots, s.strokes)}); putts and some`,
      "chips never become shots, so every share below is a share of recorded shots.",
    );
    out.push("");
    out.push("| | Shots | Of recorded |");
    out.push("|---|---|---|");
    out.push(
      `| Tee | ${s.tee} | ${share(s.tee, s.shots)} |`,
      `| Approach | ${s.approach} | ${share(s.approach, s.shots)} |`,
      `| Short game | ${s.shortGame} | ${share(s.shortGame, s.shots)} |`,
      `| Putts | ${s.putts} | ${share(s.putts, s.shots)} |`,
      `| Unclassified | ${s.other} | ${share(s.other, s.shots)} |`,
    );
    out.push("");
    out.push(
      `Lies (non-tee, Garmin's own strings): ${oc.lies.map((l) => `${l.lie} ${l.shots}`).join(" · ")}.`,
    );
    if (oc.clubs.length > 0) {
      out.push("");
      out.push(
        `Clubs the course has measured — clear full swings only (no chips, no punch-outs)`,
        `at ${GARMIN_THRESHOLDS.minShotsPerClub}+ shots; course yards are point-to-point, where the ball`,
        "came to rest, so nearer a range total than a carry:",
      );
      out.push("");
      out.push("| Club | On course | On the range |");
      out.push("|---|---|---|");
      for (const c of oc.clubs) {
        out.push(
          `| ${c.club} | **${c.medianYd.toFixed(0)} yd** (${c.shots} swings) | ` +
            `${c.rangeYd !== null ? `${c.rangeYd.toFixed(0)} yd` : "unmeasured — this is the club's first number"} |`,
        );
      }
    }
    out.push("");
  }

  const roasts = p.findings.filter((f) => f.roast !== null);
  if (roasts.length > 0) {
    out.push("## The roast");
    out.push("");
    out.push(
      "The same findings, unsoftened. Each one restates its own evidence and nothing",
      "more — a roast that needs a fact you do not have is just an insult.",
    );
    out.push("");
    for (const f of roasts) {
      out.push(`> ${f.roast}`);
      out.push(">");
      out.push(`> — ${f.evidence}`);
      out.push("");
    }
  }

  out.push("## What the record cannot say");
  out.push("");
  out.push(
    "Gaps in the data, not gaps in the analysis. Listed so that silence is never",
    "mistaken for a finding.",
  );
  out.push("");
  for (const u of p.unknowns) {
    out.push(`### ${u.question}`);
    out.push("");
    out.push(`${u.why}`);
    out.push("");
    out.push(`**Needs:** ${u.needs}`);
    out.push("");
  }

  out.push("## Read from");
  out.push("");
  for (const s of p.sources) out.push(`- **${s.label}** — ${s.detail}`);
  out.push("");
  out.push(
    "Regenerate with `pnpm profile`. The course half comes from",
    "`public/data/courses.json`, the map pipeline's artifact — `pnpm data:build`.",
  );
  out.push("");

  return out.join("\n");
}

function main(): number {
  /* The same composition every page reads — scripts and pages must not build
   * the golfer two different ways. `pnpm profile` runs with cwd at the repo
   * root (pnpm guarantees it), which is what the shared readers resolve from. */
  const d = buildSiteData();
  const history = loadHistory();

  if (history === null) {
    console.warn(
      "no public/data/courses.json — writing the range half only. " +
        "Run `pnpm data:build` for the rest.",
    );
  }
  if (d.roundHistory === null) {
    console.warn(
      "no data/rounds.json — no round-by-round half. " +
        "Run `pnpm data:rounds` for it (needs a grint-export bundle in data/raw/).",
    );
  }
  if (d.garminShots === null) {
    console.warn(
      "no data/garmin-rounds.json — no on-course shot half. " +
        "Run `pnpm data:garmin` for it (needs a garmin-export bundle in data/raw/).",
    );
  }

  const profile = buildProfile({
    shots: d.shots,
    sessions: d.sessions,
    profiles: d.profiles,
    gaps: d.gaps,
    tasks: d.tasks,
    history,
    roundHistory: d.roundHistory,
    garminShots: d.garminShots,
    bag: d.bag,
    wedgeMatrix: d.wedgeMatrix,
    goals: d.goals,
    plan: d.plan,
    linked: d.linked,
  });
  const next = render(profile);

  let prev = "";
  try {
    prev = readFileSync(OUT, "utf8");
  } catch {
    /* first run */
  }

  console.log(
    `${profile.findings.length} findings · ` +
      `${profile.findings.filter((f) => f.roast !== null).length} with a roast · ` +
      `${profile.unknowns.length} unknowns`,
  );

  if (check) {
    if (prev === next) {
      console.log("PROFILE.md is up to date");
      return 0;
    }
    console.error("PROFILE.md is out of date — run `pnpm profile` and commit the result");
    return 1;
  }

  if (dryRun) {
    console.log("");
    console.log(next);
    return 0;
  }

  if (prev === next) {
    console.log("PROFILE.md unchanged");
    return 0;
  }
  writeFileSync(OUT, next);
  console.log(`wrote PROFILE.md`);
  return 0;
}

process.exit(main());
