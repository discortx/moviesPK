"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId, useMemo, useRef } from "react";
import { sortByDistance } from "../features/location/distance";
import { useRegisterPageScope } from "../features/location/PageScope";
import { useLocation } from "../features/location/useLocation";
import { LANGUAGE_NAMES } from "../features/movies/filters";
import {
  TIME_WINDOWS,
  matchesShowtime,
  parseShowtimeFilters,
  pktHour,
  showtimeOptions,
  type TimeWindow,
} from "../features/showtimes/filters";
import { browserGet } from "../lib/api";
import { CITIES, cityAnd, moviePageQuery, type City } from "../lib/cities";
import { addDays, pktDate } from "../lib/time";
import type { Cinema, Envelope, Movie, MovieListItem, Showtime } from "../lib/types";
import { BookingNote } from "./BookingNote";
import { CinemaShowtimeList, type CinemaShows } from "./CinemaShowtimeList";
import { DateTabs, dayPhrase, validDate } from "./DateTabs";
import { PillSelect } from "./PillSelect";
import { ShowtimesSkeleton } from "./Skeleton";

/**
 * A movie's showtimes for one city and date (plan P3-07, §9.3; ui.md §4.1). The city is
 * `?city=` (shareable) or else the user's city; with neither, it is "All cities": every city's
 * cinemas, under one heading per city. The server renders the "All cities" view of today (or
 * tomorrow, late at night) into the HTML (`initial`, plan_seo.md SEO-05), so search engines
 * see the showtimes and cinema links; other cities and days load in the browser from the
 * same-origin API, as before. `useSearchParams` makes Next skip a static page's Suspense
 * children on the server, so the page uses `MovieShowtimesStatic` (no URL query) as the
 * fallback: that is what the HTML carries, and the browser swaps in `MovieShowtimes`.
 * Day pills with the midnight line; a filter appears only when its values vary that day; one
 * group per cinema, nearest first when the user's point is known, else earliest show first.
 * Date, format, language and time window live in the URL. "Also showing" closes the section.
 */
const FILTER_KEYS = ["format", "lang", "time"] as const;
export const ALSO_SHOWING = 8;

/** The time windows the day's shows fall in, in day order. */
export function timeWindowsOf(shows: readonly Showtime[]): TimeWindow[] {
  const hours = shows.map((s) => pktHour(s.startsAt));
  return (Object.keys(TIME_WINDOWS) as TimeWindow[]).filter((k) =>
    hours.some((h) => h >= TIME_WINDOWS[k].from && h < TIME_WINDOWS[k].to),
  );
}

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
export interface MovieShowtimesPayload {
  movie: Movie;
  /** Absent for all cities. */
  city?: string;
  date: string;
  cinemas: { cinema: Cinema; showtimes: Showtime[] }[];
}

type Payload = MovieShowtimesPayload;

/** The server's "All cities" data: one envelope per day it loaded, and that day's movie list. */
export interface MovieShowtimesInitial {
  days: Envelope<Payload>[];
  others: { date: string; list: Envelope<MovieListItem[]> } | null;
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
  const urlFilters = parseShowtimeFilters(new URLSearchParams(params.toString()));

