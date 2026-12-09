"use client";

import { useState } from "react";

/* Universal one-tap share control. Uses the native share sheet on mobile
 * where available, falling back to clipboard copy with instant feedback.
 * Can also render a companion Print button for pocket cards (/bag, /plan). */
export function ShareButton({
  path,
  title,
  text,
  label = "Share",
  showPrint = false,
  variant = "paper",
}: {
  path?: string;
  title: string;
  text?: string;
  label?: string;
  showPrint?: boolean;
  variant?: "paper" | "slab";
}) {
  const [status, setStatus] = useState<string | null>(null);

  const resolveUrl = () => {
    if (typeof window === "undefined") return "";
    return path ? `${window.location.origin}${path}` : window.location.href;
  };

  async function onShare() {
    const url = resolveUrl();
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title, text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setStatus("Link copied");
      window.setTimeout(() => setStatus(null), 2200);
    } catch {
      try {
        await navigator.clipboard.writeText(url);
        setStatus("Link copied");
        window.setTimeout(() => setStatus(null), 2200);
      } catch {
        setStatus("Copy failed");
        window.setTimeout(() => setStatus(null), 2200);
      }
    }
  }

  const base =
    variant === "slab"
      ? "inline-flex items-center gap-1.5 border slab-ink-rule px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--slab-fg)] transition-colors hover:border-[var(--slab-accent)] hover:text-[var(--slab-accent)] cursor-pointer"
      : "inline-flex items-center gap-1.5 border bg-paper-1 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-1 transition-colors rule hover:border-ink-0 hover:text-accent-ink cursor-pointer";

  return (
    <div className="no-print inline-flex flex-wrap items-center gap-1.5">
      <button type="button" onClick={onShare} className={base} aria-label={label}>
        <svg
          width="11"
          height="11"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden
        >
          <path d="M8 2v8M4.5 5.5 8 2l3.5 3.5" strokeLinecap="square" />
          <path d="M3 10v3.5h10V10" strokeLinecap="square" />
        </svg>
        <span>{status ?? label}</span>
      </button>
      {showPrint && (
        <button
          type="button"
          onClick={() => window.print()}
          className={base}
          aria-label="Print pocket card"
        >
          Print
        </button>
      )}
    </div>
  );
}
