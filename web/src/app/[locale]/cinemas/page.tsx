import type { Metadata } from "next";
import { localeOf } from "../../../lib/locale";
import { alternatesOf } from "../../../lib/seo";
import { messagesOf, pagesOf } from "../../../messages";
import { CinemasDirectory } from "../../../components/CinemasDirectory";
import { PageHeader } from "../../../components/PageHeader";
import { serverGetOrNull } from "../../../lib/api";
import { MAIN_ID } from "../../../lib/site";
import { pktDate } from "../../../lib/time";
import type { Cinema, DayInfo, MovieListItem } from "../../../lib/types";

/**
 * `/cinemas` (design.md §0.6): every cinema the site lists, for browsing and for "near me"
 * (`/near-me` redirects here with `?near=1`). ISR 300 s: the HTML is all cities, today; the
 * city (`?city=` or the saved one), the day (`?date=`) and the visitor's location are applied
 * in the browser. One static page has one canonical, so every `/cinemas?…` URL names
 * `/cinemas`: the query only narrows or re-sorts the same list.
 */
export const revalidate = 300;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/cinemas">): Promise<Metadata> {
  const locale = localeOf(await params);
  const t = pagesOf(locale);
  return {
    title: t.cinemas.title,
    description: t.cinemas.description,
    alternates: alternatesOf(locale, "/cinemas"),
  };
}

export default async function CinemasPage({ params }: PageProps<"/[locale]/cinemas">) {
  const locale = localeOf(await params);
  const today = pktDate();
  const [cinemas, movies, days] = await Promise.all([
    serverGetOrNull<Cinema[]>("cinemas", 3600),
    serverGetOrNull<MovieListItem[]>(`movies?date=${today}`, revalidate),
    serverGetOrNull<DayInfo[]>("days", revalidate),
  ]);
  return (
    <main id={MAIN_ID} tabIndex={-1} className="page-shell">
      <PageHeader title={messagesOf(locale).cinemas} />
      {cinemas === null ? (
        <p role="status">{pagesOf(locale).cinemas.failed}</p>
      ) : (
        <CinemasDirectory
          cinemas={cinemas.data}
          movies={movies?.data ?? null}
          serverToday={today}
          days={days ? days.data.map((d) => d.date) : null}
        />
      )}
    </main>
  );
}
