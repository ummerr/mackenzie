"use client";

import Link from "next/link";
import { useState } from "react";
import type { HomeLocation, TravelEstimate } from "@/lib/trip-ranking";

export interface ComparableTrip {
  slug: string;
  title: string;
  stateName: string;
  country: "US" | "CA";
  rank: number;
  personalRank: number;
  score: number;
  personalScore: number;
  scoreTier: string;
  components: {
    pedigree: number;
    value: number;
    logistics: number;
    season: number;
  };
  nights: number;
  airportCode: string;
  airportDrive: string;
  feeLabel: string;
  feeLow: number | null;
  feeHigh: number | null;
  spreadLabel: string;
  spreadMiles: number;
  seasons: string[];
  courses: { name: string; locality: string; feeLabel: string }[];
  travel: TravelEstimate | null;
}

export function TripComparator({
  trips,
  home,
  onRemove,
  onClear,
}: {
  trips: ComparableTrip[];
  home: HomeLocation | null;
  onRemove: (slug: string) => void;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  if (trips.length === 0) return null;

  async function copyPoll() {
    const header = home
      ? `⛳ Group Golf Trip Vote (from ${home.label}) — reply 1${trips.length >= 2 ? ", 2" : ""}${trips.length === 3 ? ", or 3" : ""}:`
      : `⛳ Group Golf Trip Vote — reply 1${trips.length >= 2 ? ", 2" : ""}${trips.length === 3 ? ", or 3" : ""}:`;
    const origin = typeof window !== "undefined" ? window.location.origin : "https://courses.ummerr.com";
    const items = trips.map((t, idx) => {
      const travelBit = t.travel ? ` · ${t.travel.label}` : "";
      const courses = t.courses.map((c) => c.name).join(" / ");
      return `${idx + 1}) ${t.title} (${t.stateName}, #${t.rank} · ${t.nights}N · ${t.feeLabel}/player${travelBit})\n   ${courses}\n   ${origin}/trips/${t.slug}`;
    });
    try {
      await navigator.clipboard.writeText(`${header}\n\n${items.join("\n\n")}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // ignore
    }
  }

  return (
    <>
      {/* Compact sticky comparison tray */}
      <div className="no-print fixed inset-x-0 bottom-0 z-40 border-t bg-[var(--slab-bg)] px-4 py-3 text-[#f7f4ec] shadow-2xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#ff9f76]">
              Compare ({trips.length}/3)
            </span>
            {trips.map((t) => (
              <span
                key={t.slug}
                className="inline-flex items-center gap-1.5 border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-[11px]"
              >
                <span>
                  #{t.rank} {t.title}
                </span>
                <button
                  type="button"
                  onClick={() => onRemove(t.slug)}
                  aria-label={`Remove ${t.title}`}
                  className="cursor-pointer text-[#e5dfd0] hover:text-white"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={copyPoll}
              className="cursor-pointer border border-white/30 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#f7f4ec] hover:border-white"
            >
              {copied ? "Vote Poll Copied ✓" : "Copy Group-Chat Vote"}
            </button>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              disabled={trips.length < 2}
              className="cursor-pointer border border-accent bg-accent px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-white disabled:opacity-45"
            >
              {open ? "Hide Comparison" : "Compare Side-by-Side"}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onClear();
              }}
              className="cursor-pointer font-mono text-[10px] uppercase tracking-[0.12em] text-[#e5dfd0] hover:text-white"
            >
              Clear
            </button>
          </div>
        </div>
      </div>

      {/* Side-by-side comparison drawer */}
      {open && trips.length >= 2 && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 sm:items-center sm:p-6"
          onClick={() => setOpen(false)}
        >
          <div
            className="max-h-[88vh] w-full max-w-5xl overflow-y-auto border bg-paper-0 p-5 shadow-2xl rule sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b pb-3 rule">
              <div>
                <p className="kicker">Head-To-Head Comparison</p>
                <h2 className="mt-1 font-serif text-[32px] leading-none text-ink-0">
                  Which weekend wins?
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={copyPoll}
                  className="cursor-pointer border border-ink-0 bg-ink-0 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-paper-0 hover:border-accent hover:bg-accent hover:text-white"
                >
                  {copied ? "Vote Poll Copied ✓" : "Copy Group-Chat Vote"}
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="cursor-pointer font-mono text-[11px] uppercase tracking-[0.14em] text-ink-2 hover:text-ink-0"
                >
                  Close ×
                </button>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left font-mono text-[12px]">
                <thead>
                  <tr className="border-b rule">
                    <th className="w-36 py-2 pr-3 text-[10px] uppercase tracking-[0.12em] text-ink-3">
                      Metric
                    </th>
                    {trips.map((t) => (
                      <th key={t.slug} className="px-3 py-2 align-top">
                        <p className="text-[10px] uppercase tracking-[0.12em] text-ink-3">
                          {t.stateName}
                        </p>
                        <Link
                          href={`/trips/${t.slug}`}
                          className="font-serif text-[22px] font-normal leading-tight text-ink-0 hover:text-accent-ink"
                        >
                          {t.title}
                        </Link>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  <tr>
                    <td className="py-2.5 pr-3 text-[10px] uppercase tracking-[0.12em] text-ink-3">
                      Overall Rank
                    </td>
                    {trips.map((t) => (
                      <td key={t.slug} className="px-3 py-2.5 font-semibold text-ink-0">
                        #{t.rank} · {t.score.toFixed(1)} ({t.scoreTier})
                      </td>
                    ))}
                  </tr>
                  {home && (
                    <tr>
                      <td className="py-2.5 pr-3 text-[10px] uppercase tracking-[0.12em] text-accent-ink">
                        From {home.label}
                      </td>
                      {trips.map((t) => (
                        <td key={t.slug} className="px-3 py-2.5 text-accent-ink">
                          <strong>For You #{t.personalRank}</strong> ·{" "}
                          {t.travel ? `${t.travel.label} (${t.travel.miles} mi)` : "—"}
                        </td>
                      ))}
                    </tr>
                  )}
                  <tr>
                    <td className="py-2.5 pr-3 text-[10px] uppercase tracking-[0.12em] text-ink-3">
                      Green Fees
                    </td>
                    {trips.map((t) => (
                      <td key={t.slug} className="px-3 py-2.5 text-ink-0">
                        {t.feeLabel}/player ({t.courses.length} rounds)
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-[10px] uppercase tracking-[0.12em] text-ink-3">
                      Course Spread
                    </td>
                    {trips.map((t) => (
                      <td key={t.slug} className="px-3 py-2.5 text-ink-1">
                        {t.spreadLabel}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-[10px] uppercase tracking-[0.12em] text-ink-3">
                      Airport &amp; Nights
                    </td>
                    {trips.map((t) => (
                      <td key={t.slug} className="px-3 py-2.5 text-ink-1">
                        {t.nights}N · Fly {t.airportCode} ({t.airportDrive})
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-[10px] uppercase tracking-[0.12em] text-ink-3">
                      4 Pillars
                    </td>
                    {trips.map((t) => (
                      <td key={t.slug} className="px-3 py-2.5 text-[11px] leading-5 text-ink-2">
                        Pedigree {t.components.pedigree.toFixed(1)} · Value{" "}
                        {t.components.value.toFixed(1)}
                        <br />
                        Logistics {t.components.logistics.toFixed(1)} · Season{" "}
                        {t.components.season.toFixed(1)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-[10px] uppercase tracking-[0.12em] text-ink-3">
                      Best Seasons
                    </td>
                    {trips.map((t) => (
                      <td key={t.slug} className="px-3 py-2.5 capitalize text-ink-1">
                        {t.seasons.join(", ")}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-[10px] uppercase tracking-[0.12em] text-ink-3">
                      Courses
                    </td>
                    {trips.map((t) => (
                      <td key={t.slug} className="px-3 py-2.5 text-[11px] leading-5 text-ink-0">
                        {t.courses.map((c) => (
                          <div key={c.name}>
                            {c.name} <span className="text-ink-3">({c.feeLabel})</span>
                          </div>
                        ))}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
