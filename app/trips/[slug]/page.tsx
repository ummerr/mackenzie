import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { tripFeeLine } from "@/lib/california100";
import { loadHistory } from "@/lib/load";
import { rankAllTrips } from "@/lib/trip-ranking";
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
  const courses = t.courses.map((c) => c.name).join(", ");
  const description = `${t.trip.tagline}. ${courses}. Fly ${t.trip.airport.code}, ${t.trip.nights} nights, green fees ${tripFeeLine(t.fee)} a head.`;
  return {
    title: `${t.trip.title} — ${t.stateMeta.name} Golf Trip`,
    description,
    openGraph: { title: `${t.trip.title} (${t.stateMeta.name})`, description, type: "article" },
    twitter: { card: "summary_large_image", title: t.trip.title, description },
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
  const t = all.bySlug.get(slug);
  if (!t) notFound();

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
        moreInState={moreInState}
        nearbyTrips={nearbyTrips}
      />
    </div>
  );
}
