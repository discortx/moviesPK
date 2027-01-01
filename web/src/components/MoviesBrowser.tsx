"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { fill } from "../messages/format";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "../features/locale/navigation";
import { useRegisterPageScope } from "../features/location/PageScope";
import { useLocation } from "../features/location/useLocation";
import { useUrlQuery, type AskQuery } from "../features/url/useUrlQuery";
import { browserGet } from "../lib/api";
import { CITIES } from "../lib/cities";
import type { DayInfo, MovieListItem } from "../lib/types";
import { Programme, type NextDay } from "./CityMovies";
import { MoviesSwitch } from "./MoviesSwitch";
import { PageHeader } from "./PageHeader";

interface Props {
  /** The server's list (all cities) for `serverDate`; null when the API could not be reached. */
  movies: readonly MovieListItem[] | null;
  /** The PKT date the server's list is for (tomorrow once today has no shows left). */
  serverDate: string;
  /** The PKT date when the server rendered. */
  serverToday: string;
  /** The dates with shows in any city (`/api/v1/days`); null shows every day. */
  days: readonly string[] | null;
  /** The movies that start showing tomorrow, in any city; null when there are none. */
  next?: NextDay | null;
}

/**
 * `/movies` (owner, 2026-12-17): every movie on the chosen day, with the day strip, the
 * Filters card and the poster grid (the home page's old programme, without the
 * featured movie). The nav's Movies tab opens it.
 *
 * - Scope: `?city=` (shareable), else the city saved in this browser, else all cities, like
 *   `/cinemas`. The nav's city menu changes it in place (`useRegisterPageScope`).
 * - The server's HTML is all cities (ISR); a city's list and its days load in the browser.
 *   The day, sort and filters are in the URL (`?date=&sort=&genre=&lang=&format=`).
 */
export function MoviesBrowser(props: Props) {
  const { query, latest, ask, reader } = useUrlQuery();
  return (
    <>
      {reader}
      <Browser {...props} query={query} latest={latest} ask={ask} />
    </>
  );
}

function Browser({
  movies,
  serverDate,
  serverToday,
  days,
  next = null,
  query,
  latest,
  ask,
}: Props & { query: string; latest: string; ask: AskQuery }) {
  const msg = useMessages();
  const router = useRouter();
  const pathname = usePathname();
  const loc = useLocation();
  const params = new URLSearchParams(query);

  const urlCity = params.get("city");
  const citySlug = CITIES.some((c) => c.slug === urlCity) ? urlCity : (loc.city?.slug ?? null);
  const cityName = citySlug ? (msg.cities[citySlug] ?? citySlug) : msg.allCities;

  // A city picked in the nav becomes this page's scope; the day and filters stay.
  useRegisterPageScope(citySlug, (slug) => {
    const next = ask((p) => {
      if (slug) p.set("city", slug);
      else p.delete("city");
      return p;
    });
    router.replace(`${pathname}${next}`, { scroll: false });
  });

  // A city's own dates with shows; until they arrive (or if they fail), the strip shows every day.
  const cityDays = useQuery({
    queryKey: ["days", citySlug],
    queryFn: () => browserGet<DayInfo[]>(`days?city=${citySlug}`),
    enabled: citySlug !== null,
    staleTime: 5 * 60 * 1000,
  });
  const shownDays =
    citySlug === null ? days : cityDays.isSuccess ? cityDays.data.data.map((d) => d.date) : null;

  return (
    <Programme
      citySlug={citySlug}
      cityName={cityName}
      serverDate={serverDate}
      serverToday={serverToday}
      movies={movies}
      serverCity={null}
      days={shownDays}
      cinemaCount={0}
      next={next}
      header={
        <PageHeader title={citySlug ? fill(msg.list.inCity, { city: cityName }) : msg.movies}>
          <MoviesSwitch on="now" />
        </PageHeader>
      }
      query={query}
      latest={latest}
      ask={ask}
    />
  );
}
