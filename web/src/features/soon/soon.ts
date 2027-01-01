import type { Messages } from "../../messages/en";
import { fill } from "../../messages/format";
import { addDays } from "../../lib/time";
import type { AnnouncedDate, ComingSoonMovie } from "../../lib/types";

/** Coming soon (design.md M34): the dates and groups its pages show. */

/** Movies this many days ahead have poster cards; the ones after them are the "Later" list. */
export const CARD_DAYS = 42;
/** Posters in the home page's row. */
export const HOME_SOON = 10;

/** The chains' names as their cinemas write them; names stay in Latin letters in Urdu too. */
const CHAINS: Readonly<Record<string, string>> = {
  cinepax: "Cinepax",
  cue: "CUE Cinemas",
  nueplex: "Nueplex Cinemas",
  universal: "Universal Cinemas",
};
export const chainName = (chain: string): string =>
  CHAINS[chain] ?? chain.charAt(0).toUpperCase() + chain.slice(1);

/** "8 January", with the year when it is not `today`'s. */
export function releaseDay(date: string, today: string, msg: Messages): string {
  const [year, month, day] = date.split("-");
  const text = fill(msg.soon.day, {
    day: String(Number(day)),
    month: msg.soon.months[Number(month) - 1] ?? "",
  });
  return year === today.slice(0, 4) ? text : `${text} ${year}`;
}

export const weekday = (date: string, msg: Messages): string =>
  msg.soon.weekdays[new Date(`${date}T00:00:00Z`).getUTCDay()] ?? "";

/** The dates from `today` on: a page built before midnight can still hold yesterday's. */
export const stillAhead = (
  dates: readonly AnnouncedDate[] | undefined,
  today: string,
): AnnouncedDate[] => (dates ?? []).filter((d) => d.date >= today);

/** The list (by date, as the API sends it) as groups of one date, and the movies after them. */
export function soonGroups(movies: readonly ComingSoonMovie[], today: string) {
  const end = addDays(today, CARD_DAYS);
  const groups: { date: string; movies: ComingSoonMovie[] }[] = [];
  const later: ComingSoonMovie[] = [];
  for (const m of movies) {
    if (m.date < today) continue;
    if (m.date >= end) {
      later.push(m);
      continue;
    }
    const last = groups.at(-1);
    if (last?.date === m.date) last.movies.push(m);
    else groups.push({ date: m.date, movies: [m] });
  }
  return { groups, later };
}

/** The home page's row: the next movies that have a poster. */
export const homeSoon = (movies: readonly ComingSoonMovie[], today: string): ComingSoonMovie[] =>
  movies.filter((m) => m.poster !== null && m.date >= today).slice(0, HOME_SOON);
