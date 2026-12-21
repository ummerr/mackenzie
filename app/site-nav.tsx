"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/* Six crisp golfer-first pillars. Exported so tests/nav-parity.test.ts keeps
 * the static /courses header in lockstep with the Next.js masthead.
 *
 * Sub-routes highlight their parent pillar cleanly:
 *   /california/trips* -> Trips
 *   /california, /courses -> Courses
 */
export const SECTIONS = [
  { href: "/", label: "Home" },
  { href: "/plan", label: "Break 80" },
  { href: "/bag", label: "Bag" },
  { href: "/rounds", label: "Rounds" },
  { href: "/california", label: "Courses" },
  { href: "/trips", label: "Trips" },
] as const;

function isActive(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/trips") {
    return (
      pathname === "/trips" ||
      pathname.startsWith("/trips/") ||
      pathname === "/california/trips" ||
      pathname.startsWith("/california/trips/")
    );
  }
  if (href === "/california") {
    return (
      pathname === "/california" ||
      pathname === "/courses"
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function InlineNav() {
  const here = usePathname() ?? "/";
  return (
    <nav className="hidden items-center gap-6 sm:flex" aria-label="Primary">
      {SECTIONS.map((s) => {
        const on = isActive(s.href, here);
        return (
          <Link
            key={s.href}
            href={s.href}
            aria-current={on ? "page" : undefined}
            className={`stamp relative py-4 transition-colors ${
              on ? "text-ink-0 font-medium" : "text-ink-2 hover:text-ink-0"
            }`}
          >
            {s.label}
            {on && (
              <span
                aria-hidden
                className="absolute inset-x-0 bottom-0 h-[3px] bg-accent"
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function TabStrip() {
  const here = usePathname() ?? "/";
  return (
    <nav
      className="grid border-t sm:hidden rule"
      style={{ gridTemplateColumns: `repeat(${SECTIONS.length}, minmax(0,1fr))` }}
      aria-label="Primary"
    >
      {SECTIONS.map((s) => {
        const on = isActive(s.href, here);
        return (
          <Link
            key={s.href}
            href={s.href}
            aria-current={on ? "page" : undefined}
            className={`stamp relative flex h-11 items-center justify-center border-r last:border-r-0 transition-colors rule ${
              on ? "bg-paper-2 text-ink-0 font-medium" : "text-ink-2 hover:text-ink-0"
            }`}
          >
            {s.label}
            {on && (
              <span
                aria-hidden
                className="absolute inset-x-0 bottom-0 h-[2.5px] bg-accent"
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
