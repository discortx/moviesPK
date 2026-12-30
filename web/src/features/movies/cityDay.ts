import { serverGetOrNull } from "../../lib/api";
import { cityAnd, cityParam } from "../../lib/cities";
import { addDays, pktDate } from "../../lib/time";
import type { Cinema, Envelope, MovieListItem } from "../../lib/types";

/** The API's edge cache period; the pages' own ISR period. */
export const SHOWTIMES_REVALIDATE = 300;

export interface CityDay {
  /** The PKT date now. */
  today: string;
  /** The PKT date the list is for: today, or tomorrow once today has no shows left. */
  day: string;
  rolled: boolean;
  /** Null when the API could not be reached. */
  movies: MovieListItem[] | null;
  cinemas: Envelope<Cinema[]> | null;
}

/**
 * What a home or city page is about: the scope's movies on its day, and its cinemas. The page
 * and its metadata both call this, so a description never speaks of another day than the page;
 * Next answers the second call from the first one's requests.
 *
 * After the last show of the evening today's list is empty (past shows are not listed): the
 * page then opens on tomorrow, so it is never blank at night.
 */
export async function cityDay(citySlug: string | null): Promise<CityDay> {
  const today = pktDate();
  const load = (date: string) =>
    serverGetOrNull<MovieListItem[]>(
      `movies?${cityAnd(citySlug)}date=${date}`,
      SHOWTIMES_REVALIDATE,
    );
  const [todays, cinemas] = await Promise.all([
    load(today),
    serverGetOrNull<Cinema[]>(`cinemas${cityParam(citySlug, "?")}`, 3600),
  ]);
  const tomorrow = addDays(today, 1);
  const tomorrows = todays?.data.length === 0 ? await load(tomorrow) : null;
  const rolled = tomorrows !== null && tomorrows.data.length > 0;
  return {
    today,
    day: rolled ? tomorrow : today,
    rolled,
    movies: (rolled ? tomorrows : todays)?.data ?? null,
    cinemas,
  };
}
