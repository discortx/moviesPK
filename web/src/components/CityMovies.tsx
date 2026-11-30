"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { browserGet } from "../lib/api";
import { addDays, pktDate } from "../lib/time";
import type { Envelope, MovieListItem } from "../lib/types";
import { MovieGrid, StaticMovieGrid } from "./MovieGrid";

/**
 * Today's movies in one city. The server render (ISR, every 5 min) carries the list for
 * the PKT day it was built on (`serverDate`). Just after midnight that copy can still be
 * yesterday's (no shows left), so the browser checks the day: when the PKT date has moved
 * on, it loads the new day's list from the same-origin API, whose URL carries the date and
 * therefore never matches yesterday's cached answer. A tab left open is re-checked every
 * minute. Only the next day counts as a rollover, so a device with a wrong clock keeps the
 * server's list; if the new day cannot be loaded, the server's list is shown too.
 */
export const DAY_CHECK_MS = 60_000;

/** The current PKT date, re-read every minute. `initial` on the server and first render. */
function usePktToday(initial: string): string {
  const [today, setToday] = useState(initial);
  useEffect(() => {
    const check = () => setToday(pktDate());
    check(); // after hydration, so the first render matches the server HTML
    const timer = setInterval(check, DAY_CHECK_MS);
    return () => clearInterval(timer);
  }, []);
  return today;
}

interface Props {
  citySlug: string;
  cityName: string;
  serverDate: string;
  /** The server's list for `serverDate`; null when the API could not be reached. */
  movies: readonly MovieListItem[] | null;
}

export function CityMovies({ citySlug, cityName, serverDate, movies }: Props) {
  const today = usePktToday(serverDate);
  const rolledOver = today === addDays(serverDate, 1);
  const query = useQuery({
    queryKey: ["city-movies", citySlug, today],
    queryFn: () => browserGet<MovieListItem[]>(`movies?city=${citySlug}&date=${today}`),
    enabled: rolledOver,
    staleTime: 5 * 60 * 1000,
  });

  if (rolledOver && query.isPending) return <p role="status">Loading today&apos;s showtimes…</p>;
  const list =
    rolledOver && query.isSuccess ? (query.data as Envelope<MovieListItem[]>).data : movies;
  return <CityMovieList cityName={cityName} movies={list} />;
}

/** The list, or the message for an unreachable API or an empty day. */
export function CityMovieList({
  cityName,
  movies,
  interactive = true,
}: {
  cityName: string;
  movies: readonly MovieListItem[] | null;
  interactive?: boolean;
}) {
  if (movies === null)
    return <p role="status">Showtimes are not available right now. Please try again shortly.</p>;
  if (movies.length === 0)
    return (
      <p role="status">
        No showtimes found for today in {cityName}. Cinemas in this city may not be covered yet.
      </p>
    );
  return interactive ? <MovieGrid movies={movies} /> : <StaticMovieGrid movies={movies} />;
}
