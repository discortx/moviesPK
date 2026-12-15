"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import {
  FILTER_KEYS,
  SORTS,
  SORT_LABELS,
  applyFilters,
  filterOptions,
  label,
  parseFilters,
  parseSort,
  sortMovies,
  withFilter,
  type FilterKey,
} from "../features/movies/filters";
import { heroPick } from "../features/movies/hero";
import { useUrlQuery } from "../features/url/useUrlQuery";
import { browserGet } from "../lib/api";
import { cityAnd } from "../lib/cities";
import { addDays, pktDate } from "../lib/time";
import type { Cinema, MovieListItem } from "../lib/types";
import { CityCinemas } from "./CityCinemas";
import { DateTabs, MIDNIGHT_NOTE, dayPhrase, validDate } from "./DateTabs";
import { FIRST_PAGE, MORE_PAGE, MovieGrid } from "./MovieGrid";
import { PillSelect } from "./PillSelect";

/**
 * The city page's programme (figma-redesign-plan.md, PR 3), under the hero and the location
 * bar (`CityView`): day pills, genre chips with sort and the other filters, the full poster
 * grid and the cinemas, all for the chosen day. The day, sort
 * and filters live in the URL (`?date=&sort=&genre=&lang=&format=`), so a reload or a shared
 * link keeps them.
 *
 * The server render (ISR, every 5 min) carries the list for the PKT day it was built on
 * (`serverDate`); other days load from the same-origin API by date. Just after midnight the
 * server copy can still be yesterday's, so the browser re-reads the PKT date every minute and
 * treats the next day as "today". Only the next day counts, so a device with a wrong clock
 * keeps the server's day. If the new day cannot be loaded, the server's list is shown.
 *
 * The page HTML is the programme with no URL state; it hydrates as it is, and the URL's state
 * (`useUrlQuery`) arrives just after, so the server's HTML is reused instead of rebuilt.
 */
export const DAY_CHECK_MS = 60_000;

/** The current PKT date, re-read every minute. `initial` on the server and first render. */
function usePktToday(initial: string): string {
  const [today, setToday] = useState(initial);
  useEffect(() => {
    const check = () => setToday(pktDate());
    check(); // after hydration, so the first render matches the server HTML
    const timer = setInterval(check, DAY_CHECK_MS);
    return () => clearInterval(timer);
  }, []);
  return today;
}

const FILTER_LABELS: Record<FilterKey, string> = {
  genre: "Genre",
  lang: "Language",
  format: "Format",
};

interface Props {
  /** The city, or null for all cities. */
  citySlug: string | null;
  /** The city's name, or "All cities". */
  cityName: string;
  serverDate: string;
  /** The PKT date when the server rendered; defaults to `serverDate`. When it is the day
   * before `serverDate`, today had no shows left and the server sent tomorrow's list. */
  serverToday?: string;
  /** The server's list for `serverDate`; null when the API could not be reached. */
  movies: readonly MovieListItem[] | null;
  cinemas: readonly Cinema[];
  /** The server's clock when it rendered the page (stale notes). */
  renderedAt: number;
}

export function CityProgramme(props: Props) {
  const { query, reader } = useUrlQuery();
  return (
    <>
      {reader}
      <Programme {...props} query={query} />
    </>
  );
}

