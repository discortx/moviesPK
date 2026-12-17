"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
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
import { featuredPick } from "../features/movies/hero";
import { usePktToday } from "../features/time/usePktToday";
import { useUrlQuery } from "../features/url/useUrlQuery";
import { browserGet } from "../lib/api";
import { cityAnd } from "../lib/cities";
import { addDays, formatPktShortDay } from "../lib/time";
import type { MovieListItem } from "../lib/types";
import { DateTabs, dayPhrase, validDate } from "./DateTabs";
import { FilterSheet, type FilterSheetHandle } from "./FilterSheet";
import { useGlide } from "./useGlide";
import { Hero } from "./Hero";
import { FIRST_PAGE, MORE_PAGE, MovieGrid } from "./MovieGrid";

/** How many genres sit in the toolbar; the rest are in the filter sheet (design.md M6). */
export const TOP_GENRES = 3;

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
  /** The city the server's list is for, when it differs from `citySlug` (`/movies`: the
   * server renders all cities, and a city chosen in the browser loads its own list). */
  serverCity?: string | null;
  /** Draw the featured movie above the heading (home and city pages); `/movies` has none. */
  hero?: boolean;
  /** The dates with shows in this scope (`/api/v1/days`); null shows every day. */
  days: readonly string[] | null;
  /** How many cinemas the scope lists (the link to /cinemas). */
  cinemaCount: number;
  /** The page's heading (server-rendered), drawn under the featured movie. */
  header: ReactNode;
}

/**
 * The home and city pages' programme (design.md §0.6, M5–M9): the featured movie, the page's
 * heading (passed in), the toolbar (day strip; All, the day's top genres and a
 * Filters button; the active filters as removable chips), the poster grid, and one link to the
 * scope's cinemas. The day, sort and filters live in the URL
 * (`?date=&sort=&genre=&lang=&format=`), so a reload or a shared link keeps them; the featured
 * movie follows the day.
 *
 * The server render (ISR, every 5 min) carries the list for the PKT day it was built on
 * (`serverDate`); other days load from the same-origin API by date. Just after midnight the
 * server copy can still be yesterday's, so the browser re-reads the PKT date every minute and
 * treats the next day as "today". Only the next day counts, so a device with a wrong clock
 * keeps the server's day. If the new day cannot be loaded, the server's list is shown.
 *
 * The page HTML is the programme with no URL state; it hydrates as it is, and the URL's state
 * (`useUrlQuery`) arrives just after, so the server's HTML (the featured movie, the page's
 * LCP element, included) is reused instead of rebuilt.
 */
export function CityProgramme(props: Props) {
  const { query, reader } = useUrlQuery();
  return (
    <>
      {reader}
      <Programme {...props} query={query} />
    </>
  );
}

