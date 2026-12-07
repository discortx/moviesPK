import { Suspense } from "react";
import { serverGetOrNull } from "../lib/api";
import type { City } from "../lib/cities";
import { formatPktTime, nowMs, pktDate } from "../lib/time";
import type { Cinema, MovieListItem } from "../lib/types";
import { ChangeCity, SavedCityNote } from "./ChangeCity";
import { CityProgramme, Programme } from "./CityMovies";
import { DataAgeBar } from "./StaleNote";

/**
 * One city's page (plan §9.3, ui.md §3): used by `/` (Lahore) and `/[city]`. Server-rendered
 * from the API (ISR); the day, sort and filters run in the browser on the same payload. The
 * page's date is "today in PKT" at render time; ISR refreshes it every 5 minutes. The request
 * carries that date, so each PKT day has its own cache entry (the API's edge cache and Next's
 * data cache) and a new day never gets the previous day's cached answer; the browser covers
 * the rest (`CityProgramme`).
 *
 * Freshness (ui.md §3.11): "Showtimes updated" is `meta.dataAsOf` from /cinemas (the newest
 * successful scrape among the city's cinemas), an absolute PKT time that stays true on a
 * cached page. The warning bar and the per-cinema notes are judged in the browser.
 */
export const SHOWTIMES_REVALIDATE = 300;

export async function CityView({ city, heading }: { city: City; heading: string }) {
  const date = pktDate();
  const [movies, cinemas] = await Promise.all([
    serverGetOrNull<MovieListItem[]>(`movies?city=${city.slug}&date=${date}`, SHOWTIMES_REVALIDATE),
    serverGetOrNull<Cinema[]>(`cinemas?city=${city.slug}`, 3600),
  ]);
  const renderedAt = nowMs();
  const props = {
    citySlug: city.slug,
    cityName: city.name,
    serverDate: date,
    movies: movies?.data ?? null,
    cinemas: cinemas?.data ?? [],
    renderedAt,
  };
  const asOf = cinemas?.meta.dataAsOf;

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{heading}</h1>
        <div className="flex flex-wrap items-center gap-x-4 text-sm text-muted">
          <ChangeCity />
          {asOf ? (
            <span>
              Showtimes updated <time dateTime={asOf}>{formatPktTime(asOf)}</time> PKT
            </span>
          ) : null}
        </div>
        <SavedCityNote pageCity={city.slug} />
      </header>
      <DataAgeBar dataAsOf={asOf} renderedAt={renderedAt} />

      <Suspense fallback={<Programme {...props} query="" />}>
        <CityProgramme {...props} />
      </Suspense>
    </main>
  );
}
