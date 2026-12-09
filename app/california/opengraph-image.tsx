import { joinCalifornia100 } from "@/lib/california100";
import { loadCalifornia100, loadFacilityIndex } from "@/lib/load";
import { OG_SIZE, posterOgImage } from "../og-card";

export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  const file = loadCalifornia100();
  const idx = loadFacilityIndex();
  const list = file && idx ? joinCalifornia100(file, idx.bySlug, idx.capturedAt) : null;

  return posterOgImage({
    kicker: "California Public 100",
    headline: list ? `${list.played} of 100 Played.` : "California 100.",
    deck: list?.nextUp
      ? `Next up from SF: ${list.nextUp.entry.name} (#${list.nextUp.entry.rank}). Plus ${list.trips.length} ready-to-book weekend golf trips.`
      : "The hundred best public-access courses in California, joined to the record with nine weekend trips.",
    photoFile: "torrey-pines-cliffs.jpg",
    stats: [
      { label: "Played", value: list ? `${list.played}/100` : "—", accent: true },
      { label: "Top 25", value: list ? `${list.top25Played}/25` : "—" },
      { label: "Top 50", value: list ? `${list.top50Played}/50` : "—" },
      { label: "Trips", value: list ? `${list.trips.length}` : "—" },
    ],
  });
}
