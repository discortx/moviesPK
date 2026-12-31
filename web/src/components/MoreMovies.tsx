"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { fill } from "../messages/format";
import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import { browserGet } from "../lib/api";
import { cityAnd, moviePageQuery } from "../lib/cities";
import type { MovieListItem } from "../lib/types";
import { MovieCard } from "./MovieCard";

/**
 * The movie page's "More movies" row (design.md M13; owner, 2026-12-17, replacing the one link
 * "All movies in {scope} →"): the scope's other movies on the day shown, as the grid's poster
 * cards in one row that scrolls sideways and snaps to each card. Most cinemas first, at most
 * {@link MAX}. Posters load lazily (the row is below the showtimes), so the first screen keeps
 * its one image. Nothing renders until the list has loaded, or when no other movie is on.
 */
const MAX = 12;

export function MoreMovies({
  slug,
  citySlug,
  cityName,
  date,
  linkDate = null,
}: {
  /** The movie the page is about, left out of the row. */
  slug: string;
  citySlug: string | null;
  cityName: string | null;
  date: string;
  /** The day the links carry; null leaves them clean. */
  linkDate?: string | null;
}) {
  const id = useId();
  const msg = useMessages();
  const q = useQuery({
    queryKey: ["city-movies", citySlug, date],
    queryFn: () => browserGet<MovieListItem[]>(`movies?${cityAnd(citySlug)}date=${date}`),
    staleTime: 5 * 60 * 1000,
  });
  const list = q.data?.data;
  const movies = (Array.isArray(list) ? list : [])
    .filter((m) => m.slug !== slug)
    .sort((a, b) => b.cinemaIds.length - a.cinemaIds.length)
    .slice(0, MAX);
  if (movies.length === 0) return null;
  const heading = cityName ? fill(msg.movie.moreIn, { city: cityName }) : msg.movie.more;
  return (
    <section aria-labelledby={id} className="more-movies flex flex-col gap-3 pt-4">
      <h3 id={id} className="text-xl font-bold tracking-tight">
        {heading}
      </h3>
      <ul className="more-movies-row">
        {movies.map((m) => (
          <MovieCard
            key={m.id}
            movie={m}
            day={date}
            href={`/movies/${m.slug}${moviePageQuery(citySlug, linkDate)}`}
            place="more"
          />
        ))}
      </ul>
    </section>
  );
}
