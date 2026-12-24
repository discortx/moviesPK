import { featuredPicks, nextShows, type NextShow } from "../features/movies/hero";
import { serverGetOrNull } from "../lib/api";
import { type Locale } from "../lib/locale";
import { messagesOf } from "../messages";
import { cityAnd, cityParam, type City } from "../lib/cities";
import { addDays, nowMs, pktDate } from "../lib/time";
import type { Cinema, MovieListItem } from "../lib/types";
import { LocationBar } from "./LocationBar";
import { HomeRows } from "./HomeRows";
import type { MovieShowtimesPayload } from "./MovieShowtimes";
import { DataAgeBar } from "./StaleNote";
import { MAIN_ID } from "../lib/site";

/**
 * One city's page (plan §9.3; design.md M19), or every city's (`city` null, "All cities"):
 * used by `/` (all cities) and `/[city]`. Server-rendered from the API (ISR): the featured
 * movie, "Now showing", the themed rows and a few cinemas (`HomeRows`). The day, genres and
 * filters are on `/movies`. The page's date is "today in PKT" at render
 * time; ISR refreshes it every 5 minutes. The request carries that date, so each PKT day has
 * its own cache entry (the API's edge cache and Next's data cache) and a new day never gets
 * the previous day's cached answer; the browser covers the rest (`CityProgramme`).
 *
 * The hero's "Next show" card needs each featured movie's coming shows, which the list does not
 * have: they come from the same showtimes request the movie page makes (at most
 * `HERO_SLIDES`). One that fails only leaves that card with less to say.
 *
 * Also read here, under the same ISR: the scope's cinemas (the heading's counts, the cinema
 * cards and the link to /cinemas).
 *
 * Freshness: "Updated … PKT" (the heading's line) is `meta.dataAsOf` from /cinemas (the newest
 * successful scrape among the listed cinemas), an absolute PKT time that stays true on a cached
 * page. The warning bar is judged in the browser.
 */
export const SHOWTIMES_REVALIDATE = 300;

export async function CityView({
  city,
  heading,
  locale = "en",
}: {
  city: City | null;
  heading: string;
  locale?: Locale;
}) {
  const msg = messagesOf(locale);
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
  const day = rolled ? tomorrow : today;
  const picks = featuredPicks(movies?.data ?? []);
  const payloads = await Promise.all(
    picks.map((m) =>
      serverGetOrNull<MovieShowtimesPayload>(
        `movies/${m.slug}/showtimes?${cityAnd(city?.slug)}date=${day}`,
        SHOWTIMES_REVALIDATE,
      ),
    ),
  );
  const shows: Record<string, NextShow[]> = {};
  picks.forEach((m, i) => {
    const cinemasWithShows = payloads[i]?.data.cinemas;
    if (cinemasWithShows) shows[m.id] = nextShows(cinemasWithShows);
  });
  const asOf = cinemas?.meta.dataAsOf;
  // The heading's counts (design.md Δ17): the listed cinemas that show something on the
  // page's day, and on "All cities" how many cities they are in.
  const showing = new Set((movies?.data ?? []).flatMap((m) => m.cinemaIds));
  const open = (cinemas?.data ?? []).filter((c) => showing.has(c.id));
  const cityCount = city ? null : new Set(open.map((c) => c.city)).size;

  const renderedAt = nowMs();

  // Everything here hydrates from the server's HTML, so the featured movie, the page's largest
  // element, paints once.
  return (
    <main
      id={MAIN_ID}
      tabIndex={-1}
      className={`home-main flex w-full flex-col${picks.length > 0 ? "" : " home-bare"}`}
    >
      <HomeRows
        citySlug={city?.slug ?? null}
        cityName={city ? (msg.cities[city.slug] ?? city.name) : msg.allCities}
        serverDate={day}
        serverToday={today}
        movies={movies?.data ?? null}
        cinemas={cinemas?.data ?? null}
        shows={shows}
        renderedAt={renderedAt}
        header={
          <LocationBar
            heading={heading}
            asOf={asOf}
            cinemaCount={open.length}
            cityCount={cityCount}
            msg={msg}
          />
        }
        notice={<DataAgeBar dataAsOf={asOf} renderedAt={renderedAt} />}
      />
    </main>
  );
}
