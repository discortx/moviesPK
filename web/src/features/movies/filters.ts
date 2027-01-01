/**
 * Client-side movie filters (plan §9.3 "Filters"): genre, language and format, kept in the
 * URL query (`?genre=horror,action&lang=ur&format=3D`) and applied in the browser to the
 * city/date payload already loaded. Each can hold several values: a movie matches a filter when
 * it has any of them, and it must match every filter. Unknown values in the URL are ignored,
 * never an error.
 */

import type { Messages } from "../../messages/en";
import type { Movie, MovieListItem } from "../../lib/types";

export const FILTER_KEYS = ["genre", "lang", "format"] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];

/** The chosen values, in the order they were chosen; none means no filter. */
export type Filters = Record<FilterKey, string[]>;
export const NO_FILTERS: Filters = { genre: [], lang: [], format: [] };

/**
 * The genres worth showing on a movie: "other" is the scraper's catch-all and says nothing
 * about the film, so it is never shown as a movie's genre (it stays a filter value).
 */
export const shownGenres = (genres: readonly string[]): string[] =>
  genres.filter((g) => g !== "other");

/** A filter value in the page's language: "Horror", "Urdu or Punjabi", "3D". */
export const label = (key: FilterKey, value: string, msg: Messages): string =>
  key === "lang"
    ? value
        .split(",")
        .map((l) => msg.languages[l] ?? l)
        .join(msg.or)
    : key === "genre"
      ? (msg.genres[value] ?? value.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase()))
      : value;

export type FilterOptions = Record<FilterKey, string[]>;

/** The values present in the payload, sorted, for each filter. */
export function filterOptions(movies: readonly MovieListItem[], msg: Messages): FilterOptions {
  const sets = { genre: new Set<string>(), lang: new Set<string>(), format: new Set<string>() };
  for (const m of movies) {
    m.genres.forEach((g) => sets.genre.add(g));
    m.languages.forEach((l) => sets.lang.add(l));
    m.formats.forEach((f) => sets.format.add(f));
  }
  return {
    genre: [...sets.genre].sort(),
    lang: [...sets.lang].sort((a, b) => label("lang", a, msg).localeCompare(label("lang", b, msg))),
    format: [...sets.format].sort(),
  };
}

const valuesOf = (m: MovieListItem, key: FilterKey): readonly string[] =>
  key === "genre" ? m.genres : key === "lang" ? m.languages : m.formats;

const listed = (value: string | null): string[] => [
  ...new Set((value ?? "").split(",").filter(Boolean)),
];

/** Filters from a query string, keeping only values that exist in the options. */
export function parseFilters(params: URLSearchParams, options: FilterOptions): Filters {
  const pick = (key: FilterKey) => listed(params.get(key)).filter((v) => options[key].includes(v));
  return { genre: pick("genre"), lang: pick("lang"), format: pick("format") };
}

/** The movies that match; `except` leaves one filter out. */
export function applyFilters(
  movies: readonly MovieListItem[],
  filters: Filters,
  except?: FilterKey,
): MovieListItem[] {
  return movies.filter((m) =>
    FILTER_KEYS.every(
      (key) =>
        key === except ||
        filters[key].length === 0 ||
        filters[key].some((v) => valuesOf(m, key).includes(v)),
    ),
  );
}

/**
 * How many movies each of a filter's values has, given what is chosen in the other filters. The
 * filter's own choices do not count: a second genre adds movies, it does not narrow them.
 */
export function valueCounts(
  movies: readonly MovieListItem[],
  filters: Filters,
  key: FilterKey,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const m of applyFilters(movies, filters, key))
    for (const v of new Set(valuesOf(m, key))) counts.set(v, (counts.get(v) ?? 0) + 1);
  return counts;
}

/** One of the filter card's pills. */
export interface FilterChoice {
  value: string;
  text: string;
  /** How many movies it has with the other groups' choices. */
  count: number;
  /** How many it has with nothing chosen, its highest count: the pill keeps room for it. */
  most: number;
  on: boolean;
}

export interface FilterGroup {
  key: FilterKey;
  legend: string;
  choices: readonly FilterChoice[];
}

/** The filter card's groups for a list of movies. */
export const filterGroups = (
  movies: readonly MovieListItem[],
  filters: Filters,
  options: FilterOptions,
  msg: Messages,
): FilterGroup[] =>
  FILTER_KEYS.map((key) => {
    const counts = valueCounts(movies, filters, key);
    const most = valueCounts(movies, NO_FILTERS, key);
    return {
      key,
      legend: msg.list[key],
      choices: options[key].map((value) => ({
        value,
        text: label(key, value, msg),
        count: counts.get(value) ?? 0,
        most: most.get(value) ?? 0,
        on: filters[key].includes(value),
      })),
    };
  });

/** The query string after setting one parameter (null removes it); others are kept. */
export function withFilter(params: URLSearchParams, key: string, value: string | null): string {
  const next = new URLSearchParams(params);
  if (value) next.set(key, value);
  else next.delete(key);
  next.sort();
  const qs = next.toString();
  return qs ? `?${qs}` : "";
}

/** The query string after switching one of a filter's values on or off. */
export function toggleFilter(params: URLSearchParams, key: FilterKey, value: string): string {
  const now = listed(params.get(key));
  const next = now.includes(value) ? now.filter((v) => v !== value) : [...now, value];
  return withFilter(params, key, next.join(","));
}

/** The filters in a query string as parameters to add to another: "&genre=comedy%2Chorror&lang=ur". */
export const filterParams = (params: URLSearchParams): string =>
  FILTER_KEYS.map((key) => {
    const value = params.get(key);
    return value ? `&${key}=${encodeURIComponent(value)}` : "";
  }).join("");

/**
 * The search API's movies as list items, so the filters apply to them too. It does not say in
 * which formats a movie shows: that comes from the city's list, and a movie that is not in it
 * (its shows are on later days) matches no format.
 */
export function asListed(
  found: readonly Movie[],
  listed: readonly MovieListItem[],
): MovieListItem[] {
  const known = new Map(listed.map((m) => [m.id, m]));
  return found.map((m) => known.get(m.id) ?? { ...m, formats: [], cinemaIds: [] });
}

/**
 * Grid order (ui.md §3.5): most cinemas first (the default), newest release first (unknown
 * dates last), or A–Z. Ties fall back to A–Z, so the order is stable.
 */
export const SORTS = ["cinemas", "newest", "az"] as const;
export type Sort = (typeof SORTS)[number];

/** The filter card's orders, in the page's language. */
export const sortChoices = (msg: Messages) => SORTS.map((s) => [s, msg.list.sorts[s]] as const);

export function parseSort(params: URLSearchParams): Sort {
  const value = params.get("sort");
  return (SORTS as readonly string[]).includes(value ?? "") ? (value as Sort) : "cinemas";
}

export function sortMovies(movies: readonly MovieListItem[], sort: Sort): MovieListItem[] {
  const az = (a: MovieListItem, b: MovieListItem) => a.title.localeCompare(b.title);
  const newest = (a: MovieListItem, b: MovieListItem) => {
    if (a.releaseDate === b.releaseDate) return 0;
    if (!a.releaseDate) return 1;
    if (!b.releaseDate) return -1;
    return a.releaseDate < b.releaseDate ? 1 : -1;
  };
  const cinemas = (a: MovieListItem, b: MovieListItem) => b.cinemaIds.length - a.cinemaIds.length;
  const by = sort === "az" ? az : sort === "newest" ? newest : cinemas;
  return [...movies].sort((a, b) => by(a, b) || az(a, b));
}
