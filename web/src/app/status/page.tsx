import type { Metadata } from "next";
import Link from "next/link";
import { serverGetOrNull } from "../../lib/api";
import { CITIES } from "../../lib/cities";
import { asOfLabel, formatPktDay, pktDate } from "../../lib/time";
import type { HealthStatus } from "../../lib/types";
import { STATUS_LABELS, StatusBadge } from "../../components/StatusBadge";

/**
 * `/status` (plan §9.3, F9, P3-11): ISR 300 s. Per cinema: its health, when its showtimes
 * were last refreshed, and its last 7 runs (type and summary only, never raw error text).
 * Status is always shown as text, with colour as a second cue.
 */
export const revalidate = 300;

export const metadata: Metadata = {
  title: "Scraper status",
  description: "How fresh the showtimes are for each cinema on MoviesPK.",
  alternates: { canonical: "/status" },
};

interface StatusRun {
  job: string;
  status: Exclude<HealthStatus, "unknown">;
  startedAt: string;
  finishedAt?: string;
  errors: { type: string; summary: string }[];
}

interface StatusCinema {
  id: string;
  name: string;
  city: string;
  status: HealthStatus;
  lastSuccessAt?: string;
  lastScrapedAt?: string;
  runs: StatusRun[];
}

function when(iso: string): string {
  const day = pktDate(new Date(iso));
  return `${day === pktDate() ? "today" : formatPktDay(day)}, ${asOfLabel(iso).replace("as of ", "")}`;
}

export default async function StatusPage() {
  const body = await serverGetOrNull<StatusCinema[]>("status", revalidate);
  const cityName = (slug: string) => CITIES.find((c) => c.slug === slug)?.name ?? slug;
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Scraper status</h1>
        <p className="text-muted">
          MoviesPK reads each cinema&apos;s public website about once an hour. If a cinema is not up
          to date, its last good showtimes stay on the site with their &ldquo;as of&rdquo; time.
        </p>
      </header>
      {body === null ? (
        <p role="status">The status is not available right now.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {body.data.map((c) => (
            <li key={c.id} className="flex flex-col gap-2 rounded-md border border-border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">
                  <Link href={`/cinemas/${c.id}`}>{c.name}</Link>{" "}
                  <span className="text-sm font-normal text-muted">· {cityName(c.city)}</span>
                </h2>
                <StatusBadge status={c.status} />
              </div>
              <p className="text-sm text-muted">
                {c.lastScrapedAt
                  ? `Showtimes last refreshed ${when(c.lastScrapedAt)}`
                  : "Showtimes not refreshed yet"}
              </p>
              {c.runs.length > 0 ? (
                <details>
                  <summary className="cursor-pointer text-sm">Last {c.runs.length} runs</summary>
                  <ol className="mt-2 flex flex-col gap-1 text-sm">
                    {c.runs.map((r) => (
                      <li key={`${r.job}-${r.startedAt}`}>
                        <span className="text-muted">{when(r.startedAt)}</span> · {r.job} ·{" "}
                        {STATUS_LABELS[r.status].text}
                        {r.errors[0] ? (
                          <span className="text-muted">
                            {" "}
                            ({r.errors[0].type}: {r.errors[0].summary})
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                </details>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
