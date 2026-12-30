import type { Metadata } from "next";
import { localeOf } from "../../../lib/locale";
import { alternatesOf } from "../../../lib/seo";
import { messagesOf, pagesOf } from "../../../messages";
import { fill } from "../../../messages/format";
import { MoviesBrowser } from "../../../components/MoviesBrowser";
import { serverGetOrNull } from "../../../lib/api";
import { MAIN_ID } from "../../../lib/site";
import { addDays, formatPktDay, pktDate } from "../../../lib/time";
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
    title: t.movies.title,
    description: t.movies.description,
    alternates: alternatesOf(locale, "/movies"),
  };
}

export default async function MoviesPage({ params }: PageProps<"/[locale]/movies">) {
  const locale = localeOf(await params);
  const today = pktDate();
  const load = (date: string) =>
    serverGetOrNull<MovieListItem[]>(`movies?date=${date}`, revalidate);
  const tomorrow = addDays(today, 1);
  const [todays, days, tomorrows] = await Promise.all([
    load(today),
    serverGetOrNull<DayInfo[]>("days", revalidate),
    load(tomorrow),
  ]);
  // After the last show of the evening, today's list is empty: open on tomorrow instead.
  const rolled = todays?.data.length === 0 && !!tomorrows?.data.length;
  // Movies showing tomorrow but not today get their own row, so every one has a link here.
  const listed = new Set(todays?.data.map((m) => m.slug));
  const extra = rolled ? [] : (tomorrows?.data ?? []).filter((m) => !listed.has(m.slug));
  const movies = rolled ? tomorrows : todays;
  return (
    <main id={MAIN_ID} tabIndex={-1} className="flex w-full flex-col pb-8">
      <MoviesBrowser
        movies={movies?.data ?? null}
        serverDate={rolled ? tomorrow : today}
        serverToday={today}
        days={days ? days.data.map((d) => d.date) : null}
        next={
          extra.length > 0
            ? {
                date: tomorrow,
                title: fill(pagesOf(locale).movies.nextDay, {
                  // Kept on one line where the heading wraps.
                  day: formatPktDay(tomorrow, messagesOf(locale)).replaceAll(" ", "\u00a0"),
                }),
                movies: extra,
              }
            : null
        }
      />
    </main>
  );
}
