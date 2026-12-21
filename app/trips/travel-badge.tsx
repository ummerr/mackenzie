"use client";

import { estimateTravel, personalizedTripScore } from "@/lib/trip-ranking";
import { useHomeLocation } from "../use-home-location";

export function TripTravelBadge({
  lat,
  lon,
  airportDriveMin,
  overallScore,
}: {
  lat: number | null;
  lon: number | null;
  airportDriveMin: number;
  overallScore: number;
}) {
  const { home } = useHomeLocation();
  if (!home || lat === null || lon === null) return null;

  const travel = estimateTravel(home, { lat, lon }, airportDriveMin);
  const forYou = personalizedTripScore(overallScore, travel);

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-l-[3px] border-accent bg-paper-2 px-3.5 py-2 font-mono text-[11px]">
      <span className="text-ink-0">
        From <strong>{home.label}</strong>: <strong>{travel.label}</strong> ({travel.miles.toLocaleString("en-US")} mi
        {travel.mode === "drive" ? " — drivable weekend" : ""})
      </span>
      <span className="text-accent-ink">
        For You score <strong>{forYou.toFixed(1)}</strong> · Reach {travel.reachScore.toFixed(1)}/10
      </span>
    </div>
  );
}
