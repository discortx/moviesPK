"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId, useMemo, useState } from "react";
import {
  FILTER_KEYS,
  applyFilters,
  filterOptions,
  label,
  parseFilters,
  withFilter,
  type FilterKey,
} from "../features/movies/filters";
import type { MovieListItem } from "../lib/types";
import { MovieCard } from "./MovieCard";

/**
 * The movie grid with its filters bar (plan P3-06, §11.3.4): at most 18 posters, then
 * 18 more per "Show more" click. The first two posters (a phone's first row) load at once,
 * the first with high priority as the likely LCP element; the rest lazily, which on wider
 * screens still starts at once for the posters in view. Eager posters past the phone's first
 * row only competed with the LCP poster for bandwidth. Filters live in the URL, so a reload
 * or a shared link keeps them.
 */
export const PAGE_SIZE = 18;
const EAGER = 2;

const FILTER_LABELS: Record<FilterKey, string> = {
  genre: "Genre",
  lang: "Language",
  format: "Format",
};

export function MovieGrid({ movies }: { movies: readonly MovieListItem[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const id = useId();
  const options = useMemo(() => filterOptions(movies), [movies]);
  const filters = parseFilters(new URLSearchParams(params.toString()), options);
  const shown = useMemo(() => applyFilters(movies, filters), [movies, filters]);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const active = FILTER_KEYS.some((k) => filters[k] !== null);

  const setFilter = (key: FilterKey, value: string | null) => {
    setLimit(PAGE_SIZE);
    const qs = withFilter(new URLSearchParams(params.toString()), key, value);
    router.replace(`${pathname}${qs}`, { scroll: false });
  };

  return (
    <div className="flex flex-col gap-4">
      <form
        className="flex flex-wrap items-end gap-3"
        aria-label="Filter movies"
        onSubmit={(e) => e.preventDefault()}
      >
        {FILTER_KEYS.map((key) =>
          options[key].length > 1 ? (
            <div key={key} className="flex flex-col gap-1">
              <label htmlFor={`${id}-${key}`} className="text-sm text-muted">
                {FILTER_LABELS[key]}
              </label>
              <select
                id={`${id}-${key}`}
                value={filters[key] ?? ""}
                onChange={(e) => setFilter(key, e.target.value || null)}
                className="rounded-md border border-control bg-background px-3 py-2 text-foreground"
              >
                <option value="">All</option>
                {options[key].map((value) => (
                  <option key={value} value={value}>
                    {label(key, value)}
                  </option>
                ))}
              </select>
            </div>
          ) : null,
        )}
        {active ? (
          <button
            type="button"
            onClick={() => router.replace(pathname, { scroll: false })}
            className="px-1 py-2 text-sm underline"
          >
            Clear filters
          </button>
        ) : null}
      </form>

      <p role="status" aria-live="polite" className="text-sm text-muted">
        {shown.length === movies.length
          ? `${movies.length} ${movies.length === 1 ? "movie" : "movies"}`
          : `${shown.length} of ${movies.length} movies match`}
      </p>

      {shown.length === 0 ? (
        <p>No movie matches these filters.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {shown.slice(0, limit).map((movie, i) => (
            <MovieCard key={movie.id} movie={movie} eager={i < EAGER} lcp={i === 0} />
          ))}
        </ul>
      )}

      {shown.length > limit ? (
        <button
          type="button"
          onClick={() => setLimit((n) => n + PAGE_SIZE)}
          className="self-center rounded-md border border-control px-4 py-2 font-medium hover:bg-surface"
        >
          Show more ({shown.length - limit} more)
        </button>
      ) : null}
    </div>
  );
}

/** The unfiltered first page of the grid without client hooks: the server-rendered fallback
 * while the filters load, so the movies are in the HTML for search engines. */
export function StaticMovieGrid({ movies }: { movies: readonly MovieListItem[] }) {
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
      {movies.slice(0, PAGE_SIZE).map((movie, i) => (
        <MovieCard key={movie.id} movie={movie} eager={i < EAGER} lcp={i === 0} />
      ))}
    </ul>
  );
}
