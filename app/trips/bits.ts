import { joinCalifornia100 } from "@/lib/california100";
import {
  loadCalifornia100,
  loadCalifornia100Geo,
  loadCalifornia100Photos,
  loadFacilityIndex,
  loadUsTrips,
  loadUsTripsGeo,
  loadUsTripsPhotos,
} from "@/lib/load";
import { joinAllUsTrips } from "@/lib/us-trips";

/** Load and join all 50 states of golf trips (California's 9 from
 *  california-100.json + the other 49 states from us-trips.json) against
 *  the golfer's played-facility spine. */
export function loadAllTrips() {
  const caFile = loadCalifornia100();
  const index = loadFacilityIndex();
  const california =
    caFile && index ? joinCalifornia100(caFile, index.bySlug, index.capturedAt) : null;
  const caGeo = loadCalifornia100Geo();
  const caPhotos = loadCalifornia100Photos();
  const usFile = loadUsTrips();
  const usGeo = loadUsTripsGeo();
  const usPhotos = loadUsTripsPhotos();

  const all = joinAllUsTrips({
    california,
    caGeo,
    caPhotos,
    usFile,
    usGeo,
    usPhotos,
    facilities: index?.bySlug ?? new Map(),
  });

  return { all, caFile, usFile };
}
