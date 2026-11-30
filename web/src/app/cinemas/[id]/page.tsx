import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CinemaShowtimes, type CinemaShowtimesPayload } from "../../../components/CinemaShowtimes";
import { JsonLdScript } from "../../../components/JsonLdScript";
import { ApiRequestError, serverGet, serverGetOrNull } from "../../../lib/api";
import { directionsUrl } from "../../../lib/maps";
import { screeningEventsJsonLd, theaterJsonLd } from "../../../lib/seo";
import { asOfLabel, pktDate } from "../../../lib/time";
import type { Cinema } from "../../../lib/types";

/**
 * Cinema page (plan §9.3, P3-08): ISR 300 s. Info, a "Directions" link (OpenStreetMap at
 * the cinema), "data as of", and the programme with a date switcher (today in the HTML,
 * other dates in the browser). Unknown or disabled cinemas are the custom 404.
 */
export const revalidate = 300;

async function loadCinema(id: string): Promise<Cinema> {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || id.length > 80) notFound();
  try {
    return (await serverGet<Cinema>(`cinemas/${id}`, 3600)).data;
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) notFound();
    throw error;
  }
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
  const today = await serverGetOrNull<CinemaShowtimesPayload>(
    `cinemas/${cinema.id}/showtimes?date=${pktDate()}`, // a cache entry per PKT day
    revalidate,
  );
  const asOf = cinema.lastScrapedAt;
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8">
      <JsonLdScript
        data={[theaterJsonLd(cinema), ...screeningEventsJsonLd(cinema, today?.data.movies ?? [])]}
      />
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold sm:text-3xl">{cinema.name}</h1>
        <p className="text-muted">{cinema.address}</p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <li>
            <a href={directionsUrl(cinema.location)} target="_blank" rel="noopener noreferrer">
              Directions (OpenStreetMap)
            </a>
          </li>
          <li>
            <a href={cinema.websiteUrl} target="_blank" rel="noopener noreferrer">
              Cinema website
            </a>
          </li>
          {cinema.phone ? (
            <li>
              <a href={`tel:${cinema.phone.replace(/[^\d+]/g, "")}`}>{cinema.phone}</a>
            </li>
          ) : null}
        </ul>
        <p className="text-sm text-muted">
          {asOf ? `Showtimes ${asOfLabel(asOf)}` : "Showtimes not refreshed yet"}
          {cinema.seatsEnabled ? "" : " · Seat status not available"}
        </p>
      </header>

      <Suspense fallback={<p role="status">Loading showtimes…</p>}>
        <CinemaShowtimes cinemaId={cinema.id} today={today} />
      </Suspense>
    </main>
  );
}
