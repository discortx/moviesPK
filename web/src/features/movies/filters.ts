/**
 * Client-side movie filters (plan §9.3 "Filters"): genre, language and format, kept in the
 * URL query (`?genre=horror&lang=ur&format=3D`) and applied in the browser to the city/date
 * payload already loaded. Unknown values in the URL are ignored, never an error.
 */

import type { MovieListItem } from "../../lib/types";

export interface Filters {
  genre: string | null;
  lang: string | null;
  format: string | null;
}

export const FILTER_KEYS = ["genre", "lang", "format"] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];

export const LANGUAGE_NAMES: Record<string, string> = {
  ur: "Urdu",
  en: "English",
  pa: "Punjabi",
  hi: "Hindi",
  ps: "Pashto",
  sd: "Sindhi",
  other: "Other",
};

/**
 * The genres worth showing on a movie: "other" is the scraper's catch-all and says nothing
 * about the film, so it is never shown as a movie's genre (it stays a filter value).
 */
export const shownGenres = (genres: readonly string[]): string[] =>
  genres.filter((g) => g !== "other");

export const label = (key: FilterKey, value: string): string =>
  key === "lang"
    ? value
        .split(",")
        .map((l) => LANGUAGE_NAMES[l] ?? l)
        .join(" or ")
    : key === "genre"
      ? value.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase())
      : value;

export interface FilterOptions {
  genre: string[];
  lang: string[];
  format: string[];
}

/** The values present in the payload, sorted, for each filter. */
export function filterOptions(movies: readonly MovieListItem[]): FilterOptions {
  const sets = { genre: new Set<string>(), lang: new Set<string>(), format: new Set<string>() };
  for (const m of movies) {
    m.genres.forEach((g) => sets.genre.add(g));
    m.languages.forEach((l) => sets.lang.add(l));
    m.formats.forEach((f) => sets.format.add(f));
  }
  return {
    genre: [...sets.genre].sort(),
    lang: [...sets.lang].sort((a, b) => label("lang", a).localeCompare(label("lang", b))),
    format: [...sets.format].sort(),
  };
}

/**
 * Filters from a query string, keeping only values that exist in the options. A language can
 * be a list (`?lang=ur,pa`: a movie in either), the link of the "In Urdu and Punjabi" row.
 */
export function parseFilters(params: URLSearchParams, options: FilterOptions): Filters {
  const pick = (key: FilterKey): string | null => {
    const value = params.get(key);
    return value !== null && options[key].includes(value) ? value : null;
  };
  const langs = (params.get("lang") ?? "").split(",").filter((l) => options.lang.includes(l));
  return { genre: pick("genre"), lang: langs.join(",") || null, format: pick("format") };
}

export function applyFilters(movies: readonly MovieListItem[], filters: Filters): MovieListItem[] {
  return movies.filter(
    (m) =>
      (filters.genre === null || m.genres.includes(filters.genre)) &&
      (filters.lang === null || filters.lang.split(",").some((l) => m.languages.includes(l))) &&
      (filters.format === null || m.formats.includes(filters.format)),
  );
}

/** The query string after setting one parameter (null removes it); others are kept. */
export function withFilter(params: URLSearchParams, key: string, value: string | null): string {
  const next = new URLSearchParams(params);
  if (value === null) next.delete(key);
  else next.set(key, value);
  const qs = next.toString();
  return qs ? `?${qs}` : "";
}

/**
 * Grid order (ui.md §3.5): most cinemas first (the default), newest release first (unknown
 * dates last), or A–Z. Ties fall back to A–Z, so the order is stable.
 */
export const SORTS = ["cinemas", "newest", "az"] as const;
export type Sort = (typeof SORTS)[number];
export const SORT_LABELS: Record<Sort, string> = {
  cinemas: "Most cinemas",
  newest: "Newest",
  az: "A–Z",
};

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
