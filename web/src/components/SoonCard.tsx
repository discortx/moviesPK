"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { label, shownGenres } from "../features/movies/filters";
import type { ComingSoonMovie } from "../lib/types";
import { MovieCard } from "./MovieCard";

/**
 * An announced movie as a card (design.md M34): the grid's own card with its genre and
 * languages as chips, in place of a number of cinemas, and never "New". On the home page and
 * under "Later" its date is the flag on the poster; elsewhere on /coming-soon the group's
 * heading says it. Without a poster, its name stands large in the frame.
 */
export function SoonCard({
  movie,
  today,
  flag = null,
  place,
  eager = false,
  lcp = false,
}: {
  movie: ComingSoonMovie;
  today: string;
  flag?: string | null;
  place?: string;
  eager?: boolean;
  lcp?: boolean;
}) {
  const msg = useMessages();
  const genre = shownGenres(movie.genres)[0];
  return (
    <MovieCard
      movie={{ ...movie, formats: [], cinemaIds: [] }}
      day={today}
      chips={[
        ...(genre ? [label("genre", genre, msg)] : []),
        ...movie.languages.filter((l) => l !== "other").map((l) => label("lang", l, msg)),
      ]}
      flag={flag}
      place={place}
      titled
      eager={eager}
      lcp={lcp}
    />
  );
}
