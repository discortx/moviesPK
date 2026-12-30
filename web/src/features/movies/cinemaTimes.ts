import { active } from "../../lib/schedule";
import type { Showtime } from "../../lib/types";

/**
 * The times under each cinema on a city page (design.md §0.6, M32). A plain module: the server
 * cuts the API's answer down to what the list needs, and the browser picks what to show from it
 * by the clock. Every coming show is kept, not just the first three, so a cached page still has
 * times to show hours later.
 */

/** Movies listed per cinema, and times per movie; the rest are a number. */
export const FILMS_PER_CINEMA = 3;
export const TIMES_PER_FILM = 3;

/** A movie's shows at one cinema in one format and language. */
export interface FilmVariant {
  format: string;
  language: string;
  /** ISO instants, in order; two halls starting together are one time. */
  starts: string[];
}
export interface FilmTimes {
  id: string;
  title: string;
  variants: FilmVariant[];
}

/** `/cinemas/:id/showtimes`, as far as this list reads it. */
export interface CinemaDayPayload {
  cinema?: { lastScrapedAt?: string };
  movies?: readonly {
    movie: { id: string; title: string };
    showtimes: readonly Pick<Showtime, "startsAt" | "format" | "language" | "status">[];
  }[];
}

export function filmTimes(payload: CinemaDayPayload, now: number): FilmTimes[] {
  return (payload.movies ?? []).flatMap(({ movie, showtimes }) => {
    const variants = new Map<string, FilmVariant>();
    for (const s of [...showtimes].sort((a, b) => a.startsAt.localeCompare(b.startsAt))) {
      if (!active(s, now)) continue;
      const key = `${s.format}|${s.language}`;
      const v = variants.get(key) ?? { format: s.format, language: s.language, starts: [] };
      if (v.starts.at(-1) !== s.startsAt) v.starts.push(s.startsAt);
      variants.set(key, v);
    }
    return variants.size > 0
      ? [{ id: movie.id, title: movie.title, variants: [...variants.values()] }]
      : [];
  });
}

export interface ShownFilm {
  id: string;
  title: string;
  /** The format and language of the times shown. */
  format: string;
  language: string;
  times: string[];
  /** The movie's other coming times here, in any format or language. */
  more: number;
  /** All of them, the ones shown included. */
  total: number;
}

/**
 * What to show at `now`: the movies with the most coming shows first, then A–Z. A movie in
 * several formats or languages shows its times in the one with the most shows (then the
 * earliest), so the label beside them is true of every time.
 */
export function shownFilms(
  films: readonly FilmTimes[],
  now: number,
): { films: ShownFilm[]; more: number } {
  const coming = films
    .flatMap((f) => {
      const variants = f.variants
        .map((v) => ({ ...v, starts: v.starts.filter((s) => Date.parse(s) > now) }))
        .filter((v) => v.starts.length > 0)
        .sort(
          (a, b) => b.starts.length - a.starts.length || a.starts[0]!.localeCompare(b.starts[0]!),
        );
      const main = variants[0];
      if (!main) return [];
      const total = variants.reduce((n, v) => n + v.starts.length, 0);
      const times = main.starts.slice(0, TIMES_PER_FILM);
      return [
        {
          total,
          id: f.id,
          title: f.title,
          format: main.format,
          language: main.language,
          times,
          more: total - times.length,
        },
      ];
    })
    .sort((a, b) => b.total - a.total || a.title.localeCompare(b.title));
  return {
    films: coming.slice(0, FILMS_PER_CINEMA),
    more: Math.max(0, coming.length - FILMS_PER_CINEMA),
  };
}
