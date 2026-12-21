"use client";

import { useCallback, useEffect, useState } from "react";
import type { HomeLocation } from "@/lib/trip-ranking";

const STORAGE_KEY = "mackenzie.homeLocation.v1";
const EVENT_NAME = "mackenzie:home-location";

export interface HubPreset extends HomeLocation {
  short: string;
  aliases: string[];
}

export const HUB_PRESETS: readonly HubPreset[] = [
  { short: "San Francisco", label: "San Francisco, CA", lat: 37.7749, lon: -122.4194, aliases: ["sf", "sfo", "bay area", "san francisco"] },
  { short: "Los Angeles", label: "Los Angeles, CA", lat: 34.0522, lon: -118.2437, aliases: ["la", "lax", "los angeles"] },
  { short: "New York", label: "New York, NY", lat: 40.7128, lon: -74.006, aliases: ["nyc", "jfk", "lga", "ewr", "new york", "manhattan"] },
  { short: "Chicago", label: "Chicago, IL", lat: 41.8781, lon: -87.6298, aliases: ["ord", "mdw", "chi", "chicago"] },
  { short: "Austin", label: "Austin, TX", lat: 30.2672, lon: -97.7431, aliases: ["aus", "austin"] },
  { short: "Dallas", label: "Dallas, TX", lat: 32.7767, lon: -96.797, aliases: ["dfw", "dal", "dallas"] },
  { short: "Seattle", label: "Seattle, WA", lat: 47.6062, lon: -122.3321, aliases: ["sea", "seattle"] },
  { short: "Denver", label: "Denver, CO", lat: 39.7392, lon: -104.9903, aliases: ["den", "denver"] },
  { short: "Boston", label: "Boston, MA", lat: 42.3601, lon: -71.0589, aliases: ["bos", "boston"] },
  { short: "Atlanta", label: "Atlanta, GA", lat: 33.749, lon: -84.388, aliases: ["atl", "atlanta"] },
  { short: "Phoenix", label: "Phoenix, AZ", lat: 33.4484, lon: -112.074, aliases: ["phx", "phoenix", "scottsdale"] },
  { short: "Miami", label: "Miami, FL", lat: 25.7617, lon: -80.1918, aliases: ["mia", "fll", "miami"] },
  { short: "Toronto", label: "Toronto, ON", lat: 43.6532, lon: -79.3832, aliases: ["yyz", "toronto"] },
  { short: "Vancouver", label: "Vancouver, BC", lat: 49.2827, lon: -123.1207, aliases: ["yvr", "vancouver"] },
  { short: "Montreal", label: "Montréal, QC", lat: 45.5017, lon: -73.5673, aliases: ["yul", "montreal", "montréal"] },
  { short: "Calgary", label: "Calgary, AB", lat: 51.0447, lon: -114.0719, aliases: ["yyc", "calgary"] },
  { short: "Washington DC", label: "Washington, DC", lat: 38.9072, lon: -77.0369, aliases: ["dc", "dca", "iad", "washington"] },
  { short: "San Diego", label: "San Diego, CA", lat: 32.7157, lon: -117.1611, aliases: ["san", "san diego"] },
  { short: "Nashville", label: "Nashville, TN", lat: 36.1627, lon: -86.7816, aliases: ["bna", "nashville"] },
  { short: "Charlotte", label: "Charlotte, NC", lat: 35.2271, lon: -80.8431, aliases: ["clt", "charlotte"] },
  { short: "Minneapolis", label: "Minneapolis, MN", lat: 44.9778, lon: -93.265, aliases: ["msp", "minneapolis"] },
  { short: "Portland", label: "Portland, OR", lat: 45.5152, lon: -122.6784, aliases: ["pdx", "portland"] },
  { short: "Houston", label: "Houston, TX", lat: 29.7604, lon: -95.3698, aliases: ["iah", "hou", "houston"] },
  { short: "Philadelphia", label: "Philadelphia, PA", lat: 39.9526, lon: -75.1652, aliases: ["phl", "philly", "philadelphia"] },
  { short: "Detroit", label: "Detroit, MI", lat: 42.3314, lon: -83.0458, aliases: ["dtw", "detroit"] },
  { short: "Salt Lake City", label: "Salt Lake City, UT", lat: 40.7608, lon: -111.891, aliases: ["slc", "salt lake"] },
  { short: "Las Vegas", label: "Las Vegas, NV", lat: 36.1699, lon: -115.1398, aliases: ["las", "vegas", "las vegas"] },
];

