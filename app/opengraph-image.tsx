import { joinCalifornia100 } from "@/lib/california100";
import { loadCalifornia100, loadFacilityIndex, loadHistory } from "@/lib/load";
import { buildSiteData } from "@/lib/site-data";
import { OG_SIZE, posterOgImage } from "./og-card";

export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  const d = buildSiteData();
  const history = loadHistory();
  const caFile = loadCalifornia100();
  const facIdx = loadFacilityIndex();
  const ca = caFile && facIdx ? joinCalifornia100(caFile, facIdx.bySlug, facIdx.capturedAt) : null;

  const idx = d.plan.yours.index;
  const top = d.plan.ledger[0];
  const rounds = d.roundHistory?.rounds.length ?? 0;

  return posterOgImage({
    kicker: "Golfer Dossier",
    headline: "Chasing 79.",
    deck: top
      ? `Down from 23.9 to ${idx ?? "—"}. Biggest lever: ${top.label.toLowerCase()} (${top.strokes ?? "—"} strokes/round).`
      : "Break-80 playbook, launch-monitor yardages, five seasons of rounds, and the California Public 100.",
    photoFile: "pebble-beach-18th.jpg",
    stats: [
      { label: "Index", value: idx !== null ? idx.toFixed(1) : "—", accent: true },
      { label: "Courses", value: history ? String(history.facilities) : "—" },
      { label: "Rounds", value: rounds ? String(rounds) : "—" },
      { label: "CA 100", value: ca ? `${ca.played}/100` : "—" },
    ],
  });
}
