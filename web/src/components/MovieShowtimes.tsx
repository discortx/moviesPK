"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId, useMemo, useRef } from "react";
import { sortByDistance } from "../features/location/distance";
import { useRegisterPageScope } from "../features/location/PageScope";
import { useLocation } from "../features/location/useLocation";
import { browserGet } from "../lib/api";
import { CITIES, cityAnd, cityParam, moviePageQuery, type City } from "../lib/cities";
import { addDays, formatPktTime, pktDate } from "../lib/time";
import type { Cinema, DayInfo, Envelope, Movie, Showtime } from "../lib/types";
import { CinemaShowtimeList, type CinemaShows } from "./CinemaShowtimeList";
import { DateTabs, dayPhrase, validDate } from "./DateTabs";
import { ShowtimesSkeleton } from "./Skeleton";

/**
 * A movie's showtimes for one city and date (plan P3-07, §9.3; design.md §0.6, M11 and M13).
 * The city is `?city=` (shareable) or else the user's city; with neither, it is "All cities":
 * every city's cinemas, under one heading per city. The server renders the "All cities" view
 * of today (or tomorrow, late at night) into the HTML (`initial`, plan_seo.md SEO-05), so
 * search engines see the showtimes and cinema links; other cities and days load in the browser
 * from the same-origin API. `useSearchParams` makes Next skip a static page's Suspense
 * children on the server, so the page uses `MovieShowtimesStatic` (no URL query) as the
 * fallback: that is what the HTML carries, and the browser swaps in `MovieShowtimes`.
 *
 * Right after the page header: the h2 naming the scope, the day strip (days with shows, from
 * `/api/v1/days`), one note line ("Times from each cinema's website · as of 7:08 PM PKT ·
 * confirm when you book"), then one row per cinema, nearest first when the user's point is
 * known, else earliest show first. No filters: the times are grouped by variant inside each
 * cinema. The section ends with one link to the scope's other movies.
 */

/** The groups split by city, in the bundled city order (Lahore, Karachi, ...). */
export function byCity<T extends { cinema: { city: string } }>(
  groups: readonly T[],
): { city: City; groups: T[] }[] {
  return CITIES.map((city) => ({
    city,
    groups: groups.filter((g) => g.cinema.city === city.slug),
  })).filter((g) => g.groups.length > 0);
}

/** Cinemas whose first show is earliest come first (ties: A to Z). */
export function byEarliestShow<T extends { cinema: { name: string }; showtimes: Showtime[] }>(
  groups: readonly T[],
): T[] {
  const first = (g: T) => g.showtimes.reduce((m, s) => (s.startsAt < m ? s.startsAt : m), "~");
  return [...groups].sort(
    (a, b) => first(a).localeCompare(first(b)) || a.cinema.name.localeCompare(b.cinema.name),
  );
}

/** The newest successful scrape among these cinemas, or undefined. */
export function newestScrape(cinemas: readonly { lastScrapedAt?: string }[]): string | undefined {
  return cinemas.reduce<string | undefined>(
    (m, c) => (c.lastScrapedAt && (!m || c.lastScrapedAt > m) ? c.lastScrapedAt : m),
    undefined,
  );
}

export interface MovieShowtimesPayload {
  movie: Movie;
  /** Absent for all cities. */
  city?: string;
  date: string;
  cinemas: { cinema: Cinema; showtimes: Showtime[] }[];
}

type Payload = MovieShowtimesPayload;

/** The server's "All cities" data: one envelope per day it loaded, and the dates with shows. */
export interface MovieShowtimesInitial {
  days: Envelope<Payload>[];
  /** `/api/v1/days?movie=` for all cities; null when it could not be loaded. */
  dates: string[] | null;
}

/** Fresh for the API's 5-minute edge cache, so the server-rendered day is not refetched on mount. */
const FRESH_MS = 5 * 60 * 1000;

type Props = { slug: string; title: string; initial?: MovieShowtimesInitial };
type Query = Pick<URLSearchParams, "get" | "toString">;
const NO_QUERY: Query = new URLSearchParams();

/** The showtimes for the URL's city, date and filters (needs a Suspense boundary). */
export function MovieShowtimes(props: Props) {
  return <ShowtimesView {...props} params={useSearchParams()} />;
}

/** The same view with no URL query: the server-rendered "All cities" fallback. */
export function MovieShowtimesStatic(props: Props) {
  return <ShowtimesView {...props} params={NO_QUERY} />;
}

