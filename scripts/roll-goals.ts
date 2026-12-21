/* the record + the plan  ->  a new set of targets in data/goals.json, when due
 *
 *   pnpm goals:roll            append a set if lib/goals.ts `rollGoals` calls for one
 *   pnpm goals:roll --dry-run  say what would happen, write nothing
 *
 * Run by `pnpm refresh` after the links, so the nightly capture keeps the
 * targets current without a person. It only ever appends; every existing
 * set, hand-written or not, is left byte for byte as it was.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { rollGoals } from "../lib/goals";
import { buildSiteData } from "../lib/site-data";

const FILE = resolve(__dirname, "..", "data", "goals.json");

function main(): number {
  const d = buildSiteData();
  const next = rollGoals(d.goals, d.plan);
  const standing = d.goals.latest;
  if (next === null) {
    console.log(
      standing
        ? `targets stand — set ${standing.weekOf}, ${Math.max(0, ...standing.goals.map((g) => g.rounds.length))} round(s) scored`
        : "no targets and nothing to propose",
    );
    return 0;
  }
  console.log(`new targets, set ${next.weekOf}: ${next.goals.map((g) => `${g.metricId} ${g.target}`).join(" · ")}`);
  if (process.argv.includes("--dry-run")) return 0;
  let file: { weeks: unknown[] } = { weeks: [] };
  try {
    file = JSON.parse(readFileSync(FILE, "utf8"));
  } catch {
    /* no file yet — this is the first set */
  }
  file.weeks.push(next);
  writeFileSync(FILE, `${JSON.stringify(file, null, 2)}\n`);
  console.log("wrote data/goals.json");
  return 0;
}

process.exit(main());