export const QUICK_HUBS = HUB_PRESETS.slice(0, 14);

function readStored(): HomeLocation | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<HomeLocation>;
    if (
      typeof parsed.label === "string" &&
      parsed.label.length > 0 &&
      typeof parsed.lat === "number" &&
      Number.isFinite(parsed.lat) &&
      typeof parsed.lon === "number" &&
      Number.isFinite(parsed.lon)
    ) {
      return { label: parsed.label, lat: parsed.lat, lon: parsed.lon };
    }
  } catch {
    // ignore corrupted storage
  }
  return null;
}

export function writeHomeLocation(loc: HomeLocation | null) {
  if (typeof window === "undefined") return;
  try {
    if (loc) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(loc));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage may be unavailable
  }
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: loc }));
}

export function useHomeLocation(): {
  home: HomeLocation | null;
  setHome: (loc: HomeLocation | null) => void;
} {
  const [home, setHomeState] = useState<HomeLocation | null>(null);

  useEffect(() => {
    setHomeState(readStored());
    const onCustom = (e: Event) => {
      const ce = e as CustomEvent<HomeLocation | null>;
      setHomeState(ce.detail ?? null);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setHomeState(readStored());
    };
    window.addEventListener(EVENT_NAME, onCustom);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EVENT_NAME, onCustom);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const setHome = useCallback((loc: HomeLocation | null) => {
    setHomeState(loc);
    writeHomeLocation(loc);
  }, []);

  return { home, setHome };
}

/** Resolve a user-entered city, ZIP/postal code, or airport code into a HomeLocation.
 *  Checks instant local presets first, then falls back to Esri ArcGIS World Geocoder. */
export async function resolveLocationQuery(raw: string): Promise<HomeLocation | null> {
  const q = raw.trim();
  if (!q) return null;
  const lower = q.toLowerCase();
  const preset = HUB_PRESETS.find(
    (h) =>
      h.short.toLowerCase() === lower ||
      h.label.toLowerCase() === lower ||
      h.aliases.includes(lower),
  );
  if (preset) return { label: preset.label, lat: preset.lat, lon: preset.lon };

  try {
    const url = new URL(
      "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates",
    );
    url.searchParams.set("SingleLine", q);
    url.searchParams.set("f", "json");
    url.searchParams.set("maxLocations", "1");
    url.searchParams.set("countryCode", "USA,CAN");
    url.searchParams.set("outFields", "City,RegionAbbr,Match_addr");
    const res = await fetch(url.toString());
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: {
        address?: string;
        location?: { x: number; y: number };
        attributes?: { City?: string; RegionAbbr?: string; Match_addr?: string };
      }[];
    };
    const cand = data.candidates?.[0];
    if (!cand?.location) return null;
    const city = cand.attributes?.City;
    const reg = cand.attributes?.RegionAbbr;
    const label =
      city && reg
        ? `${city}, ${reg}`
        : cand.attributes?.Match_addr || cand.address || q;
    return {
      label,
      lat: Number(cand.location.y.toFixed(4)),
      lon: Number(cand.location.x.toFixed(4)),
    };
  } catch {
    return null;
  }
}

export async function reverseGeocode(lat: number, lon: number): Promise<HomeLocation> {
  try {
    const url = new URL(
      "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode",
    );
    url.searchParams.set("location", `${lon},${lat}`);
    url.searchParams.set("f", "json");
    const res = await fetch(url.toString());
    if (res.ok) {
      const data = (await res.json()) as {
        address?: { City?: string; RegionAbbr?: string; Region?: string };
      };
      const city = data.address?.City;
      const reg = data.address?.RegionAbbr || data.address?.Region;
      if (city && reg) return { label: `${city}, ${reg}`, lat, lon };
      if (city) return { label: city, lat, lon };
    }
  } catch {
    // fallback below
  }
  return { label: `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`, lat, lon };
}
