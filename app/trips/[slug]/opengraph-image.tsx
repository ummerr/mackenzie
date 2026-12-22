import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { photoCredit, tripFeeLine } from "@/lib/california100";
import { rankAllTrips, tripCourseSpread } from "@/lib/trip-ranking";
import { loadInstrumentSerif } from "../../og-card";
import { loadAllTrips } from "../bits";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamicParams = false;

const PAPER = "#f6f2e8";
const PAPER_DIM = "#dfd8c8";
const ACCENT = "#ff5a1f";
const RULE = "rgba(246, 242, 232, 0.24)";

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

  const font = await loadInstrumentSerif();
  const serifFace = font ? "Instrument Serif" : "serif";

  const rankings = rankAllTrips(all.trips);
  const score = rankings.get(t.trip.slug);
  const spread = tripCourseSpread(t.stops);
  const fee = tripFeeLine(t.fee);
  const hero = t.photos.hero;
  const src = hero ? heroData(t.photos.basePath, hero.file) : null;

  const titleLen = t.trip.title.length;
  const titleSize = titleLen > 34 ? 62 : titleLen > 24 ? 74 : 88;
  const isElite = score && score.tier === "S";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          position: "relative",
          background: "#141914",
          color: PAPER,
          padding: "40px 56px 38px",
        }}
      >
        {src && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt=""
            width={1200}
            height={630}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 1200,
              height: 630,
              objectFit: "cover",
            }}
          />
        )}

        {/* Dual editorial scrim for crisp contrast top & bottom */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 630,
            background:
              "linear-gradient(180deg, rgba(12,15,12,0.78) 0%, rgba(12,15,12,0.22) 34%, rgba(12,15,12,0.72) 64%, rgba(12,15,12,0.96) 100%)",
          }}
        />

        {/* Vermilion modernist top rule */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 10,
            background: ACCENT,
          }}
        />

        {/* Top masthead bar: MACKENZIE flagstick + State + Power Rank pill */}
        <div
          style={{
            position: "relative",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <svg width="22" height="22" viewBox="0 0 24 24">
              <path d="M5 20.5h14" stroke={PAPER_DIM} strokeWidth="2.2" />
              <path d="M9.5 20.5V3.5" stroke={PAPER} strokeWidth="2.2" />
              <path d="M10.5 3.8 20 7.4 10.5 11z" fill={ACCENT} />
            </svg>
            <div
              style={{
                display: "flex",
                fontFamily: serifFace,
                fontSize: 28,
                letterSpacing: "0.04em",
                lineHeight: 1,
              }}
            >
              <span style={{ color: PAPER }}>MAC</span>
              <span style={{ color: ACCENT }}>KENZIE</span>
            </div>
            <span style={{ color: RULE, fontSize: 18 }}>|</span>
            <span
              style={{
                fontSize: 16,
                letterSpacing: "0.18em",
                color: PAPER_DIM,
              }}
            >
              {t.stateMeta.name.toUpperCase()} · GOLF TRIP
            </span>
          </div>

          {score && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                background: isElite ? ACCENT : "rgba(20, 25, 20, 0.84)",
                border: isElite ? `1px solid ${ACCENT}` : `1px solid ${RULE}`,
                padding: "8px 16px",
                fontSize: 16,
                letterSpacing: "0.14em",
                color: isElite ? "#ffffff" : PAPER,
              }}
            >
              <span style={{ fontWeight: 700 }}>
                #{score.rank} OF {all.trips.length}
              </span>
              <span style={{ opacity: 0.6 }}>·</span>
              <span>{score.tier} TIER</span>
              <span style={{ opacity: 0.6 }}>·</span>
              <span>{score.total.toFixed(1)}</span>
            </div>
          )}
        </div>

        {/* Bottom editorial block: Title + Tagline + Courses + Vignelli Ledger */}
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              fontFamily: serifFace,
              fontSize: titleSize,
              lineHeight: 0.94,
              letterSpacing: "-0.015em",
              color: PAPER,
              textShadow: "0 2px 18px rgba(0,0,0,0.7)",
            }}
          >
            {t.trip.title}
          </div>

          <div
            style={{
              marginTop: 10,
              fontSize: 22,
              color: PAPER_DIM,
              lineHeight: 1.28,
              maxWidth: 1040,
              textShadow: "0 1px 10px rgba(0,0,0,0.8)",
            }}
          >
            {t.trip.tagline}
          </div>

          {/* Numbered course lineup */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 22,
              marginTop: 18,
              fontSize: 20,
              color: PAPER,
            }}
          >
            {t.courses.map((c, idx) => (
              <div key={c.slug} style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ color: ACCENT, fontSize: 15, letterSpacing: "0.08em" }}>
                  {c.caRank ? `#${c.caRank}` : `0${idx + 1}`}
                </span>
                <span>{c.name}</span>
              </div>
            ))}
          </div>

          {/* 4-column Vignelli logistics strip */}
          <div
            style={{
              display: "flex",
              borderTop: `1px solid ${RULE}`,
              marginTop: 22,
              paddingTop: 16,
            }}
          >
            {[
              {
                label: "DURATION",
                value: `${t.trip.nights} night${t.trip.nights === 1 ? "" : "s"} · ${t.courses.length} rounds`,
              },
              {
                label: "AIRPORT",
                value: `Fly ${t.trip.airport.code} (${t.trip.airport.drive})`,
              },
              {
                label: "COURSE LOOP",
                value: spread.label,
              },
              {
                label: "GREEN FEES",
                value: fee === "—" ? "Varies" : `${fee} / player`,
                accent: true,
              },
            ].map((item, i) => (
              <div
                key={item.label}
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  borderLeft: i > 0 ? `1px solid ${RULE}` : "none",
                  paddingLeft: i > 0 ? 20 : 0,
                  paddingRight: 12,
                }}
              >
                <span style={{ fontSize: 11, letterSpacing: "0.18em", color: PAPER_DIM, opacity: 0.8 }}>
                  {item.label}
                </span>
                <span
                  style={{
                    marginTop: 4,
                    fontSize: 19,
                    color: item.accent ? ACCENT : PAPER,
                  }}
                >
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {hero && (
          <div
            style={{
              position: "absolute",
              right: 56,
              bottom: 10,
              fontSize: 11,
              color: PAPER_DIM,
              opacity: 0.72,
            }}
          >
            {photoCredit(hero)}
          </div>
        )}
      </div>
    ),
    {
      ...size,
      fonts: font
        ? [{ name: "Instrument Serif", data: font, style: "normal", weight: 400 }]
        : undefined,
    },
  );
}
