import Link from "next/link";
import type { ReactNode } from "react";
import type { SourceRef } from "@/lib/sources";

/* Collapsible editorial colophon: preserves every provenance receipt and
 * methodological caveat on the page while keeping the reading surface clean
 * and shareable. */
export function Colophon({
  sources,
  note,
  children,
  summary = "Sources, definitions & methodology",
}: {
  sources?: SourceRef[];
  note?: ReactNode;
  children?: ReactNode;
  summary?: string;
}) {
  return (
    <details className="colophon no-print mt-12 border-t pt-4 rule">
      <summary className="group flex cursor-pointer items-center justify-between gap-3 py-1 text-ink-2 hover:text-ink-0">
        <span className="stamp">{summary}</span>
        <span className="colophon-toggle stamp text-ink-3 group-hover:text-accent-ink">Inspect</span>
      </summary>
      <div className="mt-4 space-y-5 border-t pt-4 rule">
        {children}
        {sources && sources.length > 0 && (
          <div>
            <p className="stamp text-ink-3">Read from</p>
            <dl className="mt-2.5 space-y-1.5 font-mono text-[11px] leading-5">
              {sources.map((s) => (
                <div key={s.id} className="flex flex-wrap gap-x-4">
                  <dt className="w-28 shrink-0 text-ink-1">{s.label}</dt>
                  <dd className="text-ink-3">{s.detail}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        {note && (
          <p className="max-w-3xl font-mono text-[11px] leading-5 text-ink-3">{note}</p>
        )}
      </div>
    </details>
  );
}

/* Global broadsheet footer: quiet wayfinding to every corner of Mackenzie,
 * including secondary tools (/ball-flight, /courses, /california/trips) and
 * the internal data/pipeline desk (/status, /sessions) kept off the front page. */
export function SiteFooter() {
  return (
    <footer className="no-print mt-16 border-t-2 bg-paper-1 rule-hard">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-2 font-serif text-[22px] leading-none tracking-[0.02em] text-ink-0"
            >
              <span>
                MAC<span className="text-accent-ink">KENZIE</span>
              </span>
            </Link>
            <p className="mt-2.5 max-w-sm text-[13px] leading-5 text-ink-2">
              One golfer&rsquo;s living almanac — launch-monitor stock yardages, five
              seasons of scorecards, and every course played. Named for Alister MacKenzie.
            </p>
          </div>

          <div>
            <p className="stamp text-ink-3">Sections</p>
            <ul className="mt-3 space-y-1.5 text-[13px] text-ink-1">
              <li>
                <Link href="/plan" className="hover:text-accent-ink">
                  Break 80 Playbook
                </Link>
              </li>
              <li>
                <Link href="/bag" className="hover:text-accent-ink">
                  The Bag &amp; Yardage Card
                </Link>
              </li>
              <li>
                <Link href="/rounds" className="hover:text-accent-ink">
                  Career Arc &amp; Rounds
                </Link>
              </li>
              <li>
                <Link href="/california" className="hover:text-accent-ink">
                  California Public 100
                </Link>
              </li>
              <li>
                <Link href="/california/trips" className="hover:text-accent-ink">
                  Weekend Golf Trips
                </Link>
              </li>
              <li>
                <a href="/courses" className="hover:text-accent-ink">
                  90-Course Satellite Map
                </a>
              </li>
            </ul>
          </div>

          <div>
            <p className="stamp text-ink-3">Tools &amp; Colophon</p>
            <ul className="mt-3 space-y-1.5 text-[13px] text-ink-2">
              <li>
                <a href="/ball-flight" className="hover:text-accent-ink">
                  Ball Flight Report
                </a>
              </li>
              <li>
                <Link href="/status" className="hover:text-accent-ink">
                  Data &amp; Pipeline Status
                </Link>
              </li>
              <li>
                <Link href="/sessions" className="hover:text-accent-ink">
                  Shot Exclusion Audit
                </Link>
              </li>
              <li>
                <Link href="/scout" className="text-ink-3 hover:text-accent-ink">
                  Course Scout (Archive)
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t pt-4 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-3 rule">
          <span>courses.ummerr.com</span>
          <span>Derived from R50 · Garmin S70 · TheGrint · OpenStreetMap</span>
        </div>
      </div>
    </footer>
  );
}
