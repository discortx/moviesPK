import type { BackdropRef } from "../../lib/images";
import type { MovieListItem } from "../../lib/types";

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

function before(a: MovieListItem, b: MovieListItem): boolean {
  if (a.cinemaIds.length !== b.cinemaIds.length) return a.cinemaIds.length > b.cinemaIds.length;
  const an = a.nextStartsAt ?? "~"; // after any ISO time
  const bn = b.nextStartsAt ?? "~";
  if (an !== bn) return an < bn;
  return a.title.localeCompare(b.title) < 0;
}

/**
 * A backdrop wide enough to stay sharp across the hero card or the movie page's header
 * (up to 1472px of image on a wide screen). TMDB has only a 1280px one for some films.
 */
export const HERO_BACKDROP_MIN_WIDTH = 1600;

export function hasSharpBackdrop(backdrop: BackdropRef | undefined): backdrop is BackdropRef {
  return backdrop !== undefined && backdrop.width >= HERO_BACKDROP_MIN_WIDTH;
}
