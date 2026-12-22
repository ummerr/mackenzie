import { loadScoutCourses } from "@/lib/load";
import { OG_SIZE, posterOgImage } from "../og-card";

export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  const courses = loadScoutCourses();
  const holes = courses.reduce((sum, c) => sum + c.holes.length, 0);

  return posterOgImage({
    kicker: "Hole-by-Hole Scout",
    headline: "Course Strategy.",
    deck: "Tee-to-green yardage books, target lines, miss-side guardrails, and stock-yardage club plans built for breaking 80.",
    photoFile: "pebble-beach-18th.jpg",
    photoDir: "california",
    footer: "courses.ummerr.com/scout",
    stats: [
      { label: "Courses", value: String(courses.length || 2), accent: true },
      { label: "Holes Mapped", value: String(holes || 36) },
      { label: "Focus", value: "Miss Side" },
      { label: "Target", value: "Break 80" },
    ],
  });
}
