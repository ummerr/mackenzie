"use client";

import { useState } from "react";

type LodgingTier = "rental" | "hotel" | "resort";
type TransportMode = "walk" | "cart" | "caddie";

const LODGING_LABEL: Record<LodgingTier, string> = {
  rental: "Shared Airbnb / Cabin",
  hotel: "Mid-Tier Hotel",
  resort: "On-Property Resort",
};

const ON_COURSE_LABEL: Record<TransportMode, string> = {
  walk: "Walk / Push Cart",
  cart: "Riding Cart",
  caddie: "Caddie + Tip",
};

const fmt = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

export function WeekendBudgetEstimator({
  title,
  nights,
  rounds,
  feeLow,
  feeHigh,
}: {
  title: string;
  nights: number;
  rounds: number;
  feeLow: number | null;
  feeHigh: number | null;
}) {
  const [groupSize, setGroupSize] = useState<2 | 4 | 8>(4);
  const [lodging, setLodging] = useState<LodgingTier>("rental");
  const [onCourse, setOnCourse] = useState<TransportMode>("cart");
  const [copied, setCopied] = useState(false);

  const gLow = feeLow ?? feeHigh ?? 0;
  const gHigh = feeHigh ?? feeLow ?? 0;

  // Per-golfer lodging per night (rough US/Canada weekend estimates)
  const lodgingPerNight =
    lodging === "rental"
      ? (groupSize === 2 ? 260 : groupSize === 4 ? 380 : 620) / groupSize
      : lodging === "hotel"
        ? 185 // shared double or modest single
        : 360; // on-property golf resort

  const lodgingTotal = Math.round(lodgingPerNight * nights);
  const onCoursePerRound = onCourse === "walk" ? 12 : onCourse === "cart" ? 30 : 145;
  const onCourseTotal = onCoursePerRound * rounds;
  const carTotal = Math.round(((nights + 1) * 90) / Math.min(groupSize, 4));

  const totalLow = gLow + lodgingTotal + onCourseTotal + carTotal;
  const totalHigh = gHigh + lodgingTotal + onCourseTotal + carTotal;

  async function copyBudget() {
    const lines = [
      `⛳ ${title} — Weekend Budget (${groupSize} golfers · ${nights}N · ${rounds} rounds)`,
      `• Green fees: ${gLow === gHigh ? fmt(gLow) : `${fmt(gLow)}–${fmt(gHigh)}`}`,
      `• Lodging (${LODGING_LABEL[lodging]}): ~${fmt(lodgingTotal)}/player`,
      `• On-course (${ON_COURSE_LABEL[onCourse]}): ~${fmt(onCourseTotal)}/player`,
      `• Rental car & gas (split): ~${fmt(carTotal)}/player`,
      `Est. total (excl. flights & food): ${totalLow === totalHigh ? fmt(totalLow) : `${fmt(totalLow)}–${fmt(totalHigh)}`}/player`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore clipboard failures
    }
  }

  return (
    <section className="mt-8 border bg-paper-1 p-4 rule sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="kicker">Interactive Budget Estimator</p>
          <h3 className="mt-1 font-serif text-[26px] leading-tight text-ink-0">
            What the weekend actually costs per golfer
          </h3>
        </div>
        <button
          type="button"
          onClick={copyBudget}
          className="cursor-pointer border border-ink-0 bg-ink-0 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-paper-0 transition-colors hover:border-accent hover:bg-accent hover:text-white"
        >
          {copied ? "Budget copied ✓" : "Copy Budget Breakdown"}
        </button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-3">Group size</p>
          <div className="mt-1.5 flex gap-1">
            {([2, 4, 8] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setGroupSize(n)}
                className={`flex-1 cursor-pointer border py-1 font-mono text-[11px] ${
                  groupSize === n
                    ? "border-ink-0 bg-ink-0 text-paper-0"
                    : "rule bg-paper-0 text-ink-2 hover:text-ink-0"
                }`}
              >
                {n} golfers
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-3">Lodging</p>
          <div className="mt-1.5 flex gap-1">
            {(["rental", "hotel", "resort"] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setLodging(tier)}
                className={`flex-1 cursor-pointer border px-1.5 py-1 font-mono text-[10px] ${
                  lodging === tier
                    ? "border-ink-0 bg-ink-0 text-paper-0"
                    : "rule bg-paper-0 text-ink-2 hover:text-ink-0"
                }`}
              >
                {tier === "rental" ? "Rental" : tier === "hotel" ? "Hotel" : "Resort"}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-3">On-Course</p>
          <div className="mt-1.5 flex gap-1">
            {(["walk", "cart", "caddie"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setOnCourse(mode)}
                className={`flex-1 cursor-pointer border px-1.5 py-1 font-mono text-[10px] ${
                  onCourse === mode
                    ? "border-ink-0 bg-ink-0 text-paper-0"
                    : "rule bg-paper-0 text-ink-2 hover:text-ink-0"
                }`}
              >
                {mode === "walk" ? "Walk" : mode === "cart" ? "Cart" : "Caddie"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-px bg-[var(--line)] border rule sm:grid-cols-5">
        <div className="bg-paper-0 p-3">
          <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-3">Green fees</dt>
          <dd className="mt-1 font-mono text-[14px] font-semibold tabular-nums text-ink-0">
            {gLow === 0 && gHigh === 0 ? "—" : gLow === gHigh ? fmt(gLow) : `${fmt(gLow)}–${fmt(gHigh)}`}
          </dd>
        </div>
        <div className="bg-paper-0 p-3">
          <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-3">
            Lodging ({nights}N)
          </dt>
          <dd className="mt-1 font-mono text-[14px] font-semibold tabular-nums text-ink-0">
            ~{fmt(lodgingTotal)}
          </dd>
        </div>
        <div className="bg-paper-0 p-3">
          <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-3">
            {ON_COURSE_LABEL[onCourse]}
          </dt>
          <dd className="mt-1 font-mono text-[14px] font-semibold tabular-nums text-ink-0">
            ~{fmt(onCourseTotal)}
          </dd>
        </div>
        <div className="bg-paper-0 p-3">
          <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-3">
            Car split
          </dt>
          <dd className="mt-1 font-mono text-[14px] font-semibold tabular-nums text-ink-0">
            ~{fmt(carTotal)}
          </dd>
        </div>
        <div className="col-span-2 bg-[var(--slab-bg)] p-3 text-[#f7f4ec] sm:col-span-1">
          <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#e5dfd0]">
            Est. Total / Player
          </dt>
          <dd className="mt-1 font-mono text-[16px] font-semibold tabular-nums text-[#ff9f76]">
            {totalLow === totalHigh ? fmt(totalLow) : `${fmt(totalLow)}–${fmt(totalHigh)}`}
          </dd>
        </div>
      </dl>

      <p className="mt-2 font-mono text-[10px] text-ink-3">
        Rough planning estimate per golfer (USD, before flights &amp; dining) based on {groupSize} golfers splitting {LODGING_LABEL[lodging].toLowerCase()} and rental car.
      </p>
    </section>
  );
}
