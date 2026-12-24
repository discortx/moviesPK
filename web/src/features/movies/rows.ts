import type { Cinema, MovieListItem } from "../../lib/types";
import { sortMovies } from "./filters";

/**
 * The home and city pages' rows (design.md M19; owner, 2026-12-17). A plain module, so the
 * server and the browser build the same rows.
 */

/** "Now showing": two lines of posters; at most this many (two lines of the widest grid). */
export const NOW_SHOWING_MAX = 12;

/** How many cinema tickets the page shows (six: two lines of three; a phone shows the first four, globals.css); the rest are on /cinemas. */
export const CINEMA_CARDS = 6;

export interface ThemeRow {
  key: string;
  title: string;
  /** What the row's button names ("All horror movies") and the `/movies` filter it opens. */
  kind: string;
  filter: string;
  movies: MovieListItem[];
}

/** The owner's rows, in order. A movie can be in more than one. */
const THEMES: readonly {
  key: string;
  title: string;
  kind: string;
  filter: string;
  match: (m: MovieListItem) => boolean;
}[] = [
  {
    key: "urdu-punjabi",
    title: "In Urdu and Punjabi",
    kind: "Urdu and Punjabi movies",
    filter: "lang=ur,pa",
    match: (m) => m.languages.some((l) => l === "ur" || l === "pa"),
  },
  {
    key: "horror",
    title: "Horror nights",
    kind: "horror movies",
    filter: "genre=horror",
    match: (m) => m.genres.includes("horror"),
  },
  {
    key: "action",
    title: "Action",
    kind: "action movies",
    filter: "genre=action",
    match: (m) => m.genres.includes("action"),
  },
];

/** The day's movies, most cinemas first: "Now showing". */
export function nowShowing(movies: readonly MovieListItem[]): MovieListItem[] {
  return sortMovies(movies, "cinemas").slice(0, NOW_SHOWING_MAX);
}

/** The themed rows for the day, most cinemas first in each; a row with no movie is left out. */
export function themeRows(movies: readonly MovieListItem[]): ThemeRow[] {
  return THEMES.map((t) => ({
    key: t.key,
    title: t.title,
    kind: t.kind,
    filter: t.filter,
    movies: sortMovies(movies.filter(t.match), "cinemas"),
  })).filter((r) => r.movies.length > 0);
}

/**
 * The cinema cards: the scope's cinemas showing the most movies on the day, then A–Z. Only
 * cinemas with something on that day; none when the day's list is unknown.
 */
export function topCinemas(
  cinemas: readonly Cinema[],
  movies: readonly MovieListItem[] | null,
): { cinema: Cinema; count: number }[] {
  if (!movies) return [];
  const counts = new Map<string, number>();
  for (const m of movies) for (const id of m.cinemaIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  return cinemas
    .map((cinema) => ({ cinema, count: counts.get(cinema.id) ?? 0 }))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count || a.cinema.name.localeCompare(b.cinema.name))
    .slice(0, CINEMA_CARDS);
}
