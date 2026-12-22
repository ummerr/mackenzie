import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/* Shared Editorial Modernist Poster OG card generator (1200x630).
 * Fetches real TTF bytes for Instrument Serif (omitting modern UA so Google
 * Fonts returns TTF rather than woff2), stamps the Paul Rand flagstick emblem
 * and MAC/KENZIE wordmark, and lays stats into a full-width Vignelli grid. */

export const OG_SIZE = { width: 1200, height: 630 };

const INK = "#141914";
const PAPER = "#f6f2e8";
const MUTED = "#b9b3a6";
const ACCENT = "#ff5a1f";
const RULE = "rgba(246, 242, 232, 0.2)";

export interface OgStat {
  label: string;
  value: string;
  accent?: boolean;
}

let cachedSerifPromise: Promise<ArrayBuffer | null> | null = null;

/** Fetch and cache Instrument Serif TTF bytes once per build/process for Satori / next/og. */
export function loadInstrumentSerif(): Promise<ArrayBuffer | null> {
  if (!cachedSerifPromise) {
    cachedSerifPromise = (async () => {
      try {
        /* Legacy Safari UA causes Google Fonts CSS2 to emit a .ttf URL, which
         * Satori / next/og parses reliably (woff2 is rejected by Satori). */
        const css = await fetch(
          "https://fonts.googleapis.com/css2?family=Instrument+Serif&display=swap",
          {
            headers: {
              "User-Agent":
                "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8) AppleWebKit/533.21.1",
            },
          },
        ).then((r) => r.text());
        const url = css.match(/src: url\(([^)]+)\) format\('(?:truetype|opentype)'\)/)?.[1];
        if (!url) return null;
        return await fetch(url).then((r) => r.arrayBuffer());
      } catch {
        return null;
      }
    })();
  }
  return cachedSerifPromise;
}

function photoDataUrl(
  file: string | null | undefined,
  photoDir: "california" | "trips" = "california",
): string | null {
  if (!file) return null;
  try {
    const bytes = readFileSync(join(process.cwd(), "public", photoDir, "photos", file));
    return `data:image/jpeg;base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function posterOgImage({
  kicker,
  headline,
  deck,
  stats,
  photoFile,
  photoDir = "california",
  footer = "courses.ummerr.com",
}: {
  kicker: string;
  headline: string;
  deck: string;
  stats: OgStat[];
  photoFile?: string | null;
  photoDir?: "california" | "trips";
  footer?: string;
}) {
  const font = await loadInstrumentSerif();
  const serifFace = font ? "Instrument Serif" : "serif";
  const bgSrc = photoDataUrl(photoFile, photoDir);
  const shownStats = stats.slice(0, 4);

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
          background: INK,
          color: PAPER,
          padding: "46px 60px 44px",
        }}
      >
        {bgSrc && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={bgSrc}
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
              opacity: 0.36,
            }}
          />
        )}
        {bgSrc && (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 1200,
              height: 630,
              background:
                "linear-gradient(180deg, rgba(20,25,20,0.82) 0%, rgba(20,25,20,0.66) 45%, rgba(20,25,20,0.95) 100%)",
            }}
          />
        )}

        {/* Vermilion modernist top bar */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 12,
            background: ACCENT,
          }}
        />

        {/* Top broadsheet dateline with Paul Rand flagstick emblem */}
        <div
          style={{
            position: "relative",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: `1px solid ${RULE}`,
            paddingBottom: 18,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <svg width="24" height="24" viewBox="0 0 24 24">
              <path d="M5 20.5h14" stroke={MUTED} strokeWidth="2.2" />
              <path d="M9.5 20.5V3.5" stroke={PAPER} strokeWidth="2.2" />
              <path d="M10.5 3.8 20 7.4 10.5 11z" fill={ACCENT} />
            </svg>
            <div
              style={{
                display: "flex",
                fontFamily: serifFace,
                fontSize: 30,
                letterSpacing: "0.04em",
                lineHeight: 1,
              }}
            >
              <span style={{ color: PAPER }}>MAC</span>
              <span style={{ color: ACCENT }}>KENZIE</span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 15, letterSpacing: "0.16em", color: MUTED }}>
            <span>{kicker.toUpperCase()}</span>
            <span style={{ color: RULE }}>|</span>
            <span>{footer.toUpperCase()}</span>
          </div>
        </div>

        {/* Monumental headline + standfirst */}
        <div style={{ position: "relative", display: "flex", flexDirection: "column", marginTop: 8 }}>
          <div
            style={{
              fontFamily: serifFace,
              fontSize: headline.length > 26 ? 78 : 102,
              lineHeight: 0.9,
              letterSpacing: "-0.02em",
              color: PAPER,
            }}
          >
            {headline}
          </div>
          <div
            style={{
              marginTop: 18,
              fontSize: 24,
              lineHeight: 1.35,
              color: MUTED,
              maxWidth: 980,
            }}
          >
            {deck}
          </div>
        </div>

        {/* Full-width 4-column Vignelli stat ledger */}
        <div
          style={{
            position: "relative",
            display: "flex",
            borderTop: `2px solid ${RULE}`,
            paddingTop: 22,
          }}
        >
          {shownStats.map((s, i) => {
            const isLong = s.value.length > 9;
            return (
              <div
                key={s.label}
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  borderLeft: i > 0 ? `1px solid ${RULE}` : "none",
                  paddingLeft: i > 0 ? 28 : 0,
                  paddingRight: 16,
                }}
              >
                <span style={{ fontSize: 13, letterSpacing: "0.16em", color: MUTED }}>
                  {s.label.toUpperCase()}
                </span>
                <span
                  style={{
                    marginTop: 8,
                    fontFamily: serifFace,
                    fontSize: isLong ? 38 : 54,
                    lineHeight: 0.95,
                    color: s.accent ? ACCENT : PAPER,
                  }}
                >
                  {s.value}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: font ? [{ name: "Instrument Serif", data: font, style: "normal", weight: 400 }] : undefined,
    },
  );
}
