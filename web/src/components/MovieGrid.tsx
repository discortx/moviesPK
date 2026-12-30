"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { fill } from "../messages/format";
import { useRef } from "react";
import { moviePageQuery } from "../lib/cities";
import type { MovieListItem } from "../lib/types";
import { Link } from "./LocaleLink";
import { MovieCard } from "./MovieCard";
import { useReveal } from "./useReveal";

/**
 * The poster grid (ui.md §3.5): 2 columns on a phone, 3 at 768, 4 at 1024, 5 at 1280 and 6 at
 * 1440. The first page is {@link FIRST_PAGE} posters, then {@link MORE_PAGE} per "Show more",
 * so the city page stays within the 18-poster budget (plan §11.3.4) until someone asks for
 * more. Without a hero above it (`priorityFirst`), the first two posters (a phone's first
 * row) load at once, the first with high priority as the likely LCP element; otherwise the
 * hero's poster is the LCP element and every grid poster loads lazily.
 */
export const FIRST_PAGE = 12;
export const MORE_PAGE = 18;
const EAGER = 2;

export function MovieGrid({
  movies,
  limit,
  day,
  onMore,
  priorityFirst = true,
  citySlug = null,
}: {
  movies: readonly MovieListItem[];
  /** The page's city, carried to each movie page; null on "All cities". */
  citySlug?: string | null;
  limit: number;
  day: string;
  onMore: (() => void) | null;
  priorityFirst?: boolean;
}) {
  const grid = useRef<HTMLUListElement>(null);
  const msg = useMessages();
  useReveal(grid, ":scope > li");
  return (
    <div className="flex flex-col gap-6">
      <ul
        ref={grid}
        data-grid
        className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"
      >
        {movies.slice(0, limit).map((movie, i) => (
          <MovieCard
            key={movie.id}
            movie={movie}
            day={day}
            href={`/movies/${movie.slug}${moviePageQuery(citySlug)}`}
            eager={priorityFirst && i < EAGER}
            lcp={priorityFirst && i === 0}
          />
        ))}
      </ul>
      {movies.length > limit && !citySlug && (
        <details>
          <summary className="cursor-pointer py-3">
            {msg.movies} ({movies.length - limit})
          </summary>
          <ul className="flex flex-wrap gap-4">
            {movies.slice(limit).map((m) => (
              <li key={m.id}>
                <Link className="inline-block py-3 underline" href={`/movies/${m.slug}`}>
                  <bdi>{m.title}</bdi>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
      {movies.length > limit ? (
        <button
          type="button"
          onClick={onMore ?? undefined}
          className="min-h-11 self-center rounded-full border border-control px-5 font-medium hover:bg-foreground/5 active:scale-[0.98]"
        >
          {fill(msg.list.more, { n: movies.length - limit })}
        </button>
      ) : null}
    </div>
  );
}
