"use client";

import { useQuery } from "@tanstack/react-query";
import { browserGet } from "../../lib/api";
import { cityAnd, cityParam } from "../../lib/cities";
import { addDays, pktDate } from "../../lib/time";
import type { MovieListItem } from "../../lib/types";

/**
 * The city's movies (every city's when `citySlug` is null) for search-as-you-type (nav panel and /search): today's list and
 * tomorrow's, merged (today first, each movie once). Two cached requests, none per keystroke.
 * Tomorrow matters late in the evening, when today's list is empty because past shows are
 * not listed, and for movies that open tomorrow.
 */
export function useSearchableMovies(citySlug: string | null, enabled = true) {
  const todayQ = useQuery({
    queryKey: ["movies", citySlug],
    queryFn: () => browserGet<MovieListItem[]>(`movies${cityParam(citySlug, "?")}`),
    enabled,
  });
  const tomorrow = addDays(pktDate(), 1);
  const tomorrowQ = useQuery({
    queryKey: ["city-movies", citySlug, tomorrow],
    queryFn: () => browserGet<MovieListItem[]>(`movies?${cityAnd(citySlug)}date=${tomorrow}`),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
  const seen = new Set<string>();
  const movies = [...(todayQ.data?.data ?? []), ...(tomorrowQ.data?.data ?? [])].filter((m) =>
    seen.has(m.id) ? false : (seen.add(m.id), true),
  );
  return { movies, isPending: todayQ.isPending && tomorrowQ.isPending };
}
