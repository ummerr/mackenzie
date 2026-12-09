/* Editorial stat tiles with crisp tabular hierarchy, automatic text-vs-numeral
 * sizing (so multi-word course names never collide at numeral scale), and
 * optional dark Saul Bass ink-slab styling. */

export interface StatTile {
  label: string;
  value: string | number;
  /** Short context under the value — delta, unit, sample. */
  note?: string;
  /** The single number a strip emphasizes in vermilion accent. */
  accent?: boolean;
  /** Override automatic numeral vs proper-noun sizing. */
  kind?: "num" | "text";
}

function isTextValue(t: StatTile): boolean {
  if (t.kind) return t.kind === "text";
  return typeof t.value === "string" && /[a-z]{4}/i.test(t.value);
}

export function StatTiles({
  tiles,
  className = "grid grid-cols-2 gap-px border bg-paper-2 rule lg:grid-cols-4",
  variant = "paper",
}: {
  tiles: StatTile[];
  className?: string;
  variant?: "paper" | "slab";
}) {
  const isSlab = variant === "slab";
  return (
    <dl className={className}>
      {tiles.map((t) => {
        const textVal = isTextValue(t);
        return (
          <div
            key={t.label}
            className={
              isSlab
                ? "bg-[var(--slab-bg)] px-4 py-4 sm:px-5"
                : "bg-paper-1 px-4 py-4 sm:px-5"
            }
          >
            <dt className={`stamp ${isSlab ? "slab-ink-muted" : "text-ink-3"}`}>
              {t.label}
            </dt>
            <dd
              className={`mt-2 font-serif tabular-nums ${
                textVal
                  ? "text-[24px] leading-[1.08] sm:text-[28px]"
                  : "text-[32px] leading-[0.95] sm:text-[38px]"
              } ${
                t.accent
                  ? isSlab
                    ? "slab-ink-accent"
                    : "text-accent-ink"
                  : isSlab
                    ? "text-[var(--slab-fg)]"
                    : "text-ink-0"
              }`}
            >
              {t.value}
            </dd>
            {t.note && (
              <p
                className={`mt-2 font-mono text-[11px] leading-4 ${
                  isSlab ? "slab-ink-muted" : "text-ink-2"
                }`}
              >
                {t.note}
              </p>
            )}
          </div>
        );
      })}
    </dl>
  );
}
