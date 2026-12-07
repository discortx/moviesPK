import Link from "next/link";
import type { PosterSet } from "../lib/images";
import type { Movie, Showtime } from "../lib/types";
import { Poster } from "./Poster";
import { ShowtimeChip } from "./ShowtimeChip";

/**
 * One cinema's movies with their shows (plan P3-08). Posters are limited per page view
 * (§11.3.4: 12 on `/cinemas/[id]`, 18 at w185 on `/near-me`); movies past the limit show
 * their title and times without a poster, so no extra image is ever requested.
 */
export interface MovieShows {
  movie: Movie;
  showtimes: Showtime[];
}

export function CinemaProgramme({
  groups,
  posterSet,
  posters,
  headingLevel = 3,
  bookOn,
}: {
  groups: readonly MovieShows[];
  posterSet: PosterSet;
  /** How many of these movies may show a poster. */
  posters: number;
  headingLevel?: 2 | 3 | 4;
  /** Whose site the booking links open, for the chips' accessible names. */
  bookOn: string;
}) {
  const H = `h${headingLevel}` as const;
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
