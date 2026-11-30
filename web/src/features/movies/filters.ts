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

export const label = (key: FilterKey, value: string): string =>
  key === "lang"
    ? (LANGUAGE_NAMES[value] ?? value)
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

/** Filters from a query string, keeping only values that exist in the options. */
export function parseFilters(params: URLSearchParams, options: FilterOptions): Filters {
  const pick = (key: FilterKey): string | null => {
    const value = params.get(key);
    return value !== null && options[key].includes(value) ? value : null;
  };
  return { genre: pick("genre"), lang: pick("lang"), format: pick("format") };
}

export function applyFilters(movies: readonly MovieListItem[], filters: Filters): MovieListItem[] {
  return movies.filter(
    (m) =>
      (filters.genre === null || m.genres.includes(filters.genre)) &&
      (filters.lang === null || m.languages.includes(filters.lang)) &&
      (filters.format === null || m.formats.includes(filters.format)),
  );
}

/** The query string after setting one filter (null removes it); other params are kept. */
export function withFilter(params: URLSearchParams, key: FilterKey, value: string | null): string {
  const next = new URLSearchParams(params);
  if (value === null) next.delete(key);
  else next.set(key, value);
  const qs = next.toString();
  return qs ? `?${qs}` : "";
}
