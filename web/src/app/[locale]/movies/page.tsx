import type { Metadata } from "next";
import { localeOf } from "../../../lib/locale";
import { alternatesOf } from "../../../lib/seo";
import { messagesOf, pagesOf } from "../../../messages";
import { MoviesBrowser } from "../../../components/MoviesBrowser";
import { serverGetOrNull } from "../../../lib/api";
import { MAIN_ID } from "../../../lib/site";
import { addDays, pktDate } from "../../../lib/time";
import type { DayInfo, MovieListItem } from "../../../lib/types";

/**
 * `/movies` (owner, 2026-12-17): every movie showing, with the day strip, genres and Filters.
 * ISR 300 s: the HTML is all cities, today (tomorrow once today has no shows left); `?city=`,
 * `?date=` and the filters are applied in the browser. One static page has one canonical, so
 * every `/movies?…` URL names `/movies`, like `/cinemas`.
 */
export const revalidate = 300;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/movies">): Promise<Metadata> {
  const locale = localeOf(await params);
  const t = pagesOf(locale);
  return {
    title: messagesOf(locale).movies,
    description: t.movies.description,
    alternates: alternatesOf(locale, "/movies"),
  };
}

export default async function MoviesPage() {
  const today = pktDate();
  const load = (date: string) =>
    serverGetOrNull<MovieListItem[]>(`movies?date=${date}`, revalidate);
  const [todays, days] = await Promise.all([
    load(today),
    serverGetOrNull<DayInfo[]>("days", revalidate),
  ]);
  // After the last show of the evening, today's list is empty: open on tomorrow instead.
  const tomorrow = addDays(today, 1);
  const tomorrows = todays?.data.length === 0 ? await load(tomorrow) : null;
  const rolled = tomorrows !== null && tomorrows.data.length > 0;
  const movies = rolled ? tomorrows : todays;
  return (
    <main id={MAIN_ID} tabIndex={-1} className="flex w-full flex-col pb-8">
      <MoviesBrowser
        movies={movies?.data ?? null}
        serverDate={rolled ? tomorrow : today}
        serverToday={today}
        days={days ? days.data.map((d) => d.date) : null}
      />
    </main>
  );
}
