"use client";

import { useState } from "react";
import type { LonLat } from "@/lib/tile-map";
import type { CourseScorecard } from "@/lib/trip-scorecards";
import { UnifiedFromAbove } from "./trip-map";

function defaultTeeIndex(card: CourseScorecard, expectedYards: number | null): number {
  if (!expectedYards || card.tees.length <= 1) return 0;
  let bestIdx = 0;
  let bestDiff = Math.abs(card.tees[0].total - expectedYards);
  for (let i = 1; i < card.tees.length; i++) {
    const diff = Math.abs(card.tees[i].total - expectedYards);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function NineTable({
  label,
  holes,
  par,
  yards,
  handicap,
  sumPar,
  sumYards,
  totalPar,
  totalYards,
}: {
  label: "Out" | "In";
  holes: number[];
  par: number[];
  yards: number[];
  handicap: number[] | null;
  sumPar: number;
  sumYards: number;
  totalPar?: number;
  totalYards?: number;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[340px] border-collapse font-mono text-[10px] tabular-nums">
        <thead>
          <tr className="border-b bg-paper-2 text-ink-3 rule">
            <th className="px-1.5 py-1 text-left font-medium uppercase tracking-[0.08em]">Hole</th>
            {holes.map((h) => (
              <th key={h} className="px-1 py-1 text-center font-semibold text-ink-1">
                {h}
              </th>
            ))}
            <th className="border-l px-1.5 py-1 text-center font-semibold uppercase text-ink-0 rule">
              {label}
            </th>
            {totalPar !== undefined && (
              <th className="border-l bg-ink-0 px-1.5 py-1 text-center font-semibold uppercase text-paper-0 rule">
                Tot
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          <tr className="border-b rule">
            <td className="px-1.5 py-1 text-left text-ink-3">Par</td>
            {par.map((p, idx) => (
              <td
                key={holes[idx]}
                className={`px-1 py-1 text-center ${
                  p === 3
                    ? "text-accent-ink font-medium"
                    : p >= 5
                      ? "font-semibold text-ink-0"
                      : "text-ink-1"
                }`}
              >
                {p}
              </td>
            ))}
            <td className="border-l px-1.5 py-1 text-center font-semibold text-ink-0 rule">
              {sumPar}
            </td>
            {totalPar !== undefined && (
              <td className="border-l bg-paper-2 px-1.5 py-1 text-center font-bold text-ink-0 rule">
                {totalPar}
              </td>
            )}
          </tr>
          <tr className={handicap ? "border-b rule" : ""}>
            <td className="px-1.5 py-1 text-left text-ink-3">Yds</td>
            {yards.map((y, idx) => (
              <td key={holes[idx]} className="px-1 py-1 text-center text-ink-0">
                {y}
              </td>
            ))}
            <td className="border-l px-1.5 py-1 text-center font-semibold text-ink-0 rule">
              {sumYards.toLocaleString("en-US")}
            </td>
            {totalYards !== undefined && (
              <td className="border-l bg-paper-2 px-1.5 py-1 text-center font-bold text-accent-ink rule">
                {totalYards.toLocaleString("en-US")}
              </td>
            )}
          </tr>
          {handicap && (
            <tr className="text-ink-3">
              <td className="px-1.5 py-0.5 text-left">Hcp</td>
              {handicap.map((h, idx) => (
                <td key={holes[idx]} className="px-1 py-0.5 text-center">
                  {h}
                </td>
              ))}
              <td className="border-l px-1.5 py-0.5 text-center rule">—</td>
              {totalPar !== undefined && (
                <td className="border-l bg-paper-2 px-1.5 py-0.5 text-center rule">—</td>
              )}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function CourseScorecardPanel({
  name,
  scorecard,
  expectedYards,
  mapPoint,
  mapPrecision,
}: {
  name: string;
  scorecard: CourseScorecard;
  expectedYards: number | null;
  mapPoint: LonLat | null;
  mapPrecision: string | null;
}) {
  const [teeIdx, setTeeIdx] = useState(() => defaultTeeIndex(scorecard, expectedYards));
  const [showMap, setShowMap] = useState(false);

  const tee = scorecard.tees[teeIdx] ?? scorecard.tees[0];
  const par3s = scorecard.par.filter((p) => p === 3).length;
  const par4s = scorecard.par.filter((p) => p === 4).length;
  const par5s = scorecard.par.filter((p) => p >= 5).length;

  let maxHole = 1;
  let maxYds = tee.yards[0];
  let minHole = 1;
  let minYds = tee.yards[0];
  tee.yards.forEach((y, idx) => {
    if (y > maxYds) {
      maxYds = y;
      maxHole = idx + 1;
    }
    if (y < minYds) {
      minYds = y;
      minHole = idx + 1;
    }
  });

  const canShowMap = mapPoint !== null && mapPrecision === "course_feature";

  return (
    <div className="mt-3 border bg-paper-0 rule">
      {/* Scorecard header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-paper-1 px-3 py-2 rule">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-0">
            Scorecard · Par {scorecard.parTotal} · {tee.total.toLocaleString("en-US")} yds
          </span>
          <span className="font-mono text-[10px] text-ink-3">
            ({par3s}×P3 · {par4s}×P4 · {par5s}×P5)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!showMap && scorecard.tees.length > 1 && (
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label={`Tee selection for ${name}`}>
              {scorecard.tees.map((t, i) => (
                <button
                  key={t.name}
                  type="button"
                  onClick={() => setTeeIdx(i)}
                  className={`cursor-pointer border px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] transition-colors ${
                    i === teeIdx
                      ? "border-ink-0 bg-ink-0 text-paper-0"
                      : "rule bg-paper-0 text-ink-2 hover:border-ink-0 hover:text-ink-0"
                  }`}
                >
                  {t.name} ({t.total.toLocaleString("en-US")})
                </button>
              ))}
            </div>
          )}

          {canShowMap && (
            <button
              type="button"
              onClick={() => setShowMap((v) => !v)}
              className="cursor-pointer border bg-paper-0 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-2 transition-colors rule hover:border-ink-0 hover:text-accent-ink"
            >
              {showMap ? "Scorecard" : "Aerial GPS"}
            </button>
          )}
        </div>
      </div>

      {showMap && mapPoint ? (
        <div className="mx-auto max-w-sm p-3">
          <UnifiedFromAbove point={mapPoint} name={name} precision={mapPrecision} />
        </div>
      ) : (
        <div className="divide-y rule">
          <div className={scorecard.holes === 18 ? "grid grid-cols-1 lg:grid-cols-2 lg:divide-x rule" : ""}>
            <NineTable
              label="Out"
              holes={[1, 2, 3, 4, 5, 6, 7, 8, 9]}
              par={scorecard.par.slice(0, 9)}
              yards={tee.yards.slice(0, 9)}
              handicap={scorecard.handicap ? scorecard.handicap.slice(0, 9) : null}
              sumPar={scorecard.parOut}
              sumYards={tee.out}
              totalPar={scorecard.holes === 9 ? scorecard.parTotal : undefined}
              totalYards={scorecard.holes === 9 ? tee.total : undefined}
            />
            {scorecard.holes === 18 && scorecard.parIn !== null && tee.in !== null && (
              <div className="border-t lg:border-t-0 rule">
                <NineTable
                  label="In"
                  holes={[10, 11, 12, 13, 14, 15, 16, 17, 18]}
                  par={scorecard.par.slice(9, 18)}
                  yards={tee.yards.slice(9, 18)}
                  handicap={scorecard.handicap ? scorecard.handicap.slice(9, 18) : null}
                  sumPar={scorecard.parIn}
                  sumYards={tee.in}
                  totalPar={scorecard.parTotal}
                  totalYards={tee.total}
                />
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 bg-paper-1/60 px-3 py-1.5 font-mono text-[9px] text-ink-3">
            <span>
              Longest #{maxHole} ({maxYds} yds) · Shortest #{minHole} ({minYds} yds) · Tee:{" "}
              <strong className="text-ink-1">{tee.name}</strong>
            </span>
            <a
              href={scorecard.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-accent-ink hover:underline"
            >
              Verified {scorecard.holes}-hole card · {scorecard.source} ↗
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
