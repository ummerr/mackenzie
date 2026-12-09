import { buildSiteData } from "@/lib/site-data";
import { OG_SIZE, posterOgImage } from "../og-card";

export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  const { plan } = buildSiteData();
  const top = plan.ledger[0];
  const idx = plan.yours.index;

  return posterOgImage({
    kicker: "Break 80 Playbook",
    headline: idx !== null ? `${idx.toFixed(1)} to ~${plan.target.indexApprox}.` : "Break 80.",
    deck: top
      ? `#1 stroke saver: ${top.label} (${top.strokes ?? "—"} strokes/rd). Every gap priced against sourced 5-index benchmarks.`
      : "Every stroke between the record and a 79, priced by area against sourced benchmarks.",
    stats: [
      { label: "Index Gap", value: plan.indexGap !== null ? `${plan.indexGap.toFixed(1)}` : "—", accent: true },
      { label: "#1 Saver", value: top?.strokes !== null && top ? `${top.strokes} str` : "—" },
      { label: "Free Rules", value: `${plan.rules.length}` },
      { label: "5-Idx <80", value: plan.target.breakShare ? `${plan.target.breakShare.value}%` : "—" },
    ],
  });
}
