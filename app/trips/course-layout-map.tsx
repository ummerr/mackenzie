"use client";

import { useEffect, useMemo, useState } from "react";
import { centerMosaic, ESRI_IMAGERY, tileUrl, type LonLat } from "@/lib/tile-map";
import {
  projectLayoutToSvg,
  type LayoutGeoJSON,
  type TripLayoutMeta,
} from "@/lib/trip-layouts";

const MONO = "Geist Mono, ui-monospace, Menlo, monospace";

/* Architectural routing print palette (Alister MacKenzie / modernist broadsheet).
 * Adapts cleanly via CSS custom properties or light/dark-safe archival tones. */
function FramedAerial({
  point,
  name,
  width = 760,
  height = 420,
}: {
  point: LonLat;
  name: string;
  width?: number;
  height?: number;
}) {
  const m = centerMosaic(point, 15, width, height);
  const clipId = `aerial-${name.replace(/[^a-z0-9]/gi, "").slice(0, 14)}`;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="block h-auto w-full bg-paper-2"
      role="img"
      aria-label={`${name} aerial course view`}
    >
      <clipPath id={clipId}>
        <rect width={width} height={height} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        {m.tiles.map((t) => (
          <image
            key={`${t.z}/${t.x}/${t.y}`}
            href={tileUrl(ESRI_IMAGERY, t)}
            x={t.left}
            y={t.top}
            width={256}
            height={256}
          />
        ))}
        {/* Subtle editorial warm vignette so aerial matches the print frame */}
        <rect width={width} height={height} fill="rgba(20,25,20,0.12)" />
      </g>
      {/* Minimalist North arrow */}
      <g transform={`translate(${width - 30}, 28)`}>
        <circle r={13} fill="rgba(20,25,20,0.72)" stroke="rgba(246,242,232,0.45)" strokeWidth={1} />
        <path d="M0,-7 L3.5,3 L0,0.5 L-3.5,3 Z" fill="#f6f2e8" />
        <text
          y={11}
          textAnchor="middle"
          fill="#f6f2e8"
          fontFamily={MONO}
          fontSize={7}
          fontWeight={600}
        >
          N
        </text>
      </g>
    </svg>
  );
}

