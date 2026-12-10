import type { MovieListItem } from "../../lib/types";
import { sortMovies } from "./filters";

/**
 * Which movies the city hero shows (figma-redesign-plan.md, PR 3): the day's 5 at the most
 * cinemas, those with a TMDB backdrop first. A plain module (not a client file), so the server
 * page can pick them too.
 */
export const HERO_SIZE = 5;
/** A day with fewer movies than this has no hero: the grid alone shows them. */
export const HERO_MIN_MOVIES = 4;

export function heroPick(movies: readonly MovieListItem[]): MovieListItem[] {
  if (movies.length < HERO_MIN_MOVIES) return [];
  const ranked = sortMovies(movies, "cinemas");
  return [...ranked.filter((m) => m.backdrop), ...ranked.filter((m) => !m.backdrop)].slice(
    0,
    HERO_SIZE,
  );
}
