"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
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
import { browserGet } from "../lib/api";
import { cityAnd, moviePageQuery } from "../lib/cities";
import { addDays, pktDate } from "../lib/time";
import type { Cinema, MovieListItem } from "../lib/types";
import { CityCinemas } from "./CityCinemas";
import { DiscoverRail, GenreTiles, RAIL_POSTERS } from "./CityExtras";
import { DateTabs, dayPhrase, validDate } from "./DateTabs";
import { Hero, heroPick } from "./Hero";
import { FIRST_PAGE, MORE_PAGE, MovieGrid } from "./MovieGrid";
import { PillSelect } from "./PillSelect";

/**
 * The city page's programme (ui.md §3): day pills, sort and filters, the poster grid, the
 * cinemas, genre tiles and the rail, all for the chosen day. The day, sort and filters live
 * in the URL (`?date=&sort=&genre=&lang=&format=`), so a reload or a shared link keeps them.
 *
 * The server render (ISR, every 5 min) carries the list for the PKT day it was built on
 * (`serverDate`); other days load from the same-origin API by date. Just after midnight the
 * server copy can still be yesterday's, so the browser re-reads the PKT date every minute and
 * treats the next day as "today". Only the next day counts, so a device with a wrong clock
 * keeps the server's day. If the new day cannot be loaded, the server's list is shown.
 *
 * The page HTML is {@link Programme} with no URL state (the Suspense fallback), and the client
 * then renders the same markup with the URL's state, so nothing shifts on hydration.
 */
export const DAY_CHECK_MS = 60_000;
/** Posters on a city page's first screen, all sections together (plan §11.3.4). */
export const POSTER_BUDGET = 18;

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
  const params = useSearchParams();
  return <Programme {...props} query={params.toString()} />;
}

export function Programme({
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
  // The hero shows the day's top 3 (ui.md §3.2). Under the default view (most cinemas, no
  // filters) those are the grid's first 3, so the grid skips them (18 posters, 18 movies) —
  // but only when the grid still has a full first page. On a small day the grid lists every
  // movie, so it never looks empty, and the rail gives up posters to stay within 18.
  const hero = loading ? [] : heroPick(list ?? []);
  const heroIds = new Set(hero.map((m) => m.id));
  const skipHero =
    hero.length > 0 && !filtered && sort === "cinemas" && shown.length - hero.length >= FIRST_PAGE;
  const gridMovies = skipHero ? shown.slice(hero.length) : shown;
  const railPosters = Math.max(
    0,
    Math.min(RAIL_POSTERS, POSTER_BUDGET - hero.length - Math.min(gridMovies.length, FIRST_PAGE)),
  );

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

  const chip = (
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

  return (
    <div className="flex flex-col gap-12">
      {hero.length > 0 ? (
        <Hero
          movies={hero}
          showtimesHref={(m) =>
            `/movies/${m.slug}${moviePageQuery(citySlug, day === today ? null : day)}#showtimes`
          }
        />
      ) : null}
      <section
        id="movies"
        aria-labelledby="movies-heading"
        className="flex scroll-mt-24 flex-col gap-4"
      >
        <h2 id="movies-heading" className="sr-only">
          Movies
        </h2>
        <DateTabs
          value={day}
          today={today}
          onChange={(d) => {
            const next = d ?? today;
            setParam("date", next === defaultDay ? null : next);
          }}
          midnightNote
        />
        {rolled ? (
          <p className="text-sm font-medium">
            No more shows today {inPlace}. Showing {dayPhrase(day, today).replace(/^on /, "")}
            &apos;s showtimes.
          </p>
        ) : null}

        <form
          aria-label="Sort and filter movies"
          className="-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]"
          onSubmit={(e) => e.preventDefault()}
        >
          {chip(
            "sort",
            "Sort",
            sort,
            sort !== "cinemas",
            SORTS.map((s) => [s, SORT_LABELS[s]]),
          )}
          {FILTER_KEYS.map((key) =>
            options[key].length > 1
              ? chip(key, FILTER_LABELS[key], filters[key] ?? "", filters[key] !== null, [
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

        <p role="status" aria-live="polite" className="text-sm text-muted">
          {loading
            ? `Loading showtimes ${when}…`
            : list === null || list.length === 0
              ? ""
              : shown.length === list.length
                ? `${list.length} ${list.length === 1 ? "movie" : "movies"} ${when}`
                : `${shown.length} of ${list.length} movies match`}
        </p>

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
            movies={gridMovies}
            citySlug={citySlug}
            priorityFirst={hero.length === 0}
            limit={limit}
            day={day}
            onMore={() => setPaging({ key: query, limit: limit + MORE_PAGE })}
          />
        )}
      </section>

      <CityCinemas
        cinemas={cinemas}
        movies={loading ? null : list}
        cityName={citySlug ? cityName : null}
        when={when}
        renderedAt={renderedAt}
      />

      {list && list.length > 0 ? (
        <>
          <GenreTiles
            movies={list}
            onPick={(g) => {
              setParam("genre", g);
              document.getElementById("movies")?.scrollIntoView?.();
            }}
          />
          <DiscoverRail movies={list.filter((m) => !heroIds.has(m.id))} posters={railPosters} />
        </>
      ) : null}
    </div>
  );
}
