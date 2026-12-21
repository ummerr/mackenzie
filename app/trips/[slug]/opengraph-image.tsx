import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { photoCredit, tripFeeLine } from "@/lib/california100";
import { loadAllTrips } from "../bits";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamicParams = false;

const PAPER = "#f7f4ec";
const PAPER_DIM = "#e5dfd0";
const ACCENT = "#ff6b35";

export function generateStaticParams() {
  const { all } = loadAllTrips();
  return all.trips.map((t) => ({ slug: t.trip.slug }));
}

function heroData(basePath: string, file: string): string | null {
  try {
    const dir = basePath === "/california/photos" ? ["california", "photos"] : ["trips", "photos"];
    const bytes = readFileSync(join(process.cwd(), "public", ...dir, file));
    return `data:image/jpeg;base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { all } = loadAllTrips();
  const t = all.bySlug.get(slug);
  if (!t) return new Response("Not found", { status: 404 });

  const fee = tripFeeLine(t.fee);
  const hero = t.photos.hero;
  const src = hero ? heroData(t.photos.basePath, hero.file) : null;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: "#161a15",
          color: PAPER,
        }}
      >
        {src && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt=""
            width={1200}
            height={630}
            style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 630, objectFit: "cover" }}
          />
        )}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 630,
            background:
              "linear-gradient(to top, rgba(10,12,10,0.92) 0%, rgba(10,12,10,0.55) 45%, rgba(10,12,10,0.12) 100%)",
          }}
        />
        <div style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 12, background: ACCENT }} />
        <div
          style={{
            position: "absolute",
            top: 36,
            left: 56,
            right: 56,
            display: "flex",
            justifyContent: "space-between",
            fontSize: 19,
            letterSpacing: "0.16em",
            color: PAPER_DIM,
          }}
        >
          <span>{t.stateMeta.name.toUpperCase()} · GOLF TRIP</span>
          <span>
            {t.trip.nights} NIGHTS · FLY {t.trip.airport.code}
            {fee === "—" ? "" : ` · ${fee} A HEAD`}
          </span>
        </div>
        <div
          style={{
            position: "absolute",
            left: 56,
            right: 56,
            bottom: 44,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              fontFamily: "serif",
              fontSize: 84,
              lineHeight: 0.96,
              letterSpacing: "-0.01em",
              textShadow: "0 2px 18px rgba(0,0,0,0.75)",
            }}
          >
            {t.trip.title}
          </div>
          <div
            style={{
              marginTop: 14,
              fontSize: 25,
              color: PAPER_DIM,
              lineHeight: 1.25,
              textShadow: "0 1px 10px rgba(0,0,0,0.85)",
            }}
          >
            {t.trip.tagline}
          </div>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 24,
              marginTop: 22,
              fontSize: 22,
              textShadow: "0 1px 10px rgba(0,0,0,0.85)",
            }}
          >
            {t.courses.map((c, idx) => (
              <div key={c.slug} style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ color: ACCENT, fontSize: 17 }}>
                  {c.caRank ? `#${c.caRank}` : `0${idx + 1}`}
                </span>
                <span>{c.name}</span>
              </div>
            ))}
          </div>
        </div>
        {hero && (
          <div style={{ position: "absolute", right: 56, bottom: 16, fontSize: 13, color: PAPER_DIM, opacity: 0.85 }}>
            {photoCredit(hero)}
          </div>
        )}
      </div>
    ),
    { ...size },
  );
}
