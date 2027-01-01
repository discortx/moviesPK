"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { plural } from "../messages/format";
import { Link } from "./LocaleLink";
import { runtimeLabel } from "../features/movies/facts";
import { label, shownGenres } from "../features/movies/filters";
import { addDays } from "../lib/time";
import type { MovieListItem } from "../lib/types";
import { armRecede } from "./cardMotion";
import { FlightPoster } from "./FlightPoster";
import { Poster } from "./Poster";

/**
 * One movie in the grid (design.md §0.6, M8). The whole card is one link: the poster (w185 or
 * w342 only), the title and two small chips, "Drama" and "7 cinemas" (top genre and how many
 * cinemas show it that day; owner, 2026-12-23: chips, no dots). The one flag is "New", for a release in the last 7 days (never
 * for an unknown date). Certificate, runtime and formats are on the movie page; no score
 * (no ratings). With a mouse, hovering lifts the poster, zooms it a little inside its frame
 * and fades in its runtime and language over the poster's foot (owner, 2026-12-17; that line is
 * for sighted mouse users only, the movie page has it for everyone). The poster frame shares
 * the name `movie-poster-{slug}` with the movie page's poster, so moving between them flies
 * one into the other (View Transitions; globals.css), and the other cards on screen step away
 * and come back around it (cardMotion.ts). A movie can have more than one card on a page (the
 * home grid and rows), and a name must be unique: `place` says where this card sits, and only
 * the card last clicked for the movie carries the name, so the poster leaves from and comes
 * back to that card. `lcp`: the first card, the page's likely LCP element when there is no
 * hero, loads with high priority.
 */

/** Released within the 7 days up to `day` (PKT dates; unknown dates are never new). */
export function isNew(releaseDate: string | undefined, day: string): boolean {
  if (!releaseDate) return false;
  const d = releaseDate.slice(0, 10);
  return d <= day && d > addDays(day, -7);
}

export function MovieCard({
  movie,
  day,
  href = `/movies/${movie.slug}`,
  eager = false,
  lcp = false,
  place = "grid",
  later = false,
  chips,
  flag,
  titled = false,
}: {
  movie: MovieListItem;
  /** The movie page, with the city page's `?city=` when there is one. */
  href?: string;
  /** The PKT date shown, for "New". */
  day: string;
  eager?: boolean;
  lcp?: boolean;
  /** Where the card sits on the page (the grid, a row's key): one card per movie per place. */
  place?: string;
  /** Past the grid's "Show more": in the page but hidden (MovieGrid.tsx). */
  later?: boolean;
  /** The chips under the title, in place of the genre and the number of cinemas (SoonCard). */
  chips?: readonly string[];
  /** The flag on the poster, in place of "New"; null for none. */
  flag?: string | null;
  /** Without a poster, show the movie's name in its place (Poster). */
  titled?: boolean;
}) {
  const msg = useMessages();
  const genre = shownGenres(movie.genres)[0];
  const cinemas = movie.cinemaIds.length;
  const meta =
    chips ??
    [
      genre ? label("genre", genre, msg) : null,
      cinemas > 0 ? plural(msg.cinemaCount, cinemas) : null,
    ].filter((t): t is string => t !== null);
  const onPoster = flag === undefined && isNew(movie.releaseDate, day) ? msg.card.new : flag;
  const hoverInfo = [
    runtimeLabel(movie.runtimeMin, msg),
    ...movie.languages.slice(0, 2).map((l) => label("lang", l, msg)),
  ].filter((t): t is string => t !== null);
  const frame = (
    <span className="movie-card-poster relative block overflow-hidden rounded-(--radius-poster) bg-surface [&_img]:transition-transform [&_img]:duration-(--motion-slow) group-hover:[&_img]:scale-[1.06]">
      <Poster
        poster={movie.poster}
        title={movie.title}
        set="list"
        sizes="(min-width: 1280px) 240px, (min-width: 1024px) 22vw, (min-width: 768px) 30vw, 45vw"
        eager={eager}
        priority={lcp}
        titled={titled}
        flagged={Boolean(onPoster)}
      />
      {onPoster ? (
        <span className="absolute start-2 top-2 rounded-full bg-background px-2.5 py-0.5 text-xs font-bold text-foreground">
          {onPoster}
        </span>
      ) : null}
      {hoverInfo.length > 0 ? (
        <span aria-hidden="true" className="movie-card-hover">
          {hoverInfo.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </span>
      ) : null}
    </span>
  );
  return (
    <li data-slug={movie.slug} data-place={place} className={later ? "movie-later" : undefined}>
      <Link
        href={href}
        onClick={(e) => armRecede(e.currentTarget.closest("li"), e)}
        className="movie-card-link group flex flex-col gap-2 rounded-lg text-foreground no-underline"
      >
        <FlightPoster slug={movie.slug} place={place}>
          {frame}
        </FlightPoster>
        <span className="movie-card-title pt-1 font-bold leading-snug tracking-tight">
          <bdi>{movie.title}</bdi>
        </span>
        {meta.length > 0 ? (
          <span className="movie-card-meta">
            {meta.map((t, k) => (
              <span key={t} className="movie-card-chip">
                {k > 0 ? <span className="sr-only">, </span> : null}
                {t}
              </span>
            ))}
          </span>
        ) : null}
      </Link>
    </li>
  );
}
