"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { fill } from "../messages/format";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "../features/locale/navigation";
import { useEffect, useRef } from "react";
import { useOpenCityMenu, useRegisterPageScope } from "../features/location/PageScope";
import { sortByDistance } from "../features/location/distance";
import { useLocation } from "../features/location/useLocation";
import { usePktToday } from "../features/time/usePktToday";
import { useUrlQuery } from "../features/url/useUrlQuery";
import { browserGet } from "../lib/api";
import { areaLabel } from "../lib/area";
import { CITIES } from "../lib/cities";
import { addDays, formatPktShortDay } from "../lib/time";
import type { Cinema, MovieListItem } from "../lib/types";
import { DateTabs, dayPhrase, validDate } from "./DateTabs";
import { Ticket } from "./Ticket";

/**
 * `/cinemas` (design.md §0.6): every cinema, one link row each, for browsing and for "near me"
 * (`/near-me` redirects here with `?near=1`).
 *
 * - Scope: `?city=` (shareable), else the city saved in this browser, else all cities. The
 *   nav's city menu changes it in place; this page draws no city list of its own.
 * - Day: `?date=` (the shared day strip), today by default. Each row counts the movies that
 *   cinema lists on that day; the row opens the cinema page on that day.
 * - Order: all cities are grouped by city; one city is A–Z. Once this browser has the
 *   visitor's own location (GPS, saved on the device), nearest first with the distance. A
 *   picked city's centre says nothing about who is nearer, so it does not sort.
 * - Location is asked for only when "Use my location" is clicked. With `?near=1` (arriving
 *   from /near-me) and no saved location, that button takes focus once the page has loaded;
 *   an ordinary visit never moves focus. Coordinates stay in the browser: no request here
 *   carries them, and they never go in the URL.
 *
 * - Each cinema is a ticket (owner, 2026-12-19): the chain's logo, the name and area on the left,
 *   and on a perforated stub the day's movie count and "View showtimes". The whole ticket is the
 *   link. Only the cinemas' look is this; the controls above them are unchanged.
 *
 * The server's HTML is all cities, today (ISR); the URL's state arrives after hydration
 * (`useUrlQuery`), so the HTML is reused, not rebuilt.
 */

interface Props {
  cinemas: readonly Cinema[];
  /** Today's list in all cities (each movie's `cinemaIds`), or null when it failed. */
  movies: readonly MovieListItem[] | null;
  /** The PKT date the server rendered. */
  serverToday: string;
  /** The dates with shows in any city (`/api/v1/days`), for the day strip; null: every day. */
  days?: readonly string[] | null;
}

export function CinemasDirectory(props: Props) {
  const { query, reader } = useUrlQuery();
  return (
    <>
      {reader}
      <Directory {...props} query={query} />
    </>
  );
}

