"use client";

import { useQuery } from "@tanstack/react-query";
import { browserGet } from "../../lib/api";
import { cityAnd, cityParam } from "../../lib/cities";
import { addDays, pktDate } from "../../lib/time";
import type { MovieListItem } from "../../lib/types";

/** The city's movies today and tomorrow (every city's when `citySlug` is null): two cached requests. */
function useTwoDays(citySlug: string | null, enabled: boolean) {
  const today = useQuery({
    queryKey: ["movies", citySlug],
    queryFn: () => browserGet<MovieListItem[]>(`movies${cityParam(citySlug, "?")}`),
    enabled,
  });
  const date = addDays(pktDate(), 1);
  const tomorrow = useQuery({
    queryKey: ["city-movies", citySlug, date],
    queryFn: () => browserGet<MovieListItem[]>(`movies?${cityAnd(citySlug)}date=${date}`),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
  return { today, tomorrow, date };
}

/**
 * The city's movies for search-as-you-type (nav panel and /search): today's list and
 * tomorrow's, merged (today first, each movie once). No request per keystroke.
 * Tomorrow matters late in the evening, when today's list is empty because past shows are
 * not listed, and for movies that open tomorrow.
 */
export function useSearchableMovies(citySlug: string | null, enabled = true) {
  const { today, tomorrow } = useTwoDays(citySlug, enabled);
  const seen = new Set<string>();
  const movies = [...(today.data?.data ?? []), ...(tomorrow.data?.data ?? [])].filter((m) =>
    seen.has(m.id) ? false : (seen.add(m.id), true),
  );
  return { movies, isPending: today.isPending && tomorrow.isPending };
}

/**
 * The one day `/movies` opens on, for the filters in the nav's search, so its counts are the
 * page's: today's list, or tomorrow's (with its `date`) once today has no shows left.
 */
export function useBrowsableMovies(citySlug: string | null, enabled: boolean) {
  const { today, tomorrow, date } = useTwoDays(citySlug, enabled);
  const now = today.data?.data;
  return now?.length === 0
    ? { movies: tomorrow.data?.data ?? [], date, isPending: tomorrow.isPending }
    : { movies: now ?? [], date: null, isPending: today.isPending };
}
