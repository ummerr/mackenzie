import Link from "next/link";
import type { ReactNode } from "react";

export interface SectionTab {
  href: string;
  label: string;
  active?: boolean;
  /** Use native <a> for static rewrites (/courses, /ball-flight) or hash jumps. */
  native?: boolean;
}

/* Contextual sub-navigation bar paired with right-aligned actions (Share, Print).
 * Gives multi-view pillars (Bag, Rounds, Courses) effortless Michael Bierut
 * wayfinding without crowding the primary 5-pillar masthead. */
export function SectionBar({
  tabs,
  dateline,
  right,
}: {
  tabs?: SectionTab[];
  dateline?: string;
  right?: ReactNode;
}) {
  return (
    <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b pb-3 rule sm:mb-8">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {tabs && tabs.length > 0 && (
          <nav className="flex flex-wrap items-center gap-x-4 gap-y-1" aria-label="Section">
            {tabs.map((t) => {
              const cls = `stamp inline-flex items-center gap-1.5 py-1 transition-colors ${
                t.active
                  ? "text-ink-0 font-medium underline decoration-2 decoration-accent underline-offset-[6px]"
                  : "text-ink-2 hover:text-ink-0"
              }`;
              return t.native ? (
                <a key={t.href} href={t.href} aria-current={t.active ? "page" : undefined} className={cls}>
                  {t.label}
                </a>
              ) : (
                <Link key={t.href} href={t.href} aria-current={t.active ? "page" : undefined} className={cls}>
                  {t.label}
                </Link>
              );
            })}
          </nav>
        )}
        {dateline && <span className="stamp text-ink-3">{dateline}</span>}
      </div>
      {right && <div className="flex items-center gap-2">{right}</div>}
    </div>
  );
}
