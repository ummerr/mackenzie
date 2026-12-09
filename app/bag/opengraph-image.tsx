import { short } from "@/lib/clubs";
import { buildSiteData } from "@/lib/site-data";
import { OG_SIZE, posterOgImage } from "../og-card";

export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  const { profiles, gaps, sessions, shots } = buildSiteData();
  const drawn = profiles.filter((p) => !p.suppressed && p.medianDistanceYd !== null);
  const longest = drawn[0];
  const shortest = drawn[drawn.length - 1];
  const span =
    longest && shortest
      ? `${Math.round(shortest.medianDistanceYd!)}–${Math.round(longest.medianDistanceYd!)} yd`
      : "—";
  const worst =
    gaps
      .filter((g) => !g.suppressed && (g.verdict === "hole" || g.verdict === "inverted"))
      .sort((a, b) => Math.abs(b.gapYd ?? 0) - Math.abs(a.gapYd ?? 0))[0] ?? null;

  return posterOgImage({
    kicker: "Stock Yardage Card · R50",
    headline: "The Bag.",
    deck: worst
      ? `${drawn.length} clubs measured across ${sessions.length} range sessions. Largest carry hole: ${Math.abs(worst.gapYd ?? 0).toFixed(1)} yd (${short(worst.longer)} → ${short(worst.shorter)}).`
      : `${drawn.length} clubs measured across ${sessions.length} range sessions on Garmin Approach R50.`,
    stats: [
      { label: "Carry Span", value: span, accent: true },
      { label: "Measured", value: `${drawn.length} clubs` },
      { label: "Worst Gap", value: worst ? `${Math.abs(worst.gapYd ?? 0).toFixed(1)} yd` : "Clean" },
      { label: "Shots", value: `${shots.filter((s) => !s.isExcluded).length}` },
    ],
  });
}
