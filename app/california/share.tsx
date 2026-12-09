"use client";

import { useState } from "react";

/* Group-chat share bar for California 100 weekend trips.
 * "Copy Group-Chat Pitch" puts a ready-to-send 6-line iMessage/WhatsApp brief
 * (courses, fees, airport, lodging, Google Maps route, and link) straight on
 * the clipboard; mobile Share pre-fills the same pitch in the native sheet. */

export function ShareTrip({
  path,
  title,
  pitch,
  directions,
  compact = false,
}: {
  path: string;
  title: string;
  pitch?: string;
  directions: string | null;
  compact?: boolean;
}) {
  const [said, setSaid] = useState<string | null>(null);
  const fullUrl = () =>
    typeof window === "undefined" ? path : `${window.location.origin}${path}`;

  const flash = (msg: string) => {
    setSaid(msg);
    window.setTimeout(() => setSaid(null), 2400);
  };

  async function copyPitch() {
    const url = fullUrl();
    const body = pitch ? `${pitch}\nFull plan: ${url}` : `${title}\n${url}`;
    try {
      await navigator.clipboard.writeText(body);
      flash("Pitch copied");
    } catch {
      flash("Copy failed");
    }
  }

  async function share() {
    const url = fullUrl();
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title, text: pitch, url });
        return;
      }
      await navigator.clipboard.writeText(pitch ? `${pitch}\nFull plan: ${url}` : url);
      flash("Pitch copied");
    } catch {
      setSaid(null);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(fullUrl());
      flash("Link copied");
    } catch {
      flash("Copy failed");
    }
  }

  const primary =
    "cursor-pointer border border-ink-0 bg-ink-0 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-paper-0 transition-colors hover:border-accent hover:bg-accent hover:text-white";
  const btn =
    "cursor-pointer border bg-paper-1 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-1 transition-colors rule hover:border-ink-0 hover:text-accent-ink";

  return (
    <div
      className="no-print flex flex-wrap items-center gap-1.5"
      role="group"
      aria-label="Share this trip"
    >
      {pitch && (
        <button type="button" onClick={copyPitch} className={primary}>
          {said === "Pitch copied" ? "Pitch copied ✓" : "Copy Group-Chat Pitch"}
        </button>
      )}
      {!compact && (
        <>
          <button type="button" onClick={share} className={btn}>
            Share
          </button>
          <button type="button" onClick={copyLink} className={btn}>
            {said === "Link copied" ? "Link copied ✓" : "Copy Link"}
          </button>
        </>
      )}
      {directions && (
        <a href={directions} target="_blank" rel="noopener noreferrer" className={btn}>
          Directions ↗
        </a>
      )}
      {said && said !== "Pitch copied" && said !== "Link copied" && (
        <span className="ml-1 font-mono text-[10px] text-accent-ink">{said}</span>
      )}
    </div>
  );
}
