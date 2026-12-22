import { OG_SIZE, posterOgImage } from "../../og-card";
import { loadTrips } from "./bits";

export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  const { list } = loadTrips();
  const trips = list?.trips ?? [];
  const totalCourses = trips.reduce((sum, t) => sum + t.rows.length, 0);

  return posterOgImage({
    kicker: "California Golf Trips",
    headline: `${trips.length} California Weekends.`,
    deck: "Ready-to-book public golf trips built straight from the California Public 100 — Monterey, Santa Cruz, Truckee, Coachella, San Diego, and Ojai.",
    photoFile: "pebble-beach-18th.jpg",
    photoDir: "california",
    footer: "courses.ummerr.com/california/trips",
    stats: [
      { label: "Trips", value: String(trips.length), accent: true },
      { label: "CA 100 Courses", value: String(totalCourses) },
      { label: "Format", value: "2–3 Nights" },
      { label: "Access", value: "Public" },
    ],
  });
}
