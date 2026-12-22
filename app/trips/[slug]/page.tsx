import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { tripFeeLine } from "@/lib/california100";
import { loadHistory, loadTripLayoutsIndex, loadTripScorecards } from "@/lib/load";
import { rankAllTrips, tripCourseSpread } from "@/lib/trip-ranking";
import { SectionBar } from "../../section-bar";
import { loadAllTrips } from "../bits";
import { UsTripFull } from "../trip-views";

export const dynamicParams = false;

export function generateStaticParams() {
  const { all } = loadAllTrips();
  return all.trips.map((t) => ({ slug: t.trip.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { all } = loadAllTrips();
  const t = all.bySlug.get(slug);
  if (!t) return { title: "Golf Trip" };

  const rankings = rankAllTrips(all.trips);
  const score = rankings.get(t.trip.slug);
  const spread = tripCourseSpread(t.stops);
  const courses = t.courses.map((c) => c.name).join(", ");
  const fee = tripFeeLine(t.fee);
  const rankPrefix = score ? `#${score.rank} ` : "";
  const tierBit = score ? `${score.tier}-Tier (${score.total.toFixed(1)}/100) · ` : "";
  const description = `${tierBit}${spread.label} · ${t.trip.nights} nights · Fly ${t.trip.airport.code} (${t.trip.airport.drive})${fee === "—" ? "" : ` · ${fee} green fees`}. ${courses}.`;
  const ogTitle = `${rankPrefix}${t.trip.title} — ${t.stateMeta.name} Golf Trip`;

  return {
    title: ogTitle,
    description,
    alternates: { canonical: `/trips/${t.trip.slug}` },
    openGraph: {
      title: ogTitle,
      description,
      type: "article",
      url: `/trips/${t.trip.slug}`,
      siteName: "Mackenzie",
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description,
    },
  };
}

export default async function UsTripDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { all } = loadAllTrips();
  const history = loadHistory();
  const scorecardsFile = loadTripScorecards();
  const layoutsIndex = loadTripLayoutsIndex();
  const t = all.bySlug.get(slug);
  if (!t) notFound();

  const scorecards: Record<string, NonNullable<typeof scorecardsFile>["scorecards"][string]> = {};
  const layouts: Record<string, NonNullable<typeof layoutsIndex>["layouts"][string]> = {};
  for (const c of t.courses) {
    const sc = scorecardsFile?.scorecards[c.slug];
    if (sc) scorecards[c.slug] = sc;
    const lo = layoutsIndex?.layouts[c.slug];
    if (lo) layouts[c.slug] = lo;
  }

  const rankings = rankAllTrips(all.trips);
  const score = rankings.get(t.trip.slug) ?? null;

  const moreInState = (all.byState.get(t.trip.state) ?? []).filter(
    (other) => other.trip.slug !== t.trip.slug,
  );
  const nearbyTrips = all.trips.filter(
    (other) => other.trip.state !== t.trip.state && other.stateMeta.region === t.stateMeta.region,
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <SectionBar
        tabs={[
          { href: "/trips", label: `US & Canada (${all.trips.length})`, active: true },
          {
            href: `/trips?state=${t.trip.state}`,
            label: `${t.stateMeta.name} (${(all.byState.get(t.trip.state) ?? []).length})`,
          },
          { href: "/california", label: "CA Public 100" },
          {
            href: "/courses",
            label: `Played Map${history ? ` (${history.facilities})` : ""}`,
            native: true,
          },
        ]}
      />
      <UsTripFull
        t={t}
        score={score}
        totalTrips={all.trips.length}
        scorecards={scorecards}
        layouts={layouts}
        moreInState={moreInState}
        nearbyTrips={nearbyTrips}
      />
    </div>
  );
}