function Directory({
  cinemas,
  movies,
  serverToday,
  days = null,
  query,
}: Props & { query: string }) {
  const msg = useMessages();
  const router = useRouter();
  const pathname = usePathname();
  const loc = useLocation();
  const openCityMenu = useOpenCityMenu();
  const params = new URLSearchParams(query);

  const urlCity = params.get("city");
  const scopeSlug = CITIES.some((c) => c.slug === urlCity) ? urlCity : (loc.city?.slug ?? null);
  const scopeName = scopeSlug ? (msg.cities[scopeSlug] ?? null) : null;

  const replace = (next: URLSearchParams) => {
    const qs = next.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
  };
  // A city picked in the nav (already saved or forgotten there) becomes this page's scope.
  useRegisterPageScope(scopeSlug, (slug) => {
    const next = new URLSearchParams(params);
    if (slug) next.set("city", slug);
    else next.delete("city");
    replace(next);
  });

  const clientToday = usePktToday(serverToday);
  const today = clientToday === addDays(serverToday, 1) ? clientToday : serverToday;
  const picked = params.get("date");
  const day = validDate(picked, today);
  const fromServer = day === serverToday;
  const dayQuery = useQuery({
    queryKey: ["city-movies", null, day],
    queryFn: () => browserGet<MovieListItem[]>(`movies?date=${day}`),
    enabled: !fromServer,
    staleTime: 5 * 60 * 1000,
  });
  const list = fromServer ? movies : dayQuery.isSuccess ? dayQuery.data.data : null;
  const counts = new Map<string, number>();
  for (const m of list ?? [])
    for (const id of m.cinemaIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  const dayLabel = day === today ? msg.when.today : formatPktShortDay(day, msg);

  const gps = loc.source === "gps" ? loc.point : null;
  const inScope = cinemas.filter((c) => scopeSlug === null || c.city === scopeSlug);
  const sorted = gps
    ? sortByDistance(inScope, gps)
    : [...inScope].sort((a, b) => a.name.localeCompare(b.name));
  // Grouped by city only on "All cities" without a location: nearest-first is one list.
  const groups =
    scopeSlug === null && !gps
      ? CITIES.map((c) => ({
          slug: c.slug,
          name: (msg.cities[c.slug] ?? c.name) as string | null,
          cinemas: sorted.filter((x) => x.city === c.slug),
        })).filter((g) => g.cinemas.length > 0)
      : [{ slug: "one", name: null, cinemas: sorted }];

  // From /near-me with no location yet: focus "Use my location", once, after load.
  const near = params.get("near") === "1";
  const useBtn = useRef<HTMLButtonElement>(null);
  const focused = useRef(false);
  useEffect(() => {
    if (!near || focused.current || !loc.restored || gps) return;
    focused.current = true;
    useBtn.current?.focus();
  }, [near, loc.restored, gps]);

  const failed =
    loc.status === "denied"
      ? msg.location.denied
      : loc.status === "timeout"
        ? msg.location.timeout
        : loc.status === "unavailable"
          ? msg.location.missing
          : null;
  const dateHref = (id: string) => `/cinemas/${id}${picked && day !== today ? `?date=${day}` : ""}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <DateTabs
          value={day}
          today={today}
          days={days}
          onChange={(d) => {
            const next = new URLSearchParams(params);
            if (d) next.set("date", d);
            else next.delete("date");
            replace(next);
          }}
        />
        <div className="directory-location">
          {gps ? (
            <p className="m-0 text-sm text-muted">
              {msg.location.nearest}{" "}
              <button type="button" className="underline" onClick={openCityMenu}>
                {msg.location.change}
              </button>
            </p>
          ) : (
            <>
              <button
                ref={useBtn}
                type="button"
                className="btn btn-secondary"
                disabled={loc.status === "locating"}
                onClick={() => loc.requestLocation()}
              >
                {loc.status === "locating" ? msg.location.finding : msg.location.use}
              </button>
              <p className="m-0 text-sm text-muted">
                {failed ? `${failed} ${msg.location.pickMenu}` : msg.location.why}
              </p>
            </>
          )}
        </div>
      </div>

      {!fromServer && dayQuery.isError ? (
        <p role="status">
          {fill(msg.cinema.loadDayFailed, { when: dayPhrase(day, today, msg) })}{" "}
          <button type="button" className="underline" onClick={() => void dayQuery.refetch()}>
            {msg.tryAgain}
          </button>
        </p>
      ) : null}

      {sorted.length === 0 ? (
        <p>
          {scopeName ? fill(msg.cinema.noneListedIn, { city: scopeName }) : msg.cinema.noneListed}
        </p>
      ) : (
        groups.map((g) => (
          <section key={g.slug} aria-label={g.name ?? undefined} className="flex flex-col gap-2">
            {g.name ? <h2 className="directory-city">{g.name}</h2> : null}
            <ul className="directory-list" aria-busy={list === null && !dayQuery.isError}>
              {g.cinemas.map((c) => {
                const n = counts.get(c.id) ?? 0;
                const km = "distanceKm" in c ? (c.distanceKm as number) : null;
                const city = msg.cities[c.city] ?? "";
                const Name = g.name ? "h3" : "h2";
                return (
                  <li key={c.id}>
                    <Ticket
                      id={c.id}
                      href={dateHref(c.id)}
                      chain={c.chain}
                      heading={Name}
                      name={c.name}
                      area={areaLabel(c.address, city)}
                      city={scopeSlug === null && gps ? city : null}
                      km={km}
                      movies={list === null ? null : n}
                      dayLabel={dayLabel}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
