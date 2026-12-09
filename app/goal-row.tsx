import type { GoalProgress } from "@/lib/goals";

/* One committed weekly target against the record — plus crisp NYT display
 * formatters shared across the Home cover and /plan so raw metric IDs and
 * lowercase telemetry strings never leak into headlines. */

export function fmtVal(v: number | null, unit: string): string {
  if (v === null) return "—";
  const n = Number.isInteger(v) ? String(v) : v.toFixed(1);
  return unit === "%" ? `${n}%` : `${n} ${unit}`;
}

export function goalTitle(g: GoalProgress): string {
  switch (g.goal.metricId) {
    case "next-round-up-and-downs":
      return "Up-and-downs";
    case "next-round-gir":
      return "Greens in regulation";
    case "next-round-doubles":
      return "Doubles or worse";
    case "next-round-three-putts":
      return "Three-putts";
    case "next-round-troublesome-tees":
      return "Troublesome tee shots";
    case "three-putt-share-last-20":
      return "Three-putt rate (last 20)";
    case "usable-shots":
      return g.goal.club ? `Range baseline — ${g.goal.club}` : "Range baseline";
    default:
      return g.label.charAt(0).toUpperCase() + g.label.slice(1);
  }
}

export function goalTarget(g: GoalProgress): string {
  const t = g.goal.target;
  const n = Number.isInteger(t) ? String(t) : t.toFixed(1);
  switch (g.goal.metricId) {
    case "next-round-up-and-downs":
      return `${n}+ up-and-downs`;
    case "next-round-gir":
      return `${n}+ GIR`;
    case "next-round-doubles":
      return `${n} or fewer doubles`;
    case "next-round-three-putts":
      return `${n} or fewer 3-putts`;
    case "next-round-troublesome-tees":
      return `${n} or fewer misses`;
    default:
      return `${g.direction === "down" ? "≤ " : ""}${fmtVal(t, g.unit)}`;
  }
}

export function goalStatusBadge(status: GoalProgress["status"]): string {
  switch (status) {
    case "achieved":
      return "Hit";
    case "missed":
      return "Missed";
    case "open":
      return "In play";
    case "unplayed":
      return "No round posted";
    default:
      return status;
  }
}

export function goalProgressLine(g: GoalProgress): string {
  if (g.status === "invalid") return "";
  if (g.value === null && g.status === "open") {
    return `Awaiting next round · Target: ${goalTarget(g)}`;
  }
  const sampleStr =
    g.sample && g.sample.n > 0 ? ` · ${g.sample.n} ${g.sample.unit}` : "";
  return `Recorded ${fmtVal(g.value, g.unit)} · Target: ${goalTarget(g)}${sampleStr}`;
}

export function GoalRow({ g }: { g: GoalProgress }) {
  const achieved = g.status === "achieved";
  const missed = g.status === "missed";
  const badgeColor = achieved
    ? "var(--verdict-ok)"
    : missed
      ? "var(--accent-ink)"
      : "var(--ink-2)";

  return (
    <li
      className="card px-4 py-4 sm:px-5"
      style={{
        borderTopColor: achieved ? "var(--verdict-ok)" : "var(--ink-0)",
      }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="inline-block h-2.5 w-2.5 shrink-0"
            style={{
              background: achieved ? "var(--verdict-ok)" : "transparent",
              border: achieved ? "none" : `1.5px solid ${badgeColor}`,
            }}
          />
          <span className="text-[16px] font-semibold leading-snug text-ink-0">
            {goalTitle(g)}
          </span>
        </div>
        <span className="stamp font-semibold" style={{ color: badgeColor }}>
          {goalStatusBadge(g.status)}
        </span>
      </div>

      {g.status !== "invalid" && (
        <p className="mt-2 font-mono text-[12px] tabular-nums text-ink-1">
          {goalProgressLine(g)}
        </p>
      )}
      {g.goal.note && (
        <p className="mt-2 max-w-3xl text-[13px] leading-5 text-ink-2">{g.goal.note}</p>
      )}
      {g.orphaned && (
        <p className="mt-1.5 font-mono text-[11px] text-accent-ink">⚠ {g.orphaned}</p>
      )}
    </li>
  );
}
