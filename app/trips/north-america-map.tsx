"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ESRI_NATGEO, fitMosaic, tileUrl, type LonLat } from "@/lib/tile-map";
import type { ExplorerTrip } from "./explorer";

type MapViewKey =
  | "continent"
  | "west"
  | "mountain"
  | "midwest"
  | "south"
  | "east"
  | "canada"
  | "pacific";

interface MapViewPreset {
  key: MapViewKey;
  label: string;
  /** Bounding corners [SW, NE] used to frame the National Geographic atlas tiles. */
  bounds: [LonLat, LonLat];
  maxZoom: number;
}

const VIEWS: readonly MapViewPreset[] = [
  {
    key: "continent",
    label: "US & Canada",
    bounds: [
      { lat: 25.0, lon: -126.0 },
      { lat: 53.5, lon: -60.0 },
    ],
    maxZoom: 4,
  },
  {
    key: "west",
    label: "West Coast",
    bounds: [
      { lat: 32.5, lon: -125.0 },
      { lat: 50.5, lon: -115.0 },
    ],
    maxZoom: 6,
  },
  {
    key: "mountain",
    label: "Mountain & Desert",
    bounds: [
      { lat: 31.5, lon: -119.5 },
      { lat: 49.0, lon: -103.5 },
    ],
    maxZoom: 6,
  },
  {
    key: "midwest",
    label: "Midwest",
    bounds: [
      { lat: 36.5, lon: -104.0 },
      { lat: 48.5, lon: -81.5 },
    ],
    maxZoom: 6,
  },
  {
    key: "south",
    label: "South & Gulf",
    bounds: [
      { lat: 25.5, lon: -100.0 },
      { lat: 38.5, lon: -76.5 },
    ],
    maxZoom: 6,
  },
  {
    key: "east",
    label: "East Coast",
    bounds: [
      { lat: 36.5, lon: -82.5 },
      { lat: 46.5, lon: -67.5 },
    ],
    maxZoom: 6,
  },
  {
    key: "canada",
    label: "Canada",
    bounds: [
      { lat: 42.5, lon: -125.5 },
      { lat: 55.5, lon: -55.0 },
    ],
    maxZoom: 5,
  },
  {
    key: "pacific",
    label: "Hawaii & Alaska",
    bounds: [
      { lat: 19.0, lon: -160.5 },
      { lat: 62.5, lon: -148.0 },
    ],
    maxZoom: 4,
  },
];

const WIDTH = 1100;
const HEIGHT = 560;
const CREDIT_ATLAS =
  "National Geographic, Esri, Garmin, HERE, UNEP-WCMC, USGS, NASA, ESA, METI, NRCAN, GEBCO, NOAA";

