import type { BackdropRef } from "../../lib/images";
import type { MovieListItem } from "../../lib/types";
import { sortMovies } from "./filters";

/**
 * Which movies the city hero shows (figma-redesign-plan.md, PR 3): the day's 5 at the most
 * cinemas, those with a sharp TMDB backdrop first. A plain module (not a client file), so the
 * server page can pick them too.
 */
export const HERO_SIZE = 5;
/** A day with fewer movies than this has no hero: the grid alone shows them. */
export const HERO_MIN_MOVIES = 4;
/**
 * The hero runs edge to edge (up to 1920px of image on a wide screen), so a narrower backdrop
 * would be stretched and look soft. TMDB has only a 1280px one for some films (Sanjog, 2026).
 */
export const HERO_BACKDROP_MIN_WIDTH = 1600;

/** 0: a sharp backdrop; 1: none (the poster look); 2: only a soft one (last resort). */
function rank(m: MovieListItem): number {
  if (!m.backdrop) return 1;
  return m.backdrop.width >= HERO_BACKDROP_MIN_WIDTH ? 0 : 2;
}

/**
 * Movies with a sharp backdrop first, by the number of cinemas. A movie whose only backdrop is
 * soft gives its place to the next candidate; it comes back only if the day has too few others
 * to fill the hero. Ties keep the cinemas order (the sort is stable).
 */
export function heroPick(movies: readonly MovieListItem[]): MovieListItem[] {
  if (movies.length < HERO_MIN_MOVIES) return [];
  return [...sortMovies(movies, "cinemas")].sort((a, b) => rank(a) - rank(b)).slice(0, HERO_SIZE);
}

/** A backdrop sharp enough for a full-width header (the movie page uses it when this holds). */
export function hasSharpBackdrop(backdrop: BackdropRef | undefined): backdrop is BackdropRef {
  return backdrop !== undefined && backdrop.width >= HERO_BACKDROP_MIN_WIDTH;
}
