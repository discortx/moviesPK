import { scheduleState } from "../../../lib/schedule";
import type { Metadata } from "next";
import { localeOf } from "../../../lib/locale";
import { alternatesOf } from "../../../lib/seo";
import { messagesOf, pagesOf } from "../../../messages";
import { fill, plural } from "../../../messages/format";
import { Link } from "../../../components/LocaleLink";
import { FRESH, serverGetOrNull } from "../../../lib/api";
import type { Messages } from "../../../messages/en";
import { MAIN_ID, SITE_NAME } from "../../../lib/site";
import { nowMs, formatPktDay, formatPktTime, pktDate } from "../../../lib/time";
import type { HealthStatus } from "../../../lib/types";
import { PageHeader } from "../../../components/PageHeader";
import { StatusBadge } from "../../../components/StatusBadge";

/**
 * `/status` (plan §9.3, F9, P3-11; ui.md §4.8): rendered per request, at most 5
 * minutes behind the runs (the API's edge cache). A table, one row per cinema: its
 * state in words (colour as a second cue), its last successful update, when its showtimes
 * were updated, and its last 7 runs (type and summary only, never raw error text). The API
 * has no session count, so that column waits for ui.md §11.6.
 */
export const revalidate = 0;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/status">): Promise<Metadata> {
  const locale = localeOf(await params);
  const t = pagesOf(locale);
  return {
    title: t.status.title,
    description: fill(t.status.description, { site: SITE_NAME }),
    alternates: alternatesOf(locale, "/status"),
  };
}

interface StatusRun {
  listed?: number;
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

function when(iso: string, msg: Messages): string {
  const day = pktDate(new Date(iso));
  return fill(msg.dates.dayTime, {
    day: day === pktDate() ? msg.dates.today : formatPktDay(day, msg),
    time: fill(msg.dates.time, { time: formatPktTime(iso) }),
  });
}

function ScheduleBadge({
  venue,
  labels,
}: {
  venue: StatusCinema;
  labels: ReturnType<typeof pagesOf>["status"]["states"];
}) {
  const state = scheduleState(venue, nowMs());
  const colour =
    state === "empty" || state === "stale" ? "unknown" : state === "review" ? "blocked" : state;
  return <StatusBadge status={colour} text={labels[state]} />;
}

export default async function StatusPage({ params }: PageProps<"/[locale]/status">) {
  const locale = localeOf(await params);
  const msg = messagesOf(locale);
  const t = pagesOf(locale).status;
  const body = await serverGetOrNull<StatusCinema[]>("status", FRESH);
  const cityName = (slug: string) => msg.cities[slug] ?? slug;
  return (
    <main id={MAIN_ID} tabIndex={-1} className="page-shell">
      <PageHeader label={t.label} title={t.title} lead={fill(t.lead, { site: SITE_NAME })} />
      {body === null ? (
        <p role="status">{t.unavailable}</p>
      ) : (
        <div className="overflow-x-auto rounded-(--radius-card) border border-border bg-surface">
          <table className="w-full min-w-[40rem] border-collapse text-start text-sm [&_th]:text-start">
            <caption className="sr-only">{t.caption}</caption>
            <thead className="text-muted">
              <tr className="border-b border-border">
                <th scope="col" className="px-4 py-3 font-medium">
                  {t.columns.cinema}
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  {t.columns.state}
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  {t.columns.success}
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  {t.columns.asOf}
                </th>
              </tr>
            </thead>
            <tbody>
              {body.data.map((c) => (
                <tr key={c.id} className="border-b border-border align-top last:border-b-0">
                  <th scope="row" className="px-4 py-3 font-normal">
                    <Link href={`/cinemas/${c.id}`} className="font-semibold">
                      <bdi>{c.name}</bdi>
                    </Link>
                    <span className="block text-muted">{cityName(c.city)}</span>
                    {c.runs.length > 0 ? (
                      <details className="mt-1">
                        <summary className="cursor-pointer text-muted">
                          {plural(t.runs, c.runs.length)}
                        </summary>
                        <ol className="mt-2 flex flex-col gap-1">
                          {c.runs.map((r) => (
                            <li key={`${r.job}-${r.startedAt}`}>
                              {fill(t.run, {
                                when: when(r.startedAt, msg),
                                job: r.job,
                                state: t.states[r.status],
                              })}
                              {r.errors[0] ? (
                                <span className="text-muted">
                                  {" "}
                                  <bdi>
                                    ({r.errors[0].type}: {r.errors[0].summary})
                                  </bdi>
                                </span>
                              ) : null}
                            </li>
                          ))}
                        </ol>
                      </details>
                    ) : null}
                  </th>
                  <td className="px-4 py-3">
                    <ScheduleBadge venue={c} labels={t.states} />
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {c.lastSuccessAt ? when(c.lastSuccessAt, msg) : t.notYet}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {c.lastScrapedAt ? when(c.lastScrapedAt, msg) : t.notYet}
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