  const replaceWith = (next: URLSearchParams) => {
    const qs = next.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
  };
  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value === null) next.delete(key);
    else next.set(key, value);
    replaceWith(next);
  };
  const clearFilters = () => {
    const next = new URLSearchParams(params.toString());
    for (const k of FILTER_KEYS) next.delete(k);
    replaceWith(next);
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
  // The city's other movies that day: the city page's request, so often already cached.
  const others = useQuery({
    queryKey: ["city-movies", citySlug, date],
    queryFn: () => browserGet<MovieListItem[]>(`movies?${cityAnd(citySlug)}date=${date}`),
    initialData:
      citySlug === null && initial?.others?.date === date ? initial.others.list : undefined,
    staleTime: FRESH_MS,
  });

  const allShows = useMemo(
    () => query.data?.data.cinemas.flatMap((c) => c.showtimes) ?? [],
    [query.data],
  );
  const options = useMemo(
    () => ({ ...showtimeOptions(allShows), time: timeWindowsOf(allShows) }),
    [allShows],
  );
  // URL values that are not in this day's payload are ignored (as on the city page).
  const filters = {
    format:
      urlFilters.format && options.format.includes(urlFilters.format) ? urlFilters.format : null,
    lang: urlFilters.lang && options.lang.includes(urlFilters.lang) ? urlFilters.lang : null,
    time: urlFilters.time && options.time.includes(urlFilters.time) ? urlFilters.time : null,
  };
  const filtered = filters.format !== null || filters.lang !== null || filters.time !== null;

  const groups: CinemaShows[] = useMemo(() => {
    const raw = (query.data?.data.cinemas ?? [])
      .map((g) => ({ ...g, showtimes: g.showtimes.filter((s) => matchesShowtime(s, filters)) }))
      .filter((g) => g.showtimes.length > 0);
    const point = location.source === "gps" ? location.point : null;
    if (point === null) return byEarliestShow(raw);
    return sortByDistance(
      raw.map((g) => ({ ...g, location: g.cinema.location })),
      point,
    ).map(({ cinema, showtimes, distanceKm }) => ({ cinema, showtimes, distanceKm }));
  }, [query.data, filters.format, filters.lang, filters.time, location.source, location.point]); // eslint-disable-line react-hooks/exhaustive-deps

  const when = dayPhrase(date, today);
  const alsoShowing = (others.data?.data ?? []).filter((m) => m.slug !== slug);
  const pills: { key: (typeof FILTER_KEYS)[number]; label: string; choices: [string, string][] }[] =
    [
      { key: "format", label: "Format", choices: options.format.map((f) => [f, f]) },
      {
        key: "lang",
        label: "Language",
        choices: options.lang.map((l) => [l, LANGUAGE_NAMES[l] ?? l]),
      },
      {
        key: "time",
        label: "Time",
        choices: options.time.map((k) => [k, TIME_WINDOWS[k].label]),
      },
    ];

  return (
    <>
      <section
        id="showtimes"
        aria-labelledby={`${id}-h`}
        className="flex scroll-mt-24 flex-col gap-5"
      >
        <div className="section-head">
          <div>
            <h2 id={`${id}-h`} ref={heading} tabIndex={-1}>
              {city ? `Showtimes in ${city.name}` : "Showtimes in all cities"}
            </h2>
            <p>
              By cinema, {location.source === "gps" ? "nearest first" : "earliest show first"}. All
              times are PKT.
            </p>
          </div>
        </div>

        <DateTabs
          value={date}
          today={today}
          onChange={(d) => setParam("date", d === null && rolled ? today : d)}
          midnightNote
        />
        {rolled ? (
          <p className="text-sm font-medium">
            No more shows of {title} today {inPlace}. Showing tomorrow&apos;s.
          </p>
        ) : null}

        {pills.some((p) => p.choices.length > 1) ? (
          <form
            aria-label="Filter showtimes"
            className="-mx-(--page-x) flex snap-x scroll-px-(--page-x) gap-2 overflow-x-auto px-(--page-x) pb-1 [scrollbar-width:none]"
            onSubmit={(e) => e.preventDefault()}
          >
            {pills
              .filter((p) => p.choices.length > 1)
              .map((p) => (
                <PillSelect
                  key={p.key}
                  id={`${id}-${p.key}`}
                  label={p.label}
                  value={filters[p.key] ?? ""}
                  active={filters[p.key] !== null}
                  choices={[["", "All"], ...p.choices]}
                  onChange={(v) => setParam(p.key, v || null)}
                />
              ))}
          </form>
        ) : null}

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
          allShows.length === 0 ? (
            <p role="status">
              {title} has no showtimes listed {inPlace} {when}. Cinemas publish their schedules at
              different times, so try another day.
            </p>
          ) : (
            <p role="status" className="flex flex-wrap items-center gap-3">
              No showtimes match these filters.
              {filtered ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="min-h-11 rounded-full border border-control px-4 text-sm font-medium hover:bg-foreground/5"
                >
                  Clear filters
                </button>
              ) : null}
            </p>
          )
        ) : (
          <>
            <BookingNote />
            {city ? (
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
          </>
        )}
      </section>

      {alsoShowing.length > 0 ? (
        <section aria-labelledby={`${id}-also`} className="flex flex-col gap-4">
          <div className="section-head">
            <h2 id={`${id}-also`}>Also showing {when}</h2>
            {alsoShowing.length > ALSO_SHOWING ? (
              <Link
                href={`/${citySlug ?? ""}${date === today ? "" : `?date=${date}`}`}
                className="btn btn-ghost"
              >
                All {alsoShowing.length + 1} movies {city ? `in ${city.name}` : ""}
              </Link>
            ) : null}
          </div>
          <ul className="flex flex-wrap gap-2">
            {alsoShowing.slice(0, ALSO_SHOWING).map((m) => (
              <li key={m.id}>
                <Link
                  href={`/movies/${m.slug}${moviePageQuery(citySlug, date === today ? null : date)}`}
                  className="chip text-foreground"
                >
                  {m.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
