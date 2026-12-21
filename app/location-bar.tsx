"use client";

import { useState } from "react";
import {
  QUICK_HUBS,
  resolveLocationQuery,
  reverseGeocode,
  useHomeLocation,
} from "./use-home-location";

/** Editorial "Tailor to your location" bar shared by /trips and /california.
 *  When a visitor enters their city, ZIP/postal code, airport code, or uses
 *  GPS, trips and course lists immediately re-rank and compute real drive vs
 *  flight estimates from their door. */
export function LocationBar({
  context = "trips",
}: {
  context?: "trips" | "california";
}) {
  const { home, setHome } = useHomeLocation();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    setBusy(true);
    setError(null);
    const loc = await resolveLocationQuery(input);
    setBusy(false);
    if (!loc) {
      setError(`Couldn't find "${input.trim()}" in the US or Canada.`);
      return;
    }
    setHome(loc);
    setInput("");
    setEditing(false);
  }

  function handleGps() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Browser geolocation isn't available here.");
      return;
    }
    setBusy(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const loc = await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
        setHome(loc);
        setBusy(false);
        setEditing(false);
      },
      () => {
        setBusy(false);
        setError("Location permission denied — type a city, ZIP, or airport code instead.");
      },
      { timeout: 8000 },
    );
  }

  const showForm = !home || editing;

  return (
    <div className="mt-6 border bg-paper-1 p-4 rule">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="stamp text-accent-ink">
            {home ? "Tailored To Your Location" : "Personalize By Location"}
          </span>
          {home ? (
            <span className="font-serif text-[22px] leading-none text-ink-0">
              {home.label}
            </span>
          ) : (
            <span className="text-[13px] text-ink-2">
              {context === "trips"
                ? "Add your city to see drivable weekends, quick flights, and a personalized ranking."
                : "Add your city to compute drive times and nearest-first rankings from your door (defaults to San Francisco)."}
            </span>
          )}
        </div>

        {home && (
          <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.14em]">
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="cursor-pointer text-ink-1 hover:text-accent-ink"
            >
              {editing ? "Close" : "Change city"}
            </button>
            <button
              type="button"
              onClick={() => {
                setHome(null);
                setEditing(false);
              }}
              className="cursor-pointer text-ink-3 hover:text-accent-ink"
            >
              Reset ×
            </button>
          </div>
        )}
      </div>

      {showForm && (
        <div className="mt-3 space-y-2.5">
          <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="City, ZIP/postal code, or airport (e.g. Austin TX, 10012, YYZ, Denver)…"
              aria-label="Your home city or ZIP code"
              className="min-w-[230px] flex-1 border bg-paper-0 px-3 py-1.5 font-mono text-[12px] text-ink-0 placeholder:text-ink-3 rule focus:border-ink-0 focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="cursor-pointer border border-ink-0 bg-ink-0 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-paper-0 transition-colors hover:border-accent hover:bg-accent hover:text-white disabled:opacity-50"
            >
              {busy ? "Locating…" : "Set Location"}
            </button>
            <button
              type="button"
              onClick={handleGps}
              disabled={busy}
              className="cursor-pointer border bg-paper-0 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-1 rule hover:border-ink-0 hover:text-accent-ink disabled:opacity-50"
            >
              Use GPS ◎
            </button>
          </form>

          {error && <p className="font-mono text-[11px] text-accent-ink">{error}</p>}

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-3">
              Quick pick:
            </span>
            {QUICK_HUBS.map((hub) => (
              <button
                key={hub.short}
                type="button"
                onClick={() => {
                  setHome({ label: hub.label, lat: hub.lat, lon: hub.lon });
                  setEditing(false);
                  setError(null);
                }}
                className={`cursor-pointer border px-2 py-0.5 font-mono text-[10px] transition-colors ${
                  home?.label === hub.label
                    ? "border-accent bg-accent text-white"
                    : "rule bg-paper-0 text-ink-2 hover:border-ink-0 hover:text-ink-0"
                }`}
              >
                {hub.short}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
