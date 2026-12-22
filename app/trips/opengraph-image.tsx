import { rankAllTrips } from "@/lib/trip-ranking";
import { OG_SIZE, posterOgImage } from "../og-card";
import { loadAllTrips } from "./bits";

export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  const { all } = loadAllTrips();
  const rankings = rankAllTrips(all.trips);
  const topTrip =
    all.trips.find((t) => rankings.get(t.trip.slug)?.rank === 1) ?? all.trips[0];

  return posterOgImage({
    kicker: "US & Canada Golf Trips",
    headline: `${all.trips.length} Golf Weekends.`,
    deck: `All ${all.statesCovered} US states and ${all.provincesCovered} Canadian provinces ranked #1–#${all.trips.length} — with personalized travel times, course loops, and weekend budgets from your home city.`,
    photoFile: topTrip?.photos.hero?.file ?? "bandon-dunes-pilgrimage.jpg",
    photoDir: topTrip?.photos.basePath === "/california/photos" ? "california" : "trips",
    footer: "courses.ummerr.com/trips",
    stats: [
      { label: "Jurisdictions", value: `${all.statesCovered}+${all.provincesCovered}`, accent: true },
      { label: "Ranked Trips", value: String(all.trips.length) },
      { label: "Public Courses", value: String(all.totalCourses) },
      { label: "#1 Ranked", value: "Bandon" },
    ],
  });
}
