import { eighteenHole, puttsPerRound } from "@/lib/round-history";
import { buildSiteData } from "@/lib/site-data";
import { OG_SIZE, posterOgImage } from "../og-card";

export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  const { roundHistory: h } = buildSiteData();
  const idx = h?.handicapIndex ?? null;
  const best = h?.differentials.length
    ? h.differentials.reduce((a, b) => (b.differential < a.differential ? b : a))
    : null;
  const scored = h ? eighteenHole(h) : [];
  const pp = puttsPerRound(scored.filter((r) => r.putts !== null));

  return posterOgImage({
    kicker: "Career Arc · Five Seasons",
    headline: idx !== null ? `23.9 to ${idx.toFixed(1)}.` : "The Rounds.",
    deck: h
      ? `${h.rounds.length} posted rounds from ${h.rounds[0]?.date.slice(0, 4)} to ${h.rounds[h.rounds.length - 1]?.date.slice(0, 4)} — differentials, recent form, and Garmin S70 GPS shot traces.`
      : "Five seasons of scorecards, career arc, and shot-by-shot watch traces.",
    stats: [
      { label: "Index", value: idx !== null ? idx.toFixed(1) : "—", accent: true },
      { label: "Rounds", value: h ? `${h.rounds.length}` : "—" },
      { label: "Best Diff", value: best ? `${best.differential}` : "—" },
      { label: "Putts / Rd", value: pp !== null ? pp.toFixed(1) : "—" },
    ],
  });
}
