import { filmTimes, type CinemaDayPayload, type FilmTimes } from "../features/movies/cinemaTimes";
import { cityDay, SHOWTIMES_REVALIDATE } from "../features/movies/cityDay";
import { featuredPicks, nextShows, type NextShow } from "../features/movies/hero";
import { topCinemas } from "../features/movies/rows";
import { homeSoon } from "../features/soon/soon";
import { serverGetOrNull } from "../lib/api";
import { type Locale } from "../lib/locale";
import { messagesOf } from "../messages";
import { cityAnd, type City } from "../lib/cities";
import { later, nowMs } from "../lib/time";
import { HomeRows } from "./HomeRows";
import type { ComingSoonMovie } from "../lib/types";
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
 * Also read here: the scope's cinemas (the heading's counts, the cinema cards and the link to
 * /cinemas) and, in a city with several, the coming shows at the cinemas listed (at most
 * `CINEMA_CARDS`; M32). One that fails leaves that cinema with its number of movies.
 *
 * Freshness: "Updated … PKT" (the heading's line) is `meta.dataAsOf` from /cinemas (the newest
 * successful scrape among the listed cinemas), an absolute PKT time that stays true on a cached
 * page. The warning bar is judged in the browser.
 */
/** A cinema's day changes with the hourly scrape; asked for less often than the page is built. */
const CINEMA_DAY_REVALIDATE = 900;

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
  const slug = city?.slug ?? null;
  const { today, day, movies, cinemas } = await cityDay(slug);
  const picks = featuredPicks(movies ?? []);
  // A city with several cinemas lists their times (M32); one with a single cinema keeps its ticket.
  const listed = slug && (cinemas?.data.length ?? 0) > 1 ? topCinemas(cinemas!.data, movies) : [];
  const [payloads, programmes, soon] = await Promise.all([
    Promise.all(
      picks.map((m) =>
        serverGetOrNull<MovieShowtimesPayload>(
          `movies/${m.slug}/showtimes?${cityAnd(slug)}date=${day}`,
          SHOWTIMES_REVALIDATE,
        ),
      ),
    ),
    Promise.all(
      listed.map(({ cinema }) =>
        serverGetOrNull<CinemaDayPayload>(
          `cinemas/${cinema.id}/showtimes?date=${day}`,
          CINEMA_DAY_REVALIDATE,
        ),
      ),
    ),
    // Chains announce for all their branches, so only the home page has the row (M34).
    slug === null ? serverGetOrNull<ComingSoonMovie[]>("coming-soon", CINEMA_DAY_REVALIDATE) : null,
  ]);
  const shows: Record<string, NextShow[]> = {};
  picks.forEach((m, i) => {
    const cinemasWithShows = payloads[i]?.data.cinemas;
    if (cinemasWithShows) shows[m.id] = nextShows(cinemasWithShows);
  });
  const renderedAt = nowMs();
  const times: Record<string, FilmTimes[]> = {};
  listed.forEach(({ cinema }, i) => {
    const programme = programmes[i]?.data;
    if (programme?.movies) times[cinema.id] = filmTimes(programme, renderedAt);
  });
  // The cinema list is cached far longer than the times (an hour, then stale for a day): the age
  // shown is that of the times, or a page built a minute ago would call them old. The featured
  // movies' times name their cinemas too, which is what the home page goes by.
  const scraped = new Map<string, string | undefined>(
    listed.map(({ cinema }, i) => [cinema.id, programmes[i]?.data.cinema?.lastScrapedAt]),
  );
  for (const { cinema } of payloads.flatMap((p) => p?.data.cinemas ?? []))
    scraped.set(cinema.id, later(cinema.lastScrapedAt, scraped.get(cinema.id)));
  const dated = cinemas?.data.map((c) => ({
    ...c,
    lastScrapedAt: later(c.lastScrapedAt, scraped.get(c.id)),
  }));
  const asOf = [...scraped.values()].reduce(later, cinemas?.meta.dataAsOf);

  // Everything here hydrates from the server's HTML, so the featured movie, the page's largest
  // element, paints once.
  return (
    <main
      id={MAIN_ID}
      tabIndex={-1}
      className={`home-main flex w-full flex-col${picks.length > 0 ? "" : " home-bare"}`}
    >
      <HomeRows
        citySlug={slug}
        cityName={city ? (msg.cities[city.slug] ?? city.name) : msg.allCities}
        serverDate={day}
        serverToday={today}
        movies={movies}
        cinemas={dated ?? null}
        shows={shows}
        soon={soon ? homeSoon(soon.data, today) : undefined}
        renderedAt={renderedAt}
        times={Object.keys(times).length > 0 ? times : null}
        heading={heading}
        asOf={asOf}
        notice={<DataAgeBar dataAsOf={asOf} renderedAt={renderedAt} />}
      />
    </main>
  );
}
