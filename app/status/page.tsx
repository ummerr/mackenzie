import Link from "next/link";
import { buildDataStatus, type SourceStatus } from "@/lib/data-status";
import { buildSiteData } from "@/lib/site-data";
import { SectionBar } from "../section-bar";

export const metadata = {
  title: "Data & Pipeline Status",
  description: "Capture freshness, pending raw exports, and round-link status for every source in the Mackenzie ledger.",
};

/* Utility desk relocated off the public front page. Keeps every pipeline
 * diagnostic, raw-file warning, and CLI command one click away from the
 * site footer Colophon without cluttering the shareable golfer cover. */

export default function StatusPage() {
  const d = buildSiteData();
  const status = buildDataStatus({
    roundHistory: d.roundHistory,
    garminShots: d.garminShots,
    sessions: d.sessions,
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <SectionBar
        tabs={[
          { href: "/status", label: "Data Status", active: true },
          { href: "/sessions", label: "Shot Exclusion Audit" },
        ]}
        dateline={`Record clock · ${d.goals.asOf ?? "—"}`}
      />

      <p className="kicker">Colophon Utility</p>
      <h1 className="display-poster mt-2 text-ink-0">Data Desk</h1>
      <p className="deck mt-4 max-w-2xl">
        Every public number on Mackenzie is built from committed captures. Check
        source freshness, unprocessed raw bundles, and pending round links here.
      </p>

      <section className="rule-broadsheet mt-8">
        <h2 className="section-title">Pipeline sources</h2>
        <ul className="mt-5 space-y-2">
          {status.map((s) => (
            <StatusRow key={s.id} s={s} />
          ))}
        </ul>
      </section>

      <section className="rule-broadsheet mt-10">
        <h2 className="section-title">Maintenance commands</h2>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="card p-4">
            <dt className="stamp text-ink-3">Full Refresh</dt>
            <dd className="mt-2 font-mono text-[13px] text-ink-0">pnpm refresh</dd>
            <p className="mt-1.5 text-[13px] leading-5 text-ink-2">
              Ingests new R50 CSVs, Grint bundles, and Garmin captures, re-proposes links, validates, and rebuilds PROFILE.md and /ball-flight.
            </p>
          </div>
          <div className="card p-4">
            <dt className="stamp text-ink-3">Targets (rolled by refresh)</dt>
            <dd className="mt-2 font-mono text-[13px] text-ink-0">pnpm goals:roll</dd>
            <p className="mt-1.5 text-[13px] leading-5 text-ink-2">
              Drafts next-round targets from the Break-80 ledger to commit into <code>data/goals.json</code>.
            </p>
          </div>
        </dl>
      </section>

      <p className="mt-8 font-mono text-[11px] text-ink-3">
        Audit automatic shot exclusions in{" "}
        <Link href="/sessions" className="text-ink-1 underline underline-offset-2 hover:text-accent-ink">
          the sessions tool →
        </Link>
      </p>
    </div>
  );
}

function StatusRow({ s }: { s: SourceStatus }) {
  const waiting = s.unprocessed.length > 0 || s.pending !== null;
  return (
    <li
      className="card px-4 py-3.5"
      style={{ borderTopColor: waiting ? "var(--accent)" : "var(--ink-0)" }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="stamp font-semibold text-ink-0">{s.label}</span>
        <span className="font-mono text-[11px] text-ink-2">
          {s.asOf !== null ? `newest record ${s.asOf}` : "no artifact on checkout"}
          {s.capturedAt !== null ? ` · captured ${s.capturedAt}` : ""}
        </span>
      </div>
      {s.unprocessed.length > 0 && (
        <p className="mt-2 font-mono text-[12px] text-accent-ink">
          {s.unprocessed.length} raw file{s.unprocessed.length === 1 ? "" : "s"} newer than the artifact — run{" "}
          <code className="underline">{s.command}</code>
        </p>
      )}
      {s.pending && (
        <p className="mt-1.5 font-mono text-[12px] text-ink-1">{s.pending}</p>
      )}
    </li>
  );
}
