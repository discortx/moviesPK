import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CinemaShowtimes, type CinemaShowtimesPayload } from "../../../components/CinemaShowtimes";
import { JsonLdScript } from "../../../components/JsonLdScript";
import { ShowtimesSkeleton } from "../../../components/Skeleton";
import { StaleNote } from "../../../components/StaleNote";
import { serverGet, serverGetOrNull } from "../../../lib/api";
import { directionsUrl } from "../../../lib/maps";
import { screeningEventsJsonLd, theaterJsonLd } from "../../../lib/seo";
import { addDays, formatPktTime, nowMs, pktDate } from "../../../lib/time";
import type { Cinema } from "../../../lib/types";

/**
 * Cinema page (plan §9.3, P3-08; ui.md §4.4): ISR 300 s. Name, full address, Directions
 * (OpenStreetMap at the cinema), "Showtimes updated" from this cinema's `lastScrapedAt`, and
 * a stale note when that is over 6 hours old (time rule only: ui.md §10, PR 2);
 * then the programme with the day pills (today in the HTML, other days in the browser).
 * Unknown or disabled cinemas are the custom 404.
 */
export const revalidate = 300;

const ACTION =
  "inline-flex min-h-11 items-center rounded-full border border-control px-4 font-medium text-foreground no-underline hover:bg-foreground/5 active:scale-[0.98]";

/**
 * The cinema, looked up in the list of **enabled** cinemas (`/api/v1/cinemas`), not with
 * `/api/v1/cinemas/:id`. Next's fetch cache stores only 200 responses: once a cinema is
 * disabled, the 404 from `/cinemas/:id` never replaces the cached 200, and the page would
 * keep showing the cinema indefinitely (found in the P4-05 kill-switch drill). The list always
 * answers 200, so a refreshed copy simply no longer contains the cinema → 404 page.
 */
async function loadCinema(id: string): Promise<Cinema> {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || id.length > 80) notFound();
  const cinemas = await serverGet<Cinema[]>("cinemas", revalidate);
  const cinema = cinemas.data.find((c) => c.id === id);
  if (!cinema) notFound();
  return cinema;
}

export async function generateMetadata({ params }: PageProps<"/cinemas/[id]">): Promise<Metadata> {
  const cinema = await loadCinema((await params).id);
  return {
    title: cinema.name,
    description: `Showtimes at ${cinema.name}, ${cinema.address}.`,
    alternates: { canonical: `/cinemas/${cinema.id}` },
    openGraph: { type: "website", title: cinema.name, url: `/cinemas/${cinema.id}` },
  };
}

export default async function CinemaPage({ params }: PageProps<"/cinemas/[id]">) {
  const cinema = await loadCinema((await params).id);
  // A cache entry per PKT day. After the evening's last show, today's programme is empty
  // (past shows are not listed): the page then opens on tomorrow's.
  const load = (date: string) =>
    serverGetOrNull<CinemaShowtimesPayload>(
      `cinemas/${cinema.id}/showtimes?date=${date}`,
      revalidate,
    );
  const todays = await load(pktDate());
  const tomorrows = todays?.data.movies.length === 0 ? await load(addDays(pktDate(), 1)) : null;
  const today = tomorrows && tomorrows.data.movies.length > 0 ? tomorrows : todays;
  const asOf = cinema.lastScrapedAt;
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8">
      <JsonLdScript
        data={[theaterJsonLd(cinema), ...screeningEventsJsonLd(cinema, today?.data.movies ?? [])]}
      />
      <header className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold [overflow-wrap:break-word] sm:text-4xl">
          {cinema.name}
        </h1>
        <p className="text-muted">{cinema.address}</p>
        <ul className="flex flex-wrap gap-2 text-sm">
          <li>
            <a
              href={directionsUrl(cinema.location)}
              target="_blank"
              rel="noopener noreferrer"
              className={ACTION}
            >
              Directions
            </a>
          </li>
          <li>
            <a
              href={cinema.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={ACTION}
            >
              Cinema website
            </a>
          </li>
          {cinema.phone ? (
            <li>
              <a href={`tel:${cinema.phone.replace(/[^\d+]/g, "")}`} className={ACTION}>
                {cinema.phone}
              </a>
            </li>
          ) : null}
        </ul>
        <p className="text-sm text-muted">
          {asOf ? (
            <>
              Showtimes updated <time dateTime={asOf}>{formatPktTime(asOf)}</time> PKT
            </>
          ) : (
            "Showtimes not refreshed yet"
          )}
        </p>
        <StaleNote lastScrapedAt={asOf} renderedAt={nowMs()} />
      </header>

      <Suspense fallback={<ShowtimesSkeleton />}>
        <CinemaShowtimes cinema={cinema} today={today} />
      </Suspense>
    </main>
  );
}