function ShowtimesView({ slug, title, initial, params }: Props & { params: Query }) {
  const router = useRouter();
  const pathname = usePathname();
  const id = useId();
  const location = useLocation();

  const today = pktDate();
  const urlCity = params.get("city");
  const city = location.cities.find((c) => c.slug === urlCity) ?? location.city;
  const picked = params.get("date");
  const asked = validDate(picked, today);

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value === null) next.delete(key);
    else next.set(key, value);
    const qs = next.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
  };

  const citySlug = city?.slug ?? null;
  // The nav's city menu changes this section's city in place (design.md §G.2): the nav saves
  // the choice, this sets `?city=` and moves focus to the section's heading.
  const heading = useRef<HTMLHeadingElement>(null);
  useRegisterPageScope(citySlug, (slug) => {
    setParam("city", slug);
    heading.current?.focus();
  });
  const inPlace = city ? `in ${city.name}` : "in any city";
  const load = (d: string) => () =>
    browserGet<Payload>(`movies/${slug}/showtimes?${cityAnd(citySlug)}date=${d}`);
  // The server rendered "All cities" only: its data seeds that view, for the days it loaded.
  const seed = (d: string) =>
    citySlug === null ? initial?.days.find((e) => e.data.date === d) : undefined;
  const askedQuery = useQuery({
    queryKey: ["movie-showtimes", slug, citySlug, asked],
    queryFn: load(asked),
    initialData: seed(asked),
    staleTime: FRESH_MS,
  });
  // No day in the URL and none left today (late evening): show tomorrow instead.
  const tomorrow = addDays(today, 1);
  const tryTomorrow =
    picked === null && askedQuery.isSuccess && askedQuery.data.data.cinemas.length === 0;
  const tomorrowQuery = useQuery({
    queryKey: ["movie-showtimes", slug, citySlug, tomorrow],
    queryFn: load(tomorrow),
    enabled: tryTomorrow,
    initialData: seed(tomorrow),
    staleTime: FRESH_MS,
  });
  const rolled = tryTomorrow && (tomorrowQuery.data?.data.cinemas.length ?? 0) > 0;
  const date = rolled ? tomorrow : asked;
  const query = rolled
    ? tomorrowQuery
    : tryTomorrow && tomorrowQuery.isPending
      ? tomorrowQuery
      : askedQuery;
  // The dates with shows of this movie in the scope, for the day strip.
  const dates = useQuery({
    queryKey: ["days", slug, citySlug],
    queryFn: () => browserGet<DayInfo[]>(`days?movie=${slug}${cityParam(citySlug)}`),
    initialData:
      citySlug === null && initial?.dates
        ? {
            data: initial.dates.map((date) => ({ date, movies: 1, cinemas: 1 })),
            meta: { generatedAt: "" },
          }
        : undefined,
    staleTime: FRESH_MS,
  });

  const cinemas = useMemo(() => query.data?.data.cinemas ?? [], [query.data]);
  const groups: CinemaShows[] = useMemo(() => {
    const raw = cinemas.filter((g) => g.showtimes.length > 0);
    const point = location.source === "gps" ? location.point : null;
    if (point === null) return byEarliestShow(raw);
    return sortByDistance(
      raw.map((g) => ({ ...g, location: g.cinema.location })),
      point,
    ).map(({ cinema, showtimes, distanceKm }) => ({ cinema, showtimes, distanceKm }));
  }, [cinemas, location.source, location.point]);
  const asOf = newestScrape(groups.map((g) => g.cinema));

  const when = dayPhrase(date, today);
  // The full list with its day strip and filters (`/movies`, owner 2026-12-17).
  const moviesHref = `/movies${moviePageQuery(citySlug, date === today ? null : date)}`;

  return (
    <section
      id="showtimes"
      aria-labelledby={`${id}-h`}
      className="flex scroll-mt-24 flex-col gap-5"
    >
      <h2 id={`${id}-h`} ref={heading} tabIndex={-1} className="section-title">
        {city ? `Showtimes in ${city.name}` : "Showtimes in all cities"}
      </h2>

      <div className="flex flex-col gap-3">
        <DateTabs
          value={date}
          today={today}
          days={
            dates.isSuccess && Array.isArray(dates.data.data)
              ? dates.data.data.map((d) => d.date)
              : null
          }
          onChange={(d) => setParam("date", d === null && rolled ? today : d)}
        />
        {rolled ? (
          <p className="m-0 text-sm font-medium">
            No more shows of {title} today {inPlace}. Showing tomorrow&apos;s.
          </p>
        ) : null}
        {groups.length > 0 ? (
          <p className="showtimes-note">
            Times from each cinema&apos;s website
            {asOf ? (
              <>
                {" "}
                · as of <time dateTime={asOf}>{formatPktTime(asOf)}</time> PKT
              </>
            ) : null}{" "}
            · confirm when you book
          </p>
        ) : null}
      </div>

      {query.isPending ? (
        <ShowtimesSkeleton />
      ) : query.isError ? (
        <p role="status">
          Couldn&apos;t load showtimes.{" "}
          <button type="button" className="underline" onClick={() => void query.refetch()}>
            Try again
          </button>
        </p>
      ) : groups.length === 0 ? (
        <p role="status">
          {title} has no showtimes listed {inPlace} {when}. Cinemas publish their schedules at
          different times, so try another day.
        </p>
      ) : city ? (
        <CinemaShowtimeList groups={groups} cityName={city.name} />
      ) : (
        byCity(groups).map((g) => (
          <section key={g.city.slug} aria-labelledby={`${id}-${g.city.slug}`}>
            <h3 id={`${id}-${g.city.slug}`} className="mb-3 text-xl font-bold tracking-tight">
              {g.city.name}
            </h3>
            <CinemaShowtimeList groups={g.groups} cityName={g.city.name} level={4} />
          </section>
        ))
      )}

      <p className="m-0">
        <Link href={moviesHref} className="font-semibold">
          {city ? `All movies in ${city.name}` : "All movies in all cities"}
          <span aria-hidden="true"> →</span>
        </Link>
      </p>
    </section>
  );
}
