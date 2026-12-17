"use client";

import { type MouseEvent, useLayoutEffect, useRef } from "react";
import { moviePageQuery } from "../lib/cities";
import type { MovieListItem } from "../lib/types";
import { MovieCard } from "./MovieCard";
import { flyBack, flyOut } from "./posterFlight";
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

/**
 * A click in a list of poster cards (the grid, or a home row): on a plain click on a card's
 * link, its poster flies to the movie page (posterFlight.ts).
 */
export function posterClick(e: MouseEvent<HTMLElement>) {
  if (!e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
    return;
  const li = (e.target as Element).closest<HTMLElement>("li[data-slug]");
  if (li?.dataset.slug && li.querySelector("a")?.contains(e.target as Node))
    flyOut(li, li.dataset.slug);
}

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
  useReveal(grid, ":scope > li");
  // A movie page that just left flies its poster back into its card (posterFlight.ts).
  useLayoutEffect(() => {
    if (grid.current) flyBack(grid.current);
  }, []);
  // A plain click that the link turned into a move: the poster flies to the movie page.
  return (
    <div className="flex flex-col gap-6">
      <ul
        ref={grid}
        onClick={posterClick}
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
      {movies.length > limit ? (
        <button
          type="button"
          onClick={onMore ?? undefined}
          className="min-h-11 self-center rounded-full border border-control px-5 font-medium hover:bg-foreground/5 active:scale-[0.98]"
        >
          Show more ({movies.length - limit} more)
        </button>
      ) : null}
    </div>
  );
}
