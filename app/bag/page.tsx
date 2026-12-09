import { Bag, type BasisView, type CourseMedians } from "../bag";
import type { ShotDot } from "../bag-chart";
import { Colophon } from "../colophon";
import { buildWedgeMatrix } from "@/lib/wedge-matrix";
import { courseClubDistances, shotRounds, type GarminShots } from "@/lib/garmin-shots";
import { buildSiteData } from "@/lib/site-data";
import { buildSources } from "@/lib/sources";
import {
  bagCoverage,
  buildBag,
  coverageGaps,
  detectGaps,
  medianRolloutYd,
  plotPoint,
  type DistanceBasis,
} from "@/lib/stats";

function courseMedians(g: GarminShots | null): CourseMedians | null {
  if (g === null) return null;
  const bearing = shotRounds(g);
  if (bearing.length === 0) return null;
  return { rounds: bearing.length, clubs: courseClubDistances(bearing) };
}

export const metadata = {
  title: "The Bag & Stock Yardage Card",
  description:
    "Stock carry and total yardages, dispersion plan view, gapping scorecard, wedge matrix, and What's In The Bag from Garmin Approach R50.",
  openGraph: {
    title: "The Bag & Stock Yardage Card — Mackenzie",
    description:
      "Stock carry and total yardages, dispersion plan view, gapping scorecard, wedge matrix, and What's In The Bag.",
  },
};

const BASES: DistanceBasis[] = ["carry", "total"];

export default function BagPage() {
  const { blocks, shots, sessions, bag: bagSpec, garminShots } = buildSiteData();

  const views = Object.fromEntries(
    BASES.map((basis) => {
      const bag = buildBag(shots, undefined, basis);
      const dots: ShotDot[] = shots
        .filter((s) => !s.isExcluded)
        .flatMap((s) => {
          const at = plotPoint(s, basis);
          return at ? [{ club: s.club, ...at }] : [];
        });
      return [
        basis,
        { bag, gaps: detectGaps(bag, undefined, bagSpec), dots } satisfies BasisView,
      ];
    }),
  ) as Record<DistanceBasis, BasisView>;

  return (
    <>
      <Bag
        views={views}
        sessionCount={sessions.length}
        shotCount={shots.length}
        excludedCount={shots.filter((s) => s.isExcluded).length}
        coverage={coverageGaps(shots)}
        rollout={[...medianRolloutYd(shots)]}
        clubs={bagSpec?.clubs ?? []}
        bagCoverage={bagCoverage(views.carry.bag, bagSpec)}
        course={courseMedians(garminShots)}
        wedgeMatrix={buildWedgeMatrix(shots, blocks, views.carry.bag)}
      />
      <div className="mx-auto max-w-6xl px-4 pb-6 sm:px-6">
        <Colophon
          sources={buildSources({ shots, sessions, garminShots }).filter(
            (s) => s.id === "range" || s.id === "watch",
          )}
          note={
            <>
              Cones show each club&rsquo;s p10–p90 aim angle across p25–p75 distance.
              Rollout is the median of <code>total − carry</code> per swing with both values
              measured; shots where the R50 copied carry verbatim into total are dropped on the
              total basis.
            </>
          }
        />
      </div>
    </>
  );
}
