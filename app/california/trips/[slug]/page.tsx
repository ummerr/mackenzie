import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { tripFeeLine } from "@/lib/california100";
import { loadHistory } from "@/lib/load";
import { SectionBar } from "../../../section-bar";
import { TripFull } from "../../trips";
import { loadTrips } from "../bits";

export const dynamicParams = false;

export function generateStaticParams() {
  const { list } = loadTrips();
  return (list?.trips ?? []).map((t) => ({ slug: t.trip.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { list } = loadTrips();
  const t = list?.trips.find((x) => x.trip.slug === slug);
  if (!t) return { title: "Trip" };
  const courses = t.rows.map((r) => r.entry.name).join(", ");
  const description = `${t.trip.tagline}. ${courses}. Fly ${t.trip.airport.code}, ${t.trip.nights} nights, green fees ${tripFeeLine(t.fee)} a head.`;
  return {
    title: `${t.trip.title} — California 100 Trip`,
    description,
    openGraph: { title: t.trip.title, description, type: "article" },
    twitter: { card: "summary_large_image", title: t.trip.title, description },
  };
}

export default async function TripPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { list, bits } = loadTrips();
  const history = loadHistory();
  const t = list?.trips.find((x) => x.trip.slug === slug);
  if (!t) notFound();

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <SectionBar
        tabs={[
          { href: "/california", label: "CA Public 100" },
          { href: "/california/trips", label: `Weekend Trips (${list?.trips.length ?? 9})`, active: true },
          {
            href: "/courses",
            label: `Played Map${history ? ` (${history.facilities})` : ""}`,
            native: true,
          },
        ]}
      />
      <TripFull t={t} {...bits(t)} />
    </div>
  );
}
