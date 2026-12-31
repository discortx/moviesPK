"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { fill, rich } from "../messages/format";
import { useQuery } from "@tanstack/react-query";
import { useUrlQuery } from "../features/url/useUrlQuery";
import { useScheduleClock } from "../features/time/useScheduleClock";
import { usePktToday } from "../features/time/usePktToday";
import { remaining } from "../lib/schedule";
import { usePathname, useRouter } from "../features/locale/navigation";
import { useId, useMemo, useRef } from "react";
import { sortByDistance } from "../features/location/distance";
import { useRegisterPageScope } from "../features/location/PageScope";
import { useLocation } from "../features/location/useLocation";
import { browserGet } from "../lib/api";
import { CITIES, cityAnd, cityParam, type City } from "../lib/cities";
import { addDays, formatPktTime, nowMs, pktDate } from "../lib/time";
import type { Cinema, DayInfo, Envelope, Movie, Showtime } from "../lib/types";
import { CinemaShowtimeList, type CinemaShows } from "./CinemaShowtimeList";
import { DateTabs, dayPhrase, linkDay, validDate } from "./DateTabs";
import { MoreMovies } from "./MoreMovies";
import { ShowtimesSkeleton } from "./Skeleton";

/**
 * A movie's showtimes for one city and date (plan P3-07, §9.3; design.md §0.6, M11 and M13).
 * The city is `?city=` (shareable) or else the user's city; with neither, it is "All cities":
 * every city's cinemas, under one heading per city. The server renders the "All cities" view
 * of today (or tomorrow, late at night) into the HTML (`initial`, plan_seo.md SEO-05), so
 * search engines see the showtimes and cinema links; other cities and days load in the browser
 * from the same-origin API. Only the query reader suspends.
 *
 * Right after the page header: the h2 naming the scope, the day strip (days with shows, from
 * `/api/v1/days`), one note line ("Times from each cinema's website · as of 7:08 PM PKT ·
 * confirm when you book"), then one row per cinema, nearest first when the user's point is
 * known, else earliest show first. No filters: the times are grouped by variant inside each
 * cinema. The section ends with a row of the scope's other movies (MoreMovies).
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
  renderedAt?: number;
  /** `/api/v1/days?movie=` for all cities; null when it could not be loaded. */
  dates: string[] | null;
}

/** Fresh for the API's 5-minute edge cache, so the server-rendered day is not refetched on mount. */
const FRESH_MS = 5 * 60 * 1000;

type Props = { slug: string; title: string; initial?: MovieShowtimesInitial };
export function MovieShowtimes({ slug, title, initial }: Props) {
  const { query: search, ask, reader } = useUrlQuery();
  const params = new URLSearchParams(search);
  const msg = useMessages();
  const router = useRouter();
  const pathname = usePathname();
  const id = useId();
  const location = useLocation();

  const today = usePktToday(pktDate(new Date(initial?.renderedAt ?? nowMs())));
  const urlCity = params.get("city");
  const city = location.cities.find((c) => c.slug === urlCity) ?? location.city;
  const picked = params.get("date");
  const asked = validDate(picked, today);

  const setParam = (key: string, value: string | null) => {
    const next = ask((p) => {
      if (value === null) p.delete(key);
      else p.set(key, value);
      return p;
    });
    router.replace(`${pathname}${next}`, { scroll: false });
  };

  const citySlug = city?.slug ?? null;
  // The nav's city menu changes this section's city in place (design.md §G.2): the nav saves
  // the choice, this sets `?city=` and moves focus to the section's heading.
  const heading = useRef<HTMLHeadingElement>(null);
  useRegisterPageScope(citySlug, (slug) => {
    setParam("city", slug);
    heading.current?.focus();
  });
  const cityName = city ? (msg.cities[city.slug] ?? city.name) : null;
  const inPlace = cityName ? fill(msg.place.city, { city: cityName }) : msg.place.any;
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
  const raw = askedQuery.data?.data.cinemas ?? [];
  const now =
    useScheduleClock(
      initial?.renderedAt ?? nowMs(),
      raw.flatMap((g) => g.showtimes.map((s) => s.startsAt)),
    ) ?? nowMs();
  const tryTomorrow = picked === null && askedQuery.isSuccess && remaining(raw, now).length === 0;
  const tomorrowQuery = useQuery({
    queryKey: ["movie-showtimes", slug, citySlug, tomorrow],
    queryFn: load(tomorrow),
    enabled: tryTomorrow,
    initialData: seed(tomorrow),
    staleTime: FRESH_MS,
  });
  const rolled = tryTomorrow && (tomorrowQuery.data?.data.cinemas.length ?? 0) > 0;
  const date = rolled ? tomorrow : asked;
  // The day the cinema and movie links carry. The server's HTML keeps clean links, so a page
  // that moved to tomorrow by itself adds the day once the browser's clock has ticked.
  const inBrowser = now !== initial?.renderedAt;
  const carried = picked !== null || inBrowser ? linkDay(date, today, picked) : null;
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

  const cinemas = useMemo(() => remaining(query.data?.data.cinemas ?? [], now), [query.data, now]);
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

  const when = dayPhrase(date, today, msg);

  return (
    <section
      id="showtimes"
      aria-labelledby={`${id}-h`}
      className="flex scroll-mt-24 flex-col gap-5"
    >
      {reader}
      <h2 id={`${id}-h`} ref={heading} tabIndex={-1} className="section-title">
        {cityName ? fill(msg.movie.inCity, { city: cityName }) : msg.movie.inAll}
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
          // Today is written out when another day is on show: with no day in the address and
          // nothing left today, the page would move to tomorrow again.
          onChange={(d) => setParam("date", d === null && date !== today ? today : d)}
        />
        {rolled ? (
          <p className="m-0 text-sm font-medium">
            {rich(msg.movie.rolled, { title: <bdi>{title}</bdi>, place: inPlace })}
          </p>
        ) : null}
        {groups.length > 0 ? (
          <p className="showtimes-note">
            {asOf
              ? rich(msg.movie.noteAsOf, {
                  time: <time dateTime={asOf}>{formatPktTime(asOf)}</time>,
                })
              : msg.movie.note}
          </p>
        ) : null}
      </div>

      {query.isPending ? (
        <ShowtimesSkeleton />
      ) : query.isError ? (
        <p role="status">
          {msg.loadFailed}{" "}
          <button type="button" className="underline" onClick={() => void query.refetch()}>
            {msg.tryAgain}
          </button>
        </p>
      ) : groups.length === 0 ? (
        <p role="status">
          {rich(msg.movie.none, { title: <bdi>{title}</bdi>, place: inPlace, when })}
        </p>
      ) : city ? (
        <CinemaShowtimeList groups={groups} cityName={cityName ?? city.name} date={carried} />
      ) : (
        byCity(groups).map((g) => (
          <section key={g.city.slug} aria-labelledby={`${id}-${g.city.slug}`}>
            <h3 id={`${id}-${g.city.slug}`} className="mb-3 text-xl font-bold tracking-tight">
              {msg.cities[g.city.slug] ?? g.city.name}
            </h3>
            <CinemaShowtimeList
              groups={g.groups}
              cityName={msg.cities[g.city.slug] ?? g.city.name}
              level={4}
              date={carried}
            />
          </section>
        ))
      )}

      <MoreMovies
        slug={slug}
        citySlug={citySlug}
        cityName={cityName}
        date={date}
        linkDate={carried}
      />
    </section>
  );
}
