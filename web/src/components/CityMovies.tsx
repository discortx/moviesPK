"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { fill, plural } from "../messages/format";
import { useQuery } from "@tanstack/react-query";
import { Link } from "./LocaleLink";
import { usePathname, useRouter } from "../features/locale/navigation";
import { useRef, useState, type ReactNode } from "react";
import {
  FILTER_KEYS,
  SORTS,
  applyFilters,
  filterOptions,
  label,
  parseFilters,
  parseSort,
  sortMovies,
  withFilter,
} from "../features/movies/filters";
import { usePktToday } from "../features/time/usePktToday";
import { useUrlQuery, type AskQuery } from "../features/url/useUrlQuery";
import { browserGet } from "../lib/api";
import { cityAnd } from "../lib/cities";
import { addDays, formatPktShortDay } from "../lib/time";
import type { MovieListItem } from "../lib/types";
import { DateTabs, dayPhrase, validDate } from "./DateTabs";
import { MovieCard } from "./MovieCard";
import { MovieRow } from "./MovieRow";
import { SeeAll } from "./SeeAll";
import { FilterSheet, type FilterSheetHandle } from "./FilterSheet";
import { useGlide } from "./useGlide";
import { FIRST_PAGE, MORE_PAGE, MovieGrid } from "./MovieGrid";

/** How many genres sit in the toolbar; the rest are in the filter sheet (design.md M6). */
export const TOP_GENRES = 3;

/** The row under the grid: movies on `date` that the grid's own day does not have. */
export interface NextDay {
  date: string;
  title: string;
  movies: readonly MovieListItem[];
}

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
  /** The dates with shows in this scope (`/api/v1/days`); null shows every day. */
  days: readonly string[] | null;
  /** How many cinemas the scope lists (the link to /cinemas). */
  cinemaCount: number;
  /** Shown under today's full list only: a chosen day, city or filter has its own answer. */
  next?: NextDay | null;
  /** The page's heading (server-rendered), drawn above the toolbar. */
  header: ReactNode;
}