export function Programme({
  citySlug,
  cityName,
  serverDate,
  serverToday = serverDate,
  movies,
  serverCity = citySlug,
  hero = true,
  days,
  cinemaCount,
  header,
  query,
}: Props & { query: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = new URLSearchParams(query);
  const sheet = useRef<FilterSheetHandle>(null);
  // The chosen genre's fill slides along the row (useGlide).
  const genreRow = useGlide<HTMLDivElement>('.chip[aria-pressed="true"]');

  const clientToday = usePktToday(serverToday);
  const today = clientToday === addDays(serverToday, 1) ? clientToday : serverToday;
  // Late in the evening today can have no shows left: the server then sends tomorrow's list,
  // and that is the day shown when the URL names none.
  const defaultDay = serverDate > today ? serverDate : today;
  const picked = params.get("date");
  const day = picked === null ? defaultDay : validDate(picked, today);
  const rolled = picked === null && day !== today;
  const fromServer = day === serverDate && citySlug === serverCity;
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
      : dayQuery.isError && picked === null && citySlug === serverCity
        ? movies // today's list failed after midnight: keep the server's
        : null;
  const when = dayPhrase(day, today);

  // The featured movie follows the day; while another day loads, the last one stays.
  const [lastList, setLastList] = useState(list);
  if (list !== null && list !== lastList) setLastList(list);
  const featured = hero ? featuredPick(list ?? lastList ?? []) : null;

  const options = filterOptions(list ?? []);
  const filters = parseFilters(params, options);
  const sort = parseSort(params);
  const shown = sortMovies(applyFilters(list ?? [], filters), sort);
  const topGenres = genreCounts(list ?? [])
    .filter(([g]) => g !== "other")
    .slice(0, TOP_GENRES)
    .map(([g]) => g);
  // The active filters shown as removable chips: a genre already on the toolbar is not repeated.
  const active: { key: string; text: string }[] = [
    ...(filters.genre && !topGenres.includes(filters.genre)
      ? [{ key: "genre", text: label("genre", filters.genre) }]
      : []),
    ...(filters.lang ? [{ key: "lang", text: label("lang", filters.lang) }] : []),
    ...(filters.format ? [{ key: "format", text: filters.format }] : []),
    ...(sort !== "cinemas" ? [{ key: "sort", text: SORT_LABELS[sort] }] : []),
  ];
  const setCount =
    FILTER_KEYS.filter((k) => filters[k] !== null).length + (sort !== "cinemas" ? 1 : 0);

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
  const toDay = (d: string | null) => {
    const next = d ?? today;
    setParam("date", next === defaultDay ? null : next);
  };

  const genreChip = (value: string | null, text: string) => (
    <button
      key={value ?? ""}
      type="button"
      aria-pressed={filters.genre === value}
      onClick={() => setParam("genre", value)}
      className="chip"
    >
      {text}
    </button>
  );

  const cinemasHref = `/cinemas${citySlug ? `?city=${citySlug}` : ""}${
    day !== today ? `${citySlug ? "&" : "?"}date=${day}` : ""
  }`;

  return (
    <>
      {/* The first screen (design.md §0.6): the featured movie's card fills one screen; the
          heading, the day strip and the genre row start just below the fold. */}
      <div className={featured ? "city-first" : undefined}>
        {featured ? (
          <Hero
            movie={featured}
            citySlug={citySlug}
            day={day !== today ? day : null}
            priority={day === serverDate}
          />
        ) : null}
        <div className="city-body mx-auto flex w-full max-w-(--container-max) flex-col gap-6 px-(--page-x) sm:gap-8">
          {header}
          <div className="city-toolbar">
            <DateTabs value={day} today={today} days={days} onChange={toDay} />
            {(list?.length ?? 0) > 0 ? (
              <div className="city-filters">
                {topGenres.length > 1 ? (
                  <div ref={genreRow} role="group" aria-label="Genre" className="city-genres glide">
                    <span className="glider" aria-hidden="true" />
                    {genreChip(null, "All")}
                    {topGenres.map((g) => genreChip(g, label("genre", g)))}
                  </div>
                ) : null}
                <button
                  type="button"
                  className="chip filters-btn"
                  aria-haspopup="dialog"
                  aria-label={setCount > 0 ? `Filters, ${setCount} active` : undefined}
                  onClick={(e) => sheet.current?.open(e.currentTarget)}
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M4 6h16M7 12h10M10 18h4" />
                  </svg>
                  Filters
                  {setCount > 0 ? <span className="chip-count">{setCount}</span> : null}
                </button>
              </div>
            ) : null}
            {active.length > 0 ? (
              <div className="city-active" role="group" aria-label="Active filters">
                {active.map((a) => (
                  <button
                    key={a.key}
                    type="button"
                    className="chip chip-remove"
                    aria-label={`Remove ${a.text}`}
                    onClick={() => setParam(a.key, null)}
                  >
                    {a.text}
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      aria-hidden="true"
                    >
                      <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={clearAll}
                  className="min-h-11 shrink-0 px-2 text-sm underline"
                >
                  Clear all
                </button>
              </div>
            ) : null}
            {/* Read out, not shown: the day's count and loading (design.md §I.8). */}
            <p role="status" aria-live="polite" className="sr-only">
              {loading
                ? `Loading showtimes ${when}…`
                : list === null || list.length === 0
                  ? ""
                  : shown.length === list.length
                    ? `${list.length} ${list.length === 1 ? "movie" : "movies"} ${when}`
                    : `${shown.length} of ${list.length} movies match`}
            </p>
          </div>
        </div>
      </div>
      <div className="city-body city-rest mx-auto flex w-full max-w-(--container-max) flex-col gap-6 px-(--page-x) sm:gap-8">
        <section
          id="movies"
          aria-labelledby="movies-heading"
          className="flex scroll-mt-24 flex-col gap-4"
        >
          <h2 id="movies-heading" className="sr-only">
            Movies
          </h2>
          {rolled ? (
            <p className="text-sm font-medium">
              No more shows today {inPlace}, so this is tomorrow&apos;s list.
            </p>
          ) : null}

          {loading ? null : list === null ? (
            <p>Showtimes are not available right now. Please try again shortly.</p>
          ) : list.length === 0 ? (
            day === today ? (
              <p>
                No more shows today {inPlace}. Try tomorrow: times are usually published a few days
                ahead.
              </p>
            ) : (
              <div className="flex flex-col items-start gap-3">
                <p className="m-0">
                  No showtimes are listed for {formatPktShortDay(day)} yet. Cinemas publish their
                  schedules at different times, so later days can fill in.
                </p>
                <button type="button" className="btn btn-secondary" onClick={() => toDay(null)}>
                  Back to today
                </button>
              </div>
            )
          ) : shown.length === 0 ? (
            <div className="flex flex-col items-start gap-3">
              <p className="m-0">No movies match these filters.</p>
              <button type="button" className="btn btn-secondary" onClick={clearAll}>
                Clear filters
              </button>
            </div>
          ) : (
            <MovieGrid
              movies={shown}
              citySlug={citySlug}
              priorityFirst={!featured}
              limit={limit}
              day={day}
              onMore={() => setPaging({ key: query, limit: limit + MORE_PAGE })}
            />
          )}
        </section>

        {cinemaCount > 0 ? (
          <p className="m-0">
            <Link href={cinemasHref} className="font-semibold">
              All {cinemaCount} {cinemaCount === 1 ? "cinema" : "cinemas"}
              <span aria-hidden="true"> →</span>
            </Link>
          </p>
        ) : null}
      </div>

      <FilterSheet
        ref={sheet}
        onChange={setParam}
        onClear={active.length > 0 || filters.genre ? clearAll : undefined}
        groups={[
          {
            key: "genre",
            legend: FILTER_LABELS.genre,
            value: filters.genre ?? "",
            choices: [["", "All"], ...options.genre.map((g) => [g, label("genre", g)] as const)],
          },
          ...(["lang", "format"] as const).map((key) => ({
            key,
            legend: FILTER_LABELS[key],
            value: filters[key] ?? "",
            choices: [
              ["", "All"],
              ...options[key].map((v) => [v, label(key, v)] as const),
            ] as const,
          })),
          {
            key: "sort",
            legend: "Sort",
            value: sort === "cinemas" ? "" : sort,
            choices: SORTS.map((s) => [s === "cinemas" ? "" : s, SORT_LABELS[s]] as const),
          },
        ]}
      />
    </>
  );
}

/** The day's genres with how many movies each, most first (then A–Z). */
export function genreCounts(movies: readonly MovieListItem[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const m of movies) for (const g of m.genres) counts.set(g, (counts.get(g) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
