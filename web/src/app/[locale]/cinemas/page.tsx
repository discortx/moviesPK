import type { Metadata } from "next";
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

export const metadata: Metadata = {
  title: "Cinemas in Pakistan",
  description:
    "Cinepax, Cinestar, CineGold and other cinemas in Lahore, Karachi, Islamabad and more, with how many movies each shows today.",
  alternates: { canonical: "/cinemas" },
};

export default async function CinemasPage() {
  const today = pktDate();
  const [cinemas, movies, days] = await Promise.all([
    serverGetOrNull<Cinema[]>("cinemas", 3600),
    serverGetOrNull<MovieListItem[]>(`movies?date=${today}`, revalidate),
    serverGetOrNull<DayInfo[]>("days", revalidate),
  ]);
  return (
    <main id={MAIN_ID} tabIndex={-1} className="page-shell">
      <PageHeader title="Cinemas" />
      {cinemas === null ? (
        <p role="status">Couldn&apos;t load cinemas. Reload the page to try again.</p>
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
