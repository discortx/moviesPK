import Link from "next/link";
import { label, shownGenres } from "../features/movies/filters";
import type { PosterSet } from "../lib/images";
import type { Movie, Showtime } from "../lib/types";
import { runtimeLabel } from "./MovieCard";
import { Poster } from "./Poster";
import { ShowtimeChip } from "./ShowtimeChip";

/**
 * One cinema's movies with their shows (plan P3-08). On the cinema page each movie is a card
 * (figma-redesign-plan.md, PR 5): poster, title with certification, runtime and genre, and the
 * time chips (beside them from 1024px). Posters are limited per page view
 * (§11.3.4: 12 on `/cinemas/[id]`, 18 at w185 on `/near-me`); movies past the limit show
 * their title and times without a poster, so no extra image is ever requested.
 */
export interface MovieShows {
  movie: Movie;
  showtimes: Showtime[];
}

/** "Rated U", "2h 6m", "Comedy": certification, runtime and top genre, when known. */
function facts(movie: Movie): string[] {
  const genre = shownGenres(movie.genres)[0];
  return [
    movie.rating.certification ? `Rated ${movie.rating.certification}` : null,
    runtimeLabel(movie.runtimeMin),
    genre ? label("genre", genre) : null,
  ].filter((f): f is string => f !== null && f !== "");
}

export function CinemaProgramme({
  groups,
  posterSet,
  posters,
  headingLevel = 3,
  bookOn,
  cards = false,
}: {
  groups: readonly MovieShows[];
  posterSet: PosterSet;
  /** How many of these movies may show a poster. */
  posters: number;
  headingLevel?: 2 | 3 | 4;
  /** Whose site the booking links open, for the chips' accessible names. */
  bookOn: string;
  /** One card per movie (the cinema page); else plain rows (inside a Near me result). */
  cards?: boolean;
}) {
  const H = `h${headingLevel}` as const;
  if (cards)
    return (
      <ul className="flex flex-col gap-3">
        {groups.map(({ movie, showtimes }, i) => {
          const meta = facts(movie);
          return (
            <li key={movie.id} className="programme-card" data-poster={i < posters || undefined}>
              {i < posters ? (
                <div className="programme-card-poster">
                  <Poster poster={movie.poster} title={movie.title} set={posterSet} sizes="80px" />
                </div>
              ) : null}
              <div className="programme-card-info">
                <H className="showtime-card-name">
                  <Link href={`/movies/${movie.slug}`}>{movie.title}</Link>
                </H>
                {meta.length > 0 ? (
                  <ul aria-label="Details" className="programme-card-meta">
                    {meta.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
              <ul className="showtime-card-times" aria-label={`Showtimes of ${movie.title}`}>
                {showtimes.map((show) => (
                  <ShowtimeChip key={show.id} show={show} bookOn={bookOn} />
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    );
  return (
    <ul className="flex flex-col divide-y divide-border">
      {groups.map(({ movie, showtimes }, i) => (
        <li key={movie.id} className="flex gap-4 py-4 first:pt-0">
          {i < posters ? (
            <div className="w-20 shrink-0 sm:w-24">
              <Poster poster={movie.poster} title={movie.title} set={posterSet} sizes="96px" />
            </div>
          ) : null}
          <div className="flex min-w-0 flex-col gap-2">
            <H className="font-semibold">
              <Link href={`/movies/${movie.slug}`}>{movie.title}</Link>
            </H>
            <ul className="flex flex-wrap gap-2" aria-label={`Showtimes of ${movie.title}`}>
              {showtimes.map((show) => (
                <ShowtimeChip key={show.id} show={show} bookOn={bookOn} />
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ul>
  );
}
