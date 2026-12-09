import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { SiteFooter } from "./colophon";
import { InlineNav, TabStrip } from "./site-nav";
import { ThemeToggle } from "./theme-toggle";

/* Geometric Paul Rand flagstick emblem — travels inline as favicon and masthead mark. */
const FAVICON =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">` +
      `<rect width="32" height="32" fill="#141914"/>` +
      `<path d="M7.5 26.5h17" stroke="#b9b3a6" stroke-width="2.2" stroke-linecap="square"/>` +
      `<path d="M12.5 26.5V5.5" stroke="#f6f2e8" stroke-width="2.2"/>` +
      `<path d="M13.5 5.5l11 4.2-11 4.2z" fill="#ff5a1f"/>` +
      `</svg>`,
  );

export const metadata: Metadata = {
  metadataBase: new URL("https://courses.ummerr.com"),
  title: {
    default: "MACKENZIE — Chasing 79 & 100 California Courses",
    template: "%s — Mackenzie",
  },
  description:
    "One golfer's living almanac: the Break-80 playbook, launch-monitor stock yardages, five seasons of rounds, and the California Public 100.",
  icons: { icon: FAVICON },
  openGraph: {
    siteName: "Mackenzie",
    type: "website",
    title: "MACKENZIE — Chasing 79 & 100 California Courses",
    description:
      "One golfer's living almanac: the Break-80 playbook, launch-monitor stock yardages, five seasons of rounds, and the California Public 100.",
  },
  twitter: {
    card: "summary_large_image",
    title: "MACKENZIE — Chasing 79 & 100 California Courses",
    description:
      "One golfer's living almanac: the Break-80 playbook, launch-monitor stock yardages, five seasons of rounds, and the California Public 100.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f6f2e8",
};

const SET_THEME = `try{var t=localStorage.getItem("theme");if(t==="dark"||t==="auto"||t==="light")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SET_THEME }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500;600&family=Geist:wght@400;500;600;700&family=Instrument+Serif:ital@0;1&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="flex min-h-screen flex-col bg-paper-0 font-sans text-ink-0 antialiased">
        <header className="sticky top-0 z-40 border-b-2 bg-paper-1/95 backdrop-blur-sm rule-hard">
          <div className="mx-auto flex h-13 max-w-6xl items-center justify-between gap-4 px-4 sm:h-14 sm:px-6">
            <div className="flex items-center gap-7">
              <Link
                href="/"
                className="group inline-flex items-center gap-2.5 font-serif text-[24px] leading-none tracking-[0.02em] sm:text-[27px]"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  aria-hidden
                  className="shrink-0"
                >
                  <path d="M5 20.5h14" stroke="var(--ink-2)" strokeWidth="2" />
                  <path d="M9.5 20.5V3.5" stroke="var(--ink-0)" strokeWidth="2" />
                  <path d="M10.5 3.8 20 7.4 10.5 11z" fill="var(--accent)" />
                </svg>
                <span>
                  MAC<span className="text-accent-ink">KENZIE</span>
                </span>
              </Link>
              <InlineNav />
            </div>
            <div className="flex items-center gap-3">
              <ThemeToggle />
            </div>
          </div>
          <TabStrip />
        </header>
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
