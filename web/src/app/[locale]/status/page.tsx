import type { Metadata } from "next";
import { Link } from "../../../components/LocaleLink";
import { serverGetOrNull } from "../../../lib/api";
import { CITIES } from "../../../lib/cities";
import { MAIN_ID, SITE_NAME } from "../../../lib/site";
import { formatPktDay, formatPktTime, pktDate } from "../../../lib/time";
import type { HealthStatus } from "../../../lib/types";
import { PageHeader } from "../../../components/PageHeader";
import { STATUS_LABELS, StatusBadge } from "../../../components/StatusBadge";

/**
 * `/status` (plan §9.3, F9, P3-11; ui.md §4.8): ISR 300 s. A table, one row per cinema: its
 * state in words (colour as a second cue), its last successful update, when its showtimes
 * were updated, and its last 7 runs (type and summary only, never raw error text). The API
 * has no session count, so that column waits for ui.md §11.6.
 */
export const revalidate = 300;

export const metadata: Metadata = {
  title: "Scraper status",
  description: `How fresh the showtimes are for each cinema on ${SITE_NAME}.`,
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
  return `${day === pktDate() ? "Today" : formatPktDay(day)}, ${formatPktTime(iso)} PKT`;
}

export default async function StatusPage() {
  const body = await serverGetOrNull<StatusCinema[]>("status", revalidate);
  const cityName = (slug: string) => CITIES.find((c) => c.slug === slug)?.name ?? slug;
  return (
    <main id={MAIN_ID} tabIndex={-1} className="page-shell">
      <PageHeader
        label="Data status"
        title="Scraper status"
        lead={`${SITE_NAME} reads each cinema's public website several times a day. If a cinema is not up to date, its last good showtimes stay on the site with the time they were updated.`}
      />
      {body === null ? (
        <p role="status">The status is not available right now. Try again in a few minutes.</p>
      ) : (
        <div className="overflow-x-auto rounded-(--radius-card) border border-border bg-surface">
          <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
            <caption className="sr-only">Each cinema&apos;s state and when it was updated</caption>
            <thead className="text-muted">
              <tr className="border-b border-border">
                <th scope="col" className="px-4 py-3 font-medium">
                  Cinema
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  State
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Last successful update
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Showtimes as of
                </th>
              </tr>
            </thead>
            <tbody>
              {body.data.map((c) => (
                <tr key={c.id} className="border-b border-border align-top last:border-b-0">
                  <th scope="row" className="px-4 py-3 font-normal">
                    <Link href={`/cinemas/${c.id}`} className="font-semibold">
                      {c.name}
                    </Link>
                    <span className="block text-muted">{cityName(c.city)}</span>
                    {c.runs.length > 0 ? (
                      <details className="mt-1">
                        <summary className="cursor-pointer text-muted">
                          {c.runs.length === 1 ? "Last run" : `Last ${c.runs.length} runs`}
                        </summary>
                        <ol className="mt-2 flex flex-col gap-1">
                          {c.runs.map((r) => (
                            <li key={`${r.job}-${r.startedAt}`}>
                              {when(r.startedAt)}: {r.job} run, {STATUS_LABELS[r.status].text}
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
                  </th>
                  <td className="px-4 py-3">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {c.lastSuccessAt ? when(c.lastSuccessAt) : "Not yet"}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {c.lastScrapedAt ? when(c.lastScrapedAt) : "Not yet"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
