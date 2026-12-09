"use client";

import { useEffect, useState } from "react";

export interface RangeBlock {
  id: string;
  tag: string;
  balls: number;
  title: string;
  drill: string;
  target: string;
}

const STORAGE_KEY = "mackenzie:range-card:done";

/* Interactive "Today's 45-Min Range Card (60 Balls)" derived from live
 * Break-80 levers and top bag-calibration task. Check off each block at the
 * mat or copy the whole routine straight into Apple Notes in one tap. */
export function RangeCard({ blocks }: { blocks: RangeBlock[] }) {
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) setDone(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, []);

  if (blocks.length === 0) return null;

  const totalBalls = blocks.reduce((n, b) => n + b.balls, 0);
  const doneBalls = blocks.reduce((n, b) => n + (done[b.id] ? b.balls : 0), 0);
  const pct = totalBalls > 0 ? Math.round((doneBalls / totalBalls) * 100) : 0;

  function toggle(id: string) {
    setDone((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  async function copyCard() {
    const text = [
      `MACKENZIE · 45-Min Range Card (${totalBalls} balls)`,
      ...blocks.map(
        (b, i) => `${i + 1}. [${b.balls} balls] ${b.title} — ${b.drill} (Target: ${b.target})`,
      ),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      /* ignore */
    }
  }

  return (
    <section className="rule-broadsheet mt-12" id="range">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <p className="kicker">02 / Today&rsquo;s 45-Min Session</p>
          <h2 className="section-title mt-1">{totalBalls}-ball range card</h2>
        </div>
        <div className="no-print flex items-center gap-2">
          <span className="font-mono text-[11px] tabular-nums text-ink-2">
            {doneBalls}/{totalBalls} balls
          </span>
          <button
            type="button"
            onClick={copyCard}
            className="cursor-pointer border bg-paper-1 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-1 transition-colors rule hover:border-ink-0 hover:text-accent-ink"
          >
            {copied ? "Copied ✓" : "Copy Range Card"}
          </button>
        </div>
      </div>

      <div className="slab-ink mt-5 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.16em] slab-ink-muted">
          <span>Tap each block as you finish it at the mat</span>
          <span className="slab-ink-accent">{pct}% complete</span>
        </div>
        <div className="mt-2 h-1.5 w-full bg-[var(--slab-bg-2)]">
          <div
            className="h-full bg-accent transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>

        <ol className="mt-4 grid gap-3 md:grid-cols-2">
          {blocks.map((b, i) => {
            const checked = Boolean(done[b.id]);
            return (
              <li key={b.id}>
                <button
                  type="button"
                  onClick={() => toggle(b.id)}
                  aria-pressed={checked}
                  className={`flex h-full w-full cursor-pointer flex-col justify-between border p-4 text-left transition-colors ${
                    checked
                      ? "border-[var(--verdict-ok)] bg-[var(--slab-bg-2)] opacity-75"
                      : "slab-ink-rule bg-[var(--slab-bg)] hover:border-[var(--slab-accent)]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="stamp slab-ink-accent">
                        {String(i + 1).padStart(2, "0")} · {b.tag}
                      </span>
                      <span className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-[var(--slab-fg)]">
                        <span>{b.balls} balls</span>
                        <span
                          aria-hidden
                          className="inline-flex h-4 w-4 items-center justify-center border text-[10px]"
                          style={{
                            borderColor: checked ? "var(--verdict-ok)" : "var(--slab-muted)",
                            background: checked ? "var(--verdict-ok)" : "transparent",
                            color: "#ffffff",
                          }}
                        >
                          {checked ? "✓" : ""}
                        </span>
                      </span>
                    </div>
                    <h3
                      className={`mt-2 font-serif text-[24px] leading-tight text-[var(--slab-fg)] ${
                        checked ? "line-through opacity-80" : ""
                      }`}
                    >
                      {b.title}
                    </h3>
                    <p className="mt-1.5 text-[13px] leading-5 slab-ink-muted">{b.drill}</p>
                  </div>
                  <p className="mt-3 border-t pt-2 font-mono text-[10px] uppercase tracking-[0.12em] slab-ink-rule slab-ink-muted">
                    Goal: <span className="text-[var(--slab-fg)]">{b.target}</span>
                  </p>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
