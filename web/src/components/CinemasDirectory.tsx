"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useOpenCityMenu, useRegisterPageScope } from "../features/location/PageScope";
import { sortByDistance } from "../features/location/distance";
import { useLocation } from "../features/location/useLocation";
import { usePktToday } from "../features/time/usePktToday";
import { useUrlQuery } from "../features/url/useUrlQuery";
import { browserGet } from "../lib/api";
import { areaLabel } from "../lib/area";
import { chainLogo, logoDrawSize } from "../lib/chainLogos";
import { CITIES, cityNameOf } from "../lib/cities";
import { addDays, formatPktShortDay } from "../lib/time";
import type { Cinema, MovieListItem } from "../lib/types";
import { CinemaFlight } from "./CinemaFlight";
import { DateTabs, validDate } from "./DateTabs";
import { DistanceLabel } from "./DistanceLabel";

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

const FAILED: Partial<Record<string, string>> = {
  denied: "Location permission was denied.",
  timeout: "Finding your location took too long.",
  unavailable: "Your location isn't available on this device.",
};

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
  const router = useRouter();
  const pathname = usePathname();
  const loc = useLocation();
  const openCityMenu = useOpenCityMenu();
  const params = new URLSearchParams(query);

  const urlCity = params.get("city");
  const scopeSlug = CITIES.some((c) => c.slug === urlCity) ? urlCity : (loc.city?.slug ?? null);
  const scopeName = scopeSlug ? (cityNameOf(scopeSlug) ?? null) : null;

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
  const dayLabel = day === today ? "today" : formatPktShortDay(day);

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
          name: c.name as string | null,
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

  const failed = FAILED[loc.status];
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
              Nearest first, from your location.{" "}
              <button type="button" className="underline" onClick={openCityMenu}>
                Change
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
                {loc.status === "locating" ? "Finding your location…" : "Use my location"}
              </button>
              <p className="m-0 text-sm text-muted">
                {failed
                  ? `${failed} Choose a city from the menu at the top instead.`
                  : "To list the nearest first. Your location stays on this device."}
              </p>
            </>
          )}
        </div>
      </div>

      {!fromServer && dayQuery.isError ? (
        <p role="status">
          Couldn&apos;t load {dayLabel}&apos;s showtimes.{" "}
          <button type="button" className="underline" onClick={() => void dayQuery.refetch()}>
            Try again
          </button>
        </p>
      ) : null}

      {sorted.length === 0 ? (
        <p>No cinemas are listed {scopeName ? `in ${scopeName}` : ""} yet.</p>
      ) : (
        groups.map((g) => (
          <section key={g.slug} aria-label={g.name ?? undefined} className="flex flex-col gap-2">
            {g.name ? <h2 className="directory-city">{g.name}</h2> : null}
            <ul className="directory-list" aria-busy={list === null && !dayQuery.isError}>
              {g.cinemas.map((c) => {
                const n = counts.get(c.id) ?? 0;
                const km = "distanceKm" in c ? (c.distanceKm as number) : null;
                const city = cityNameOf(c.city) ?? "";
                const Name = g.name ? "h3" : "h2";
                return (
                  <li key={c.id}>
                    <Ticket
                      id={c.id}
                      href={dateHref(c.id)}
                      chain={c.chain}
                      heading={Name}
                      name={c.name}
                      place={`${areaLabel(c.address, city)}${scopeSlug === null && gps ? ` · ${city}` : ""}`}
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

/**
 * One cinema as a ticket. The look is `.ticket*` in globals.css: `.ticket-shape` is the card (its
 * border, fill and the two notches cut into it), the main part and the stub sit on top of it.
 * A screen reader gets one sentence for the count ("2 movies · today"); the large numeral and its
 * label beside it are the same thing drawn for the eye. `movies` is null while the day's list
 * has not loaded, and then the stub shows only the action.
 */
function Ticket({
  id,
  href,
  chain,
  heading: Heading,
  name,
  place,
  km,
  movies,
  dayLabel,
}: {
  id: string;
  href: string;
  chain: string;
  heading: "h2" | "h3";
  name: string;
  place: string;
  km: number | null;
  movies: number | null;
  dayLabel: string;
}) {
  const logo = chainLogo(chain);
  const size = logo ? logoDrawSize(logo) : null;
  return (
    <CinemaFlight id={id} part="body">
      <Link href={href} className="ticket">
        <CinemaFlight id={id} part="surface">
          <span className="ticket-shape" aria-hidden="true" />
        </CinemaFlight>
        <span className="ticket-main">
          <span className="ticket-logo">
            {logo && size ? (
              // The chain's logo (lib/chainLogos.ts): decorative, the name says the chain. It and the
              // name fly into the cinema page's header (CinemaFlight.tsx).
              <CinemaFlight id={id} part="logo">
                {/* eslint-disable-next-line @next/next/no-img-element -- a small static file, no next/image */}
                <img
                  src={logo.src}
                  width={size.width}
                  height={size.height}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              </CinemaFlight>
            ) : (
              <svg
                width="34"
                height="34"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M10 6h4M10 10h4M10 14h4M10 18h4" />
              </svg>
            )}
          </span>
          <CinemaFlight id={id} part="name">
            <Heading className="ticket-name">{name}</Heading>
          </CinemaFlight>
          <span className="ticket-place">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <span>{place}</span>
          </span>
          {km !== null ? <DistanceLabel km={km} /> : null}
        </span>
        <span className="ticket-stub">
          {movies === null ? null : (
            <span className="ticket-count">
              <span className="sr-only">
                {movies === 0
                  ? `No shows listed · ${dayLabel}`
                  : `${movies === 1 ? "1 movie" : `${movies} movies`} · ${dayLabel}`}
              </span>
              <span
                className="ticket-num"
                data-none={movies === 0 ? "" : undefined}
                aria-hidden="true"
              >
                {movies === 0 ? "–" : movies}
              </span>
              <span className="ticket-label" aria-hidden="true">
                {movies === 0 ? "no shows listed" : movies === 1 ? "movie" : "movies"} {dayLabel}
              </span>
            </span>
          )}
          <span className="ticket-go">
            View showtimes
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </span>
        </span>
      </Link>
    </CinemaFlight>
  );
}
