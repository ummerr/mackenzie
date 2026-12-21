import type { Metadata } from "next";
import { loadHistory } from "@/lib/load";
import { SectionBar } from "../../section-bar";
import { ShareButton } from "../../share-button";
import { TripCard } from "../trips";
import { loadTrips } from "./bits";

export const metadata: Metadata = {
  title: "Weekend Golf Trips — California 100",
  description:
    "Nine golf weekends with friends across the California Public 100: the courses, the airport, where to sleep, and the day-by-day plan.",
  openGraph: {
    title: "California 100 Weekend Trips — Mackenzie",
    description:
      "Nine golf weekends with friends: the courses, the airport, where to sleep, and the plan.",
  },
};

export default function TripsPage() {
  const { file, list, bits } = loadTrips();
  const history = loadHistory();

  if (!list || !file?.trips) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <p className="stamp text-ink-3">no trips on this checkout</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <SectionBar
        tabs={[
          { href: "/trips", label: "US & Canada" },
          { href: "/california/trips", label: `California (${list.trips.length})`, active: true },
          { href: "/california", label: "CA Public 100" },
          {
            href: "/courses",
            label: `Played Map${history ? ` (${history.facilities})` : ""}`,
            native: true,
          },
        ]}
        right={
          <ShareButton
            path="/california/trips"
            title="California 100 Weekend Golf Trips — Mackenzie"
            text="Nine ready-to-book golf weekends across California — courses, airports, hotels, and driving routes."
            label="Share All Trips"
          />
        }
      />

      <p className="kicker">Send To The Group Chat</p>
      <h1 className="display-poster mt-2 text-ink-0">Weekend Trips.</h1>
      <p className="deck mt-4 max-w-2xl">
        Nine ready-to-book golf weekends across California — two or three public standouts
        anchored around one home base, complete with airports, lodging, and a day-by-day plan.
      </p>

      <ol className="mt-8 space-y-6">
        {list.trips.map((t) => (
          <TripCard key={t.trip.slug} t={t} {...bits(t)} />
        ))}
      </ol>
    </div>
  );
}
