import type { BackdropRef } from "../../lib/images";
import type { Cinema, MovieListItem, Showtime } from "../../lib/types";

/**
 * Which movie the home and city pages feature (design.md §0.6, M5). A plain module (not a
 * client file), so the server and the browser pick the same one.
 *
 * `movies` is the selected day's list in the page's scope, as the API returns it: it holds
 * only movies with an eligible show (today: from now on; a later day: the whole day), and
 * each movie's `cinemaIds` are only the cinemas with such a show. The pick:
 * 1. the most cinemas;
 * 2. then the earliest next show (`nextStartsAt`; a movie without one comes after);
 * 3. then the title, A–Z.
 * No movie, no hero.
 */
export function featuredPick(movies: readonly MovieListItem[]): MovieListItem | null {
  let best: MovieListItem | null = null;
  for (const m of movies) if (m.cinemaIds.length > 0 && (!best || before(m, best))) best = m;
  return best;
}

/** How many movies the hero's slideshow holds. */
export const HERO_SLIDES = 4;

/**
 * The hero's slides: {@link featuredPick} first, then the next movies in the same order that
 * have a backdrop sharp enough to fill the card. One slide when no other movie has one.
 */
export function featuredPicks(movies: readonly MovieListItem[]): MovieListItem[] {
  const first = featuredPick(movies);
  if (!first) return [];
  const rest = movies
    .filter((m) => m.id !== first.id && m.cinemaIds.length > 0 && hasSharpBackdrop(m.backdrop))
    .sort((a, b) => (before(a, b) ? -1 : 1));
  return [first, ...rest].slice(0, HERO_SLIDES);
}

/** One coming show, for the hero's "Next show" card. */
export interface NextShow {
  startsAt: string;
  cinema: string;
  /** City slug. */
  city: string;
  format: string;
}

/** How many coming shows a slide carries: a cached page can outlive the first few. */
export const NEXT_SHOWS = 8;

/** A movie's earliest shows across cinemas, from `/movies/:slug/showtimes`. */
export function nextShows(
  cinemas: readonly {
    cinema: Pick<Cinema, "name" | "city">;
    showtimes: readonly Pick<Showtime, "startsAt" | "format">[];
  }[],
): NextShow[] {
  return cinemas
    .flatMap(({ cinema, showtimes }) =>
      showtimes.map((s) => ({
        startsAt: s.startsAt,
        cinema: cinema.name,
        city: cinema.city,
        format: s.format,
      })),
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.cinema.localeCompare(b.cinema))
    .slice(0, NEXT_SHOWS);
}

function before(a: MovieListItem, b: MovieListItem): boolean {
  if (a.cinemaIds.length !== b.cinemaIds.length) return a.cinemaIds.length > b.cinemaIds.length;
  const an = a.nextStartsAt ?? "~"; // after any ISO time
  const bn = b.nextStartsAt ?? "~";
  if (an !== bn) return an < bn;
  return a.title.localeCompare(b.title) < 0;
}

/**
 * A backdrop wide enough to stay sharp across the hero card (up to 1472px of image on a wide
 * screen). TMDB has only a 1280px one for some films: those take no extra slide.
 */
export const HERO_BACKDROP_MIN_WIDTH = 1600;

export function hasSharpBackdrop(backdrop: BackdropRef | undefined): backdrop is BackdropRef {
  return backdrop !== undefined && backdrop.width >= HERO_BACKDROP_MIN_WIDTH;
}

/**
 * The movie page's header takes a narrower backdrop than the extra slides: the film is already
 * chosen, and its real picture, a little soft on a wide screen, says more than a blurred
 * poster. It is also the picture the first slide shows for the same film, whatever its width.
 */
export const DETAIL_BACKDROP_MIN_WIDTH = 1280;

export function hasDetailBackdrop(backdrop: BackdropRef | undefined): backdrop is BackdropRef {
  return backdrop !== undefined && backdrop.width >= DETAIL_BACKDROP_MIN_WIDTH;
}