/**
 * The programme on `/movies` (design.md §0.6, M6–M9, M19): the page's heading (passed in), the
 * toolbar (day strip; All, the day's top genres and a Filters button; the active filters as
 * removable chips), the poster grid, and one link to the scope's cinemas. The day, sort and
 * filters live in the URL (`?date=&sort=&genre=&lang=&format=`), so a reload or a shared link
 * keeps them.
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
export function CityProgramme(props: Props) {
  const { query, ask, reader } = useUrlQuery();
  return (
    <>
      {reader}
      <Programme {...props} query={query} ask={ask} />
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
  days,
  cinemaCount,
  next = null,
  header,
  query,
  ask,
}: Props & { query: string; ask: AskQuery }) {
  const msg = useMessages();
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
  const inPlace = citySlug ? fill(msg.place.city, { city: cityName }) : msg.place.any;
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
  const when = dayPhrase(day, today, msg);

  const options = filterOptions(list ?? [], msg);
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
      ? [{ key: "genre", text: label("genre", filters.genre, msg) }]
      : []),
    ...(filters.lang ? [{ key: "lang", text: label("lang", filters.lang, msg) }] : []),
    ...(filters.format ? [{ key: "format", text: filters.format }] : []),
    ...(sort !== "cinemas" ? [{ key: "sort", text: msg.list.sorts[sort] }] : []),
  ];
  const setCount =
    FILTER_KEYS.filter((k) => filters[k] !== null).length + (sort !== "cinemas" ? 1 : 0);

  // "Show more" pages reset whenever the day, sort or filters change.
  const [paging, setPaging] = useState({ key: query, limit: FIRST_PAGE });
  const limit = paging.key === query ? paging.limit : FIRST_PAGE;

  const setParam = (key: string, value: string | null) =>
    router.replace(`${pathname}${ask((p) => withFilter(p, key, value))}`, { scroll: false });
  const clearAll = () => {
    const cleared = ask((p) => {
      for (const k of [...FILTER_KEYS, "sort"]) p.delete(k);
      return p;
    });
    router.replace(`${pathname}${cleared}`, { scroll: false });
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
      <div className="city-body mx-auto flex w-full max-w-(--container-max) flex-col gap-6 px-(--page-x) sm:gap-8">
        {header}
        <div className="city-toolbar">
          <DateTabs value={day} today={today} days={days} onChange={toDay} />
          {loading ? (
            <div className="min-h-11" aria-hidden="true" />
          ) : (list?.length ?? 0) > 0 ? (
            <div className="city-filters">
              {topGenres.length > 1 ? (
                <div
                  ref={genreRow}
                  role="group"
                  aria-label={msg.list.genre}
                  className="city-genres glide"
                >
                  <span className="glider" aria-hidden="true" />
                  {genreChip(null, msg.list.all)}
                  {topGenres.map((g) => genreChip(g, label("genre", g, msg)))}
                </div>
              ) : null}
              <button
                type="button"
                className="chip filters-btn"
                aria-haspopup="dialog"
                aria-label={
                  setCount > 0 ? fill(msg.list.filtersActive, { n: setCount }) : undefined
                }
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
                {msg.list.filters}
                {setCount > 0 ? <span className="chip-count">{setCount}</span> : null}
              </button>
            </div>
          ) : null}
          {active.length > 0 ? (
            <div className="city-active" role="group" aria-label={msg.list.active}>
              {active.map((a) => (
                <button
                  key={a.key}
                  type="button"
                  className="chip chip-remove"
                  aria-label={fill(msg.list.remove, { name: a.text })}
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
                {msg.list.clearAll}
              </button>
            </div>
          ) : null}
          {/* Read out, not shown: the day's count and loading (design.md §I.8). */}
          <p role="status" aria-live="polite" className="sr-only">
            {loading
              ? fill(msg.list.loading, { when })
              : list === null || list.length === 0
                ? ""
                : shown.length === list.length
                  ? plural(msg.list.count, list.length, { when })
                  : fill(msg.list.match, { shown: shown.length, n: list.length })}
          </p>
        </div>
      </div>
      <div className="city-body city-rest mx-auto flex w-full max-w-(--container-max) flex-col gap-6 px-(--page-x) sm:gap-8">
        <section
          id="movies"
          aria-labelledby="movies-heading"
          className="flex scroll-mt-24 flex-col gap-4"
        >
          <h2 id="movies-heading" className="sr-only">
            {msg.movies}
          </h2>
          {rolled ? (
            <p className="text-sm font-medium">{fill(msg.list.rolled, { place: inPlace })}</p>
          ) : null}

          {loading ? (
            <div className="min-h-screen" aria-hidden="true" />
          ) : list === null ? (
            <p>{msg.unavailable}</p>
          ) : list.length === 0 ? (
            day === today ? (
              <p>{fill(msg.list.empty, { place: inPlace })}</p>
            ) : (
              <div className="flex flex-col items-start gap-3">
                <p className="m-0">
                  {fill(msg.list.emptyDay, { day: formatPktShortDay(day, msg) })}
                </p>
                <button type="button" className="btn btn-secondary" onClick={() => toDay(null)}>
                  {msg.list.backToday}
                </button>
              </div>
            )
          ) : shown.length === 0 ? (
            <div className="flex flex-col items-start gap-3">
              <p className="m-0">{msg.list.noMatch}</p>
              <button type="button" className="btn btn-secondary" onClick={clearAll}>
                {msg.list.clear}
              </button>
            </div>
          ) : (
            <MovieGrid
              movies={shown}
              citySlug={citySlug}
              priorityFirst
              limit={limit}
              day={day}
              linkDay={day === defaultDay ? null : day}
              onMore={() => setPaging({ key: query, limit: limit + MORE_PAGE })}
            />
          )}
        </section>

        {next && fromServer && day === today && setCount === 0 ? (
          <MovieRow
            title={next.title}
            action={
              <SeeAll
                href={`/movies?date=${next.date}`}
                text={msg.home.seeTomorrow}
                short={{ text: msg.seeAll, rest: next.title }}
              />
            }
          >
            {next.movies.map((m) => (
              <MovieCard key={m.id} movie={m} day={next.date} place="next" />
            ))}
          </MovieRow>
        ) : null}

        {cinemaCount > 0 ? (
          <p className="m-0">
            <Link href={cinemasHref} className="font-semibold">
              {plural(msg.allCinemasCount, cinemaCount)}
              <span aria-hidden="true" className="flip-rtl">
                {" "}
                →
              </span>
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
            legend: msg.list.genre,
            value: filters.genre ?? "",
            choices: [
              ["", msg.list.all],
              ...options.genre.map((g) => [g, label("genre", g, msg)] as const),
            ],
          },
          ...(["lang", "format"] as const).map((key) => ({
            key,
            legend: msg.list[key],
            value: filters[key] ?? "",
            choices: [
              ["", msg.list.all],
              ...options[key].map((v) => [v, label(key, v, msg)] as const),
            ] as const,
          })),
          {
            key: "sort",
            legend: msg.list.sort,
            value: sort === "cinemas" ? "" : sort,
            choices: SORTS.map((s) => [s === "cinemas" ? "" : s, msg.list.sorts[s]] as const),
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