export function NorthAmericaMap({
  trips,
  selectedState,
  onSelectState,
  home = null,
}: {
  trips: ExplorerTrip[];
  selectedState: string | null;
  onSelectState: (code: string | null) => void;
  home?: { label: string; lat: number; lon: number } | null;
}) {
  const [viewKey, setViewKey] = useState<MapViewKey>("continent");
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);

  const preset = VIEWS.find((v) => v.key === viewKey) ?? VIEWS[0];

  const mosaic = useMemo(
    () =>
      fitMosaic(preset.bounds, WIDTH, HEIGHT, {
        pad: 0.04,
        maxZoom: preset.maxZoom,
      }),
    [preset],
  );

  const homePx = useMemo(() => {
    if (!home) return null;
    const p = mosaic.project({ lat: home.lat, lon: home.lon });
    if (p.x < -10 || p.x > WIDTH + 10 || p.y < -10 || p.y > HEIGHT + 10) return null;
    return p;
  }, [home, mosaic]);

  const pins = useMemo(() => {
    const out: {
      trip: ExplorerTrip;
      x: number;
      y: number;
      inFrame: boolean;
    }[] = [];
    for (const trip of trips) {
      if (trip.lat === null || trip.lon === null) continue;
      const p = mosaic.project({ lat: trip.lat, lon: trip.lon });
      const inFrame = p.x >= -12 && p.x <= WIDTH + 12 && p.y >= -12 && p.y <= HEIGHT + 12;
      out.push({ trip, x: p.x, y: p.y, inFrame });
    }
    // Draw non-selected regional first, then flagships, then played, then hovered on top
    out.sort((a, b) => {
      const rank = (t: ExplorerTrip) =>
        (t.slug === hoveredSlug ? 100 : 0) +
        (t.state === selectedState ? 40 : 0) +
        (t.played > 0 ? 20 : 0) +
        (t.tier === "flagship" ? 10 : 0);
      return rank(a.trip) - rank(b.trip);
    });
    return out;
  }, [trips, mosaic, hoveredSlug, selectedState]);

  const activeTrip = useMemo(() => {
    if (hoveredSlug) return trips.find((t) => t.slug === hoveredSlug) ?? null;
    if (selectedState) return trips.find((t) => t.state === selectedState) ?? null;
    return null;
  }, [trips, hoveredSlug, selectedState]);

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Map region">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              type="button"
              role="tab"
              aria-selected={viewKey === v.key}
              onClick={() => setViewKey(v.key)}
              className={`cursor-pointer border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors ${
                viewKey === v.key
                  ? "border-ink-0 bg-ink-0 text-paper-0"
                  : "rule bg-paper-1 text-ink-2 hover:border-ink-0 hover:text-ink-0"
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#b8420f]" /> Played
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#161a15]" /> Flagship
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-[#5a6357]" /> Regional
          </span>
        </div>
      </div>

      <div className="relative overflow-hidden border bg-paper-2 rule">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="block h-auto w-full select-none"
          role="img"
          aria-label="Interactive North America golf trip atlas map"
        >
          <clipPath id="na-atlas-clip">
            <rect width={WIDTH} height={HEIGHT} />
          </clipPath>
          <g clipPath="url(#na-atlas-clip)">
            {mosaic.tiles.map((t) => (
              <image
                key={`${t.z}/${t.x}/${t.y}`}
                href={tileUrl(ESRI_NATGEO, t)}
                x={t.left}
                y={t.top}
                width={256}
                height={256}
              />
            ))}
            {pins.map(({ trip, x, y, inFrame }) => {
              if (!inFrame) return null;
              const isHovered = hoveredSlug === trip.slug;
              const isSelected = selectedState === trip.state;
              const isPlayed = trip.played > 0;
              const isFlagship = trip.tier === "flagship";
              const r = isHovered ? 10 : isSelected ? 8.5 : isPlayed ? 7.5 : isFlagship ? 6.5 : 5;
              const fill = isPlayed
                ? "#b8420f"
                : isSelected
                  ? "#b8420f"
                  : isFlagship
                    ? "#161a15"
                    : "#4d564b";
              return (
                <g
                  key={trip.slug}
                  transform={`translate(${x.toFixed(1)},${y.toFixed(1)})`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredSlug(trip.slug)}
                  onMouseLeave={() => setHoveredSlug(null)}
                  onClick={() => onSelectState(selectedState === trip.state ? null : trip.state)}
                >
                  <circle r={r + 4} fill="transparent" />
                  <circle
                    r={r + 1.8}
                    fill="#f7f4ec"
                    fillOpacity={isHovered || isSelected ? 1 : 0.92}
                  />
                  <circle r={r} fill={fill} />
                  {isHovered && (
                    <circle
                      r={r + 5}
                      fill="none"
                      stroke="#b8420f"
                      strokeWidth={1.8}
                      strokeOpacity={0.8}
                    />
                  )}
                </g>
              );
            })}
            {homePx && home && (
              <g transform={`translate(${homePx.x.toFixed(1)},${homePx.y.toFixed(1)})`}>
                <circle r={13} fill="#2563eb" fillOpacity={0.22} />
                <circle r={8} fill="#f7f4ec" />
                <circle r={6} fill="#2563eb" />
                <text
                  y={-12}
                  textAnchor="middle"
                  fill="#161a15"
                  stroke="#f7f4ec"
                  strokeWidth={3}
                  paintOrder="stroke"
                  fontFamily="Geist Mono, ui-monospace, monospace"
                  fontSize={10}
                  fontWeight={700}
                >
                  YOU
                </text>
              </g>
            )}
          </g>
        </svg>

        {/* Floating editorial preview card on hover or state selection */}
        {activeTrip && (
          <div className="border-t bg-paper-0/95 p-3 backdrop-blur-sm rule sm:absolute sm:bottom-3 sm:left-3 sm:max-w-md sm:border sm:shadow-lg">
            <div className="flex items-start gap-3">
              {activeTrip.heroSrc && (
                <img
                  src={activeTrip.heroSrc}
                  alt={activeTrip.heroAlt}
                  width={96}
                  height={64}
                  className="h-16 w-24 shrink-0 border object-cover rule"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-3">
                  {activeTrip.stateName}
                  {activeTrip.country === "CA" ? " · Canada" : ""} · {activeTrip.nights}N · Fly{" "}
                  {activeTrip.airportCode}
                </p>
                <p className="mt-0.5 truncate font-serif text-[20px] leading-tight text-ink-0">
                  {activeTrip.title}
                </p>
                <p className="mt-0.5 truncate font-mono text-[10px] text-ink-2">
                  {activeTrip.courses.map((c) => c.name).join(" · ")}
                </p>
                <div className="mt-1.5 flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.12em]">
                  <span className="text-ink-2">
                    {activeTrip.feeLabel === "—" ? `${activeTrip.courseCount} rounds` : `${activeTrip.feeLabel}/player`}
                  </span>
                  <Link
                    href={`/trips/${activeTrip.slug}`}
                    className="font-semibold text-accent-ink hover:underline"
                  >
                    Open full guide →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <p className="mt-1.5 flex flex-wrap justify-between gap-x-3 font-mono text-[10px] leading-4 text-ink-3">
        <span>
          Hover any pin to preview · click a pin to filter its state or province ·{" "}
          {trips.length} trips plotted
        </span>
        <span>map {CREDIT_ATLAS}</span>
      </p>
    </div>
  );
}
