import { Suspense } from "react";
import { serverGetOrNull } from "../lib/api";
import { ALL_CITIES, cityAnd, cityParam, type City } from "../lib/cities";
import { addDays, nowMs, pktDate } from "../lib/time";
import type { Cinema, MovieListItem } from "../lib/types";
import { heroPick } from "../features/movies/hero";
import { LocationBar } from "./LocationBar";
import { CityProgramme, Programme } from "./CityMovies";
import { Hero } from "./Hero";
import { DataAgeBar } from "./StaleNote";
import { MAIN_ID } from "../lib/site";

/**
 * One city's page (plan §9.3, ui.md §3), or every city's (`city` null, "All cities"): used by
 * `/` (all cities) and `/[city]`. Server-rendered
 * from the API (ISR); the day, sort and filters run in the browser on the same payload. The
 * page's date is "today in PKT" at render time; ISR refreshes it every 5 minutes. The request
 * carries that date, so each PKT day has its own cache entry (the API's edge cache and Next's
 * data cache) and a new day never gets the previous day's cached answer; the browser covers
 * the rest (`CityProgramme`).
 *
 * Freshness (design.md Δ8): "Latest update … PKT" (in the location bar) is `meta.dataAsOf` from
 * /cinemas (the newest successful scrape among the listed cinemas), an absolute PKT time that
 * stays true on a cached page. The warning bar and the per-cinema notes are judged in the
 * browser. The page's heading is in the location bar, under the hero.
 */
export const SHOWTIMES_REVALIDATE = 300;

export async function CityView({ city, heading }: { city: City | null; heading: string }) {
  const today = pktDate();
  const load = (date: string) =>
    serverGetOrNull<MovieListItem[]>(
      `movies?${cityAnd(city?.slug)}date=${date}`,
      SHOWTIMES_REVALIDATE,
    );
  const [todays, cinemas] = await Promise.all([
    load(today),
    serverGetOrNull<Cinema[]>(`cinemas${cityParam(city?.slug, "?")}`, 3600),
  ]);
  // After the last show of the evening, today's list is empty (past shows are not listed):
  // the page then opens on tomorrow, so it is never blank at night.
  const tomorrow = addDays(today, 1);
  const tomorrows = todays?.data.length === 0 ? await load(tomorrow) : null;
  const rolled = tomorrows !== null && tomorrows.data.length > 0;
  const movies = rolled ? tomorrows : todays;
  const renderedAt = nowMs();
  const asOf = cinemas?.meta.dataAsOf;
  const serverDate = rolled ? tomorrow : today;
  const place = city?.name ?? ALL_CITIES;
  const props = {
    citySlug: city?.slug ?? null,
    cityName: place,
    serverDate,
    serverToday: today,
    movies: movies?.data ?? null,
    cinemas: cinemas?.data ?? [],
    renderedAt,
  };
  const hero = heroPick(movies?.data ?? []);
  // The location bar's counts (design.md Δ17): the listed cinemas that show something on the
  // page's day, and on "All cities" how many cities they are in.
  const showing = new Set((movies?.data ?? []).flatMap((m) => m.cinemaIds));
  const open = (cinemas?.data ?? []).filter((c) => showing.has(c.id));
  const cityCount = city ? null : new Set(open.map((c) => c.city)).size;

  // The hero and the location bar are outside the Suspense boundary: the boundary's HTML is
  // its fallback, replaced at hydration, and the page's largest element must not be in it
  // (it would paint again then, and LCP would move to hydration time).
  return (
    <main id={MAIN_ID} tabIndex={-1} className="flex w-full flex-col pb-8">
      {hero.length > 0 ? (
        <Hero
          movies={hero}
          citySlug={city?.slug ?? null}
          day={rolled ? tomorrow : null}
          serverToday={today}
        />
      ) : null}
      <div className="city-body mx-auto flex w-full max-w-(--container-max) flex-col gap-6 px-(--page-x) sm:gap-8">
        <div className="flex flex-col gap-3">
          <LocationBar
            heading={heading}
            pageCity={city?.slug ?? null}
            asOf={asOf}
            cinemaCount={open.length}
            cityCount={cityCount}
          />
          <DataAgeBar dataAsOf={asOf} renderedAt={renderedAt} />
        </div>
        <Suspense fallback={<Programme {...props} query="" />}>
          <CityProgramme {...props} />
        </Suspense>
      </div>
    </main>
  );
}