export function CourseLayoutMap({
  slug,
  name,
  par,
  yards,
  layoutMeta,
  point,
  precision,
  activeHole = null,
  onSelectHole,
}: {
  slug: string;
  name: string;
  par?: number | null;
  yards?: number | null;
  layoutMeta: TripLayoutMeta | null;
  point: LonLat | null;
  precision: string | null;
  activeHole?: number | null;
  onSelectHole?: (hole: number | null) => void;
}) {
  const hasVector = Boolean(layoutMeta);
  const hasAerial = Boolean(point && precision === "course_feature");
  const [mode, setMode] = useState<"layout" | "aerial">(hasVector ? "layout" : "aerial");
  const [geojson, setGeojson] = useState<LayoutGeoJSON | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!layoutMeta) return;
    let cancelled = false;
    fetch(`/data/trip-layouts/${layoutMeta.file}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data: LayoutGeoJSON) => {
        if (!cancelled) setGeojson(data);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [layoutMeta]);

  const projected = useMemo(
    () => (geojson ? projectLayoutToSvg(geojson, 760, 420, 32) : null),
    [geojson],
  );

  if (!hasVector && !hasAerial) return null;

  const effectiveMode =
    mode === "layout" && hasVector && !failed ? "layout" : hasAerial ? "aerial" : "layout";

  return (
    <figure className="mt-3 border bg-paper-0 rule">
      {/* Architectural header strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-paper-1 px-3 py-1.5 rule">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[10px]">
          <span className="font-semibold uppercase tracking-[0.14em] text-ink-0">
            {effectiveMode === "layout" ? "Course Layout" : "Aerial View"}
          </span>
          {layoutMeta && effectiveMode === "layout" && (
            <span className="text-ink-3">
              {layoutMeta.greens} greens · {layoutMeta.fairways} fairways
              {layoutMeta.bunkers > 0 ? ` · ${layoutMeta.bunkers} bunkers` : ""}
              {layoutMeta.holes > 0 ? ` · ${layoutMeta.holes} routed holes` : ""}
            </span>
          )}
          {activeHole !== null && effectiveMode === "layout" && (
            <span className="bg-accent px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-white">
              Hole {activeHole}
            </span>
          )}
        </div>

        {hasVector && hasAerial && (
          <div
            className="inline-flex border rule"
            role="group"
            aria-label={`Map view mode for ${name}`}
          >
            <button
              type="button"
              onClick={() => setMode("layout")}
              className={`cursor-pointer px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] transition-colors ${
                effectiveMode === "layout"
                  ? "bg-ink-0 text-paper-0"
                  : "bg-paper-0 text-ink-2 hover:text-ink-0"
              }`}
            >
              Layout
            </button>
            <button
              type="button"
              onClick={() => setMode("aerial")}
              className={`cursor-pointer border-l px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] transition-colors rule ${
                effectiveMode === "aerial"
                  ? "bg-ink-0 text-paper-0"
                  : "bg-paper-0 text-ink-2 hover:text-ink-0"
              }`}
            >
              Aerial
            </button>
          </div>
        )}
      </div>

      {/* Main canvas */}
      {effectiveMode === "aerial" && point ? (
        <FramedAerial point={point} name={name} />
      ) : !projected ? (
        <div className="flex aspect-[760/420] items-center justify-center bg-paper-0 font-mono text-[11px] text-ink-3">
          {failed ? "Layout geometry unavailable" : `Drawing ${name} routing…`}
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${projected.width} ${projected.height}`}
          className="block h-auto w-full select-none bg-[#f6f2e8] dark:bg-[#141914]"
          role="img"
          aria-label={`${name} architectural course layout map`}
          onClick={(e) => {
            if (e.target === e.currentTarget && onSelectHole) onSelectHole(null);
          }}
        >
          {/* Subtle architectural registration corner ticks */}
          <g stroke="currentColor" className="text-ink-3/25" strokeWidth={1} fill="none">
            <path d="M12,24 V12 H24" />
            <path d={`M${projected.width - 24},12 H${projected.width - 12} V24`} />
            <path d={`M12,${projected.height - 24} V${projected.height - 12} H24`} />
            <path
              d={`M${projected.width - 24},${projected.height - 12} H${projected.width - 12} V${projected.height - 24}`}
            />
          </g>

          {/* Grounded OSM course polygons */}
          <g>
            {projected.polygons.map((poly, idx) => {
              if (poly.k === "water") {
                return (
                  <path
                    key={`w-${idx}`}
                    d={poly.d}
                    className="fill-[#a8c0cd] stroke-[#7c99a8] dark:fill-[#264557] dark:stroke-[#3a6278]"
                    strokeWidth={0.8}
                  />
                );
              }
              if (poly.k === "fairway") {
                return (
                  <path
                    key={`f-${idx}`}
                    d={poly.d}
                    className="fill-[#c7d8ba] stroke-[#9fb490] dark:fill-[#253a28] dark:stroke-[#36543a]"
                    strokeWidth={0.7}
                  />
                );
              }
              if (poly.k === "tee") {
                return (
                  <path
                    key={`t-${idx}`}
                    d={poly.d}
                    className="fill-[#8ea682] stroke-[#5b7052] dark:fill-[#3e6144] dark:stroke-[#5e8b62]"
                    strokeWidth={0.6}
                  />
                );
              }
              if (poly.k === "bunker") {
                return (
                  <path
                    key={`b-${idx}`}
                    d={poly.d}
                    className="fill-[#eadcc2] stroke-[#bfa982] dark:fill-[#c7b38b] dark:stroke-[#8f7c58]"
                    strokeWidth={0.7}
                  />
                );
              }
              if (poly.k === "green") {
                return (
                  <path
                    key={`g-${idx}`}
                    d={poly.d}
                    className="fill-[#56895c] stroke-[#2f5434] dark:fill-[#4e9159] dark:stroke-[#78ba82]"
                    strokeWidth={0.9}
                  />
                );
              }
              if (poly.k === "clubhouse") {
                return (
                  <path
                    key={`c-${idx}`}
                    d={poly.d}
                    className="fill-[#4d4a44] stroke-[#141914] dark:fill-[#b9b3a6] dark:stroke-[#f6f2e8]"
                    strokeWidth={0.8}
                  />
                );
              }
              return null;
            })}
          </g>

          {/* Hole routing centrelines + numbered badges (synced with scorecard) */}
          <g>
            {projected.holes.map((h, idx) => {
              const isSelected = activeHole !== null && h.ref === activeHole;
              return (
                <g
                  key={`h-${h.ref ?? idx}-${idx}`}
                  className={h.ref && onSelectHole ? "cursor-pointer" : ""}
                  onMouseEnter={() => {
                    if (h.ref && onSelectHole) onSelectHole(h.ref);
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (h.ref && onSelectHole) {
                      onSelectHole(activeHole === h.ref ? null : h.ref);
                    }
                  }}
                >
                  <path
                    d={h.d}
                    fill="none"
                    stroke={isSelected ? "#ff5a1f" : "#141914"}
                    className={isSelected ? "" : "dark:stroke-[#e5dfd0]"}
                    strokeOpacity={isSelected ? 0.95 : 0.36}
                    strokeWidth={isSelected ? 2.4 : 1.1}
                    strokeDasharray={isSelected ? undefined : "3 3"}
                  />
                  {h.ref !== null && (
                    <g transform={`translate(${h.mid.x.toFixed(1)}, ${h.mid.y.toFixed(1)})`}>
                      <circle
                        r={isSelected ? 9.5 : 7.5}
                        fill={isSelected ? "#ff5a1f" : "#f6f2e8"}
                        stroke={isSelected ? "#ffffff" : "#141914"}
                        strokeWidth={isSelected ? 1.5 : 1}
                      />
                      <text
                        y={3}
                        textAnchor="middle"
                        fill={isSelected ? "#ffffff" : "#141914"}
                        fontFamily={MONO}
                        fontSize={isSelected ? 9 : 7.5}
                        fontWeight={700}
                      >
                        {h.ref}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>

          {/* Minimalist North Arrow (top-right) */}
          <g transform={`translate(${projected.width - 32}, 32)`}>
            <path d="M0,-10 L4,4 L0,1 L-4,4 Z" className="fill-[#141914] dark:fill-[#f6f2e8]" />
            <text
              y={14}
              textAnchor="middle"
              className="fill-[#57544c] dark:fill-[#b9b3a6]"
              fontFamily={MONO}
              fontSize={8}
              fontWeight={600}
            >
              N
            </text>
          </g>

          {/* True geodesic Yardage Scale Bar (bottom-left) */}
          <g transform={`translate(24, ${projected.height - 22})`}>
            <line
              x1={0}
              y1={0}
              x2={projected.scalePx}
              y2={0}
              className="stroke-[#141914] dark:stroke-[#f6f2e8]"
              strokeWidth={1.5}
            />
            <line x1={0} y1={-4} x2={0} y2={4} className="stroke-[#141914] dark:stroke-[#f6f2e8]" strokeWidth={1.2} />
            <line
              x1={projected.scalePx / 2}
              y1={-3}
              x2={projected.scalePx / 2}
              y2={3}
              className="stroke-[#141914] dark:stroke-[#f6f2e8]"
              strokeWidth={1}
            />
            <line
              x1={projected.scalePx}
              y1={-4}
              x2={projected.scalePx}
              y2={4}
              className="stroke-[#141914] dark:stroke-[#f6f2e8]"
              strokeWidth={1.2}
            />
            <text
              x={0}
              y={-7}
              className="fill-[#57544c] dark:fill-[#b9b3a6]"
              fontFamily={MONO}
              fontSize={8}
            >
              0
            </text>
            <text
              x={projected.scalePx}
              y={-7}
              textAnchor="end"
              className="fill-[#57544c] dark:fill-[#b9b3a6]"
              fontFamily={MONO}
              fontSize={8}
            >
              {projected.scaleYards} yds
            </text>
          </g>

          {/* Colophon stamp (bottom-right) */}
          <text
            x={projected.width - 24}
            y={projected.height - 18}
            textAnchor="end"
            className="fill-[#57544c] dark:fill-[#b9b3a6]"
            fontFamily={MONO}
            fontSize={8.5}
            letterSpacing="0.08em"
          >
            {name.toUpperCase()}
            {par ? ` · PAR ${par}` : ""}
            {yards ? ` · ${yards.toLocaleString("en-US")} YDS` : ""}
          </text>
        </svg>
      )}

      {/* Legend & attribution footer */}
      <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t bg-paper-1/60 px-3 py-1.5 font-mono text-[9px] text-ink-3 rule">
        {effectiveMode === "layout" ? (
          <>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2 w-2 border border-[#9fb490] bg-[#c7d8ba]" />
                Fairway
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2 w-2 border border-[#2f5434] bg-[#56895c]" />
                Green
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2 w-2 border border-[#bfa982] bg-[#eadcc2]" />
                Bunker
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2 w-2 border border-[#7c99a8] bg-[#a8c0cd]" />
                Water
              </span>
              {layoutMeta && layoutMeta.holes > 0 && onSelectHole && (
                <span className="text-ink-2">· Hover or click any hole to sync with scorecard</span>
              )}
            </span>
            <span>Geometry © OpenStreetMap contributors</span>
          </>
        ) : (
          <>
            <span>{name} · Aerial satellite view</span>
            <span>Imagery © Esri, Maxar, Earthstar Geographics</span>
          </>
        )}
      </figcaption>
    </figure>
  );
}