function Programme({
  citySlug,
  cityName,
  serverDate,
  serverToday = serverDate,
  movies,
  cinemas,
  renderedAt,
  query,
}: Props & { query: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const id = useId();
  const params = new URLSearchParams(query);

  const clientToday = usePktToday(serverToday);
  const today = clientToday === addDays(serverToday, 1) ? clientToday : serverToday;
  // Late in the evening today can have no shows left: the server then sends tomorrow's list,
  // and that is the day shown when the URL names none.
  const defaultDay = serverDate > today ? serverDate : today;
  const picked = params.get("date");
  const day = picked === null ? defaultDay : validDate(picked, today);
  const rolled = picked === null && day !== today;
  const fromServer = day === serverDate;
  const inPlace = citySlug ? `in ${cityName}` : "in any city";
  const dayQuery = useQuery({
    queryKey: ["city-movies", citySlug, day],
    queryFn: () => browserGet<MovieListItem[]>(`movies?${cityAnd(citySlug)}date=${day}`),
    enabled: !fromServer,
    staleTime: 5 * 60 * 1000,
  });
  const loading = !fromServer && dayQuery.isPending;
  const list: readonly MovieListItem[] | null = fromServer
    ? movies
    : dayQuery.isSuccess
      ? dayQuery.data.data
      : dayQuery.isError && picked === null
        ? movies // today's list failed after midnight: keep the server's
        : null;
  const when = dayPhrase(day, today);

  const options = filterOptions(list ?? []);
  const filters = parseFilters(params, options);
  const sort = parseSort(params);
  const shown = sortMovies(applyFilters(list ?? [], filters), sort);
  const filtered = FILTER_KEYS.some((k) => filters[k] !== null);
  // The server page shows a hero for its day when it has enough movies; the grid's first
  // poster is then not the LCP image. The grid always lists every movie.
  const hasHero = heroPick(movies ?? []).length > 0;
  const genres = genreCounts(list ?? []);

  // "Show more" pages reset whenever the day, sort or filters change.
  const [paging, setPaging] = useState({ key: query, limit: FIRST_PAGE });
  const limit = paging.key === query ? paging.limit : FIRST_PAGE;

  const setParam = (key: string, value: string | null) =>
    router.replace(`${pathname}${withFilter(params, key, value)}`, { scroll: false });
  const clearAll = () => {
    const next = new URLSearchParams(params);
    for (const k of [...FILTER_KEYS, "sort"]) next.delete(k);
    const qs = next.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
  };

  const select = (
    key: string,
    text: string,
    value: string,
    active: boolean,
    choices: [string, string][],
  ) => (
    <PillSelect
      key={key}
      id={`${id}-${key}`}
      label={text}
      value={value}
      active={active}
      choices={choices}
      onChange={(v) => setParam(key, v === "" || (key === "sort" && v === "cinemas") ? null : v)}
    />
  );
  const genreChip = (value: string | null, text: string, n: number) => (
    <button
      key={value ?? ""}
      type="button"
      aria-pressed={filters.genre === value}
      onClick={() => setParam("genre", value)}
      className="chip"
    >
      {text} <span className="chip-count">{n}</span>{" "}
      <span className="sr-only">{n === 1 ? "movie" : "movies"}</span>
    </button>
  );

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <section
        id="movies"
        aria-labelledby="movies-heading"
        className="flex scroll-mt-24 flex-col gap-4"
      >
        <h2 id="movies-heading" className="sr-only">
          Movies
        </h2>
        <div className="city-toolbar">
          <div className="city-days">
            <DateTabs
              value={day}
              today={today}
              onChange={(d) => {
                const next = d ?? today;
                setParam("date", next === defaultDay ? null : next);
              }}
            />
          </div>
          <div className="city-status">
            <p
              role="status"
              aria-live="polite"
              className="font-medium text-foreground empty:hidden"
            >
              {loading
                ? `Loading showtimes ${when}…`
                : list === null || list.length === 0
                  ? ""
                  : shown.length === list.length
                    ? `${list.length} ${list.length === 1 ? "movie" : "movies"} ${when}`
                    : `${shown.length} of ${list.length} movies match`}
            </p>
            <p>{MIDNIGHT_NOTE}</p>
          </div>
          <div className="city-filters">
            {genres.length > 1 ? (
              <div role="group" aria-label="Genre" className="city-genres">
                {genreChip(null, "All", list?.length ?? 0)}
                {genres.map(([g, n]) => genreChip(g, label("genre", g), n))}
              </div>
            ) : null}
            <form
              aria-label="Sort and filter movies"
              className="city-sort"
              onSubmit={(e) => e.preventDefault()}
            >
              {select(
                "sort",
                "Sort",
                sort,
                sort !== "cinemas",
                SORTS.map((s) => [s, SORT_LABELS[s]]),
              )}
              {FILTER_KEYS.map((key) =>
                key !== "genre" && options[key].length > 1
                  ? select(key, FILTER_LABELS[key], filters[key] ?? "", filters[key] !== null, [
                      ["", "All"],
                      ...options[key].map((v): [string, string] => [v, label(key, v)]),
                    ])
                  : null,
              )}
              {filtered || sort !== "cinemas" ? (
                <button
                  type="button"
                  onClick={clearAll}
                  className="min-h-11 shrink-0 px-2 text-sm underline"
                >
                  Clear all
                </button>
              ) : null}
            </form>
          </div>
        </div>
        {rolled ? (
          <p className="text-sm font-medium">
            No more shows today {inPlace}. Showing {dayPhrase(day, today).replace(/^on /, "")}
            &apos;s showtimes.
          </p>
        ) : null}

        {loading ? null : list === null ? (
          <p>Showtimes are not available right now. Please try again shortly.</p>
        ) : list.length === 0 ? (
          <p>
            {day === today
              ? `No more shows today ${inPlace}. Try tomorrow: times are usually published a few days ahead.`
              : `No shows ${when} ${inPlace} yet. Times are usually published a few days ahead. Try another day.`}
          </p>
        ) : shown.length === 0 ? (
          <p>No movie matches these filters.</p>
        ) : (
          <MovieGrid
            movies={shown}
            citySlug={citySlug}
            priorityFirst={!hasHero}
            limit={limit}
            day={day}
            onMore={() => setPaging({ key: query, limit: limit + MORE_PAGE })}
          />
        )}
      </section>

      <CityCinemas
        className="mt-4 sm:mt-8"
        cinemas={cinemas}
        movies={loading ? null : list}
        cityName={citySlug ? cityName : null}
        when={when}
        renderedAt={renderedAt}
      />
    </div>
  );
}

/** The day's genres with how many movies each, most first (then A–Z). */
export function genreCounts(movies: readonly MovieListItem[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const m of movies) for (const g of m.genres) counts.set(g, (counts.get(g) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
