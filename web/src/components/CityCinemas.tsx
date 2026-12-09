"use client";

import Link from "next/link";
import { useState } from "react";
import { formatDistance, sortByDistance } from "../features/location/distance";
import { useLocation } from "../features/location/useLocation";
import { areaLabel } from "../lib/area";
import { CITIES, cityNameOf } from "../lib/cities";
import { directionsUrl } from "../lib/maps";
import type { Cinema, MovieListItem } from "../lib/types";
import { StaleNote } from "./StaleNote";

/**
 * The city's cinemas (ui.md §3.8), where the nav's Cinemas tab points (`#cinemas`). Each card:
 * name, area, how many movies it shows on the chosen day (from the list's `cinemaIds`), a
 * stale note when needed and Directions. "Sort by distance" asks for the location only when
 * tapped. On "All cities" (`cityName` null) the cinemas are grouped by city, A–Z within each,
 * until they are sorted by distance.
 */

export function CityCinemas({
  cinemas,
  movies,
  cityName,
  when,
  renderedAt,
}: {
  cinemas: readonly Cinema[];
  /** The chosen day's list, or null while it loads or when it failed. */
  movies: readonly MovieListItem[] | null;
  /** The city's name, or null for all cities. */
  cityName: string | null;
  /** "today", "tomorrow" or "on Sat 12". */
  when: string;
  /** The server's clock at render, so stale notes are in the page HTML. */
  renderedAt?: number;
}) {
  const loc = useLocation();
  const [byDistance, setByDistance] = useState(false);
  const counts = new Map<string, number>();
  for (const m of movies ?? [])
    for (const id of m.cinemaIds) counts.set(id, (counts.get(id) ?? 0) + 1);

  const sorted =
    byDistance && loc.point
      ? sortByDistance(cinemas, loc.point)
      : [...cinemas].sort((a, b) => a.name.localeCompare(b.name));
  const locating = byDistance && loc.status === "locating";
  const failed =
    byDistance &&
    (loc.status === "denied" || loc.status === "timeout" || loc.status === "unavailable");

  return (
    <section id="cinemas" aria-labelledby="cinemas-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="cinemas-heading" className="text-xl font-semibold">
          {cityName ? `Cinemas in ${cityName}` : "All cinemas"}
        </h2>
        {cinemas.length > 1 ? (
          <button
            type="button"
            aria-pressed={byDistance && loc.point !== null}
            onClick={() => {
              setByDistance(true);
              if (!loc.point) loc.requestLocation();
            }}
            className="min-h-11 rounded-full border border-control px-4 text-sm font-medium hover:bg-foreground/5 active:scale-[0.98]"
          >
            Sort by distance
          </button>
        ) : null}
      </div>
      <p role="status" aria-live="polite" className="text-sm text-muted empty:hidden">
        {locating
          ? "Finding your location…"
          : failed
            ? "Your location is not available, so cinemas stay in A–Z order."
            : ""}
      </p>
      {cinemas.length === 0 ? (
        <p>No cinemas are listed{cityName ? ` in ${cityName}` : ""} yet.</p>
      ) : (
        groupsOf(sorted, cityName === null && !(byDistance && loc.point)).map((g) => (
          <div key={g.slug} className="flex flex-col gap-3">
            {g.name ? <h3 className="text-lg font-semibold">{g.name}</h3> : null}
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {g.cinemas.map((c) => {
                const n = counts.get(c.id) ?? 0;
                const km =
                  "distanceKm" in c && typeof c.distanceKm === "number" ? c.distanceKm : null;
                const Name = g.name ? "h4" : "h3";
                return (
                  <li
                    key={c.id}
                    className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4"
                  >
                    <Name className="font-semibold leading-snug">
                      <Link href={`/cinemas/${c.id}`} className="text-foreground">
                        {c.name}
                      </Link>
                    </Name>
                    <p className="text-sm text-muted">
                      {areaLabel(c.address, cityNameOf(c.city) ?? cityName ?? "")}
                      {km !== null ? <span>, {formatDistance(km)} away</span> : null}
                    </p>
                    {movies ? (
                      <p className="text-sm">
                        {n === 0
                          ? `No shows listed ${when}`
                          : `Showing ${n === 1 ? "1 movie" : `${n} movies`} ${when}`}
                      </p>
                    ) : null}
                    <StaleNote lastScrapedAt={c.lastScrapedAt} renderedAt={renderedAt} />
                    <a
                      href={directionsUrl(c.location)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-auto self-start text-sm"
                    >
                      Directions
                      <span className="sr-only">
                        {" "}
                        to {c.name} (OpenStreetMap, opens in new tab)
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}

/**
 * The cinemas in one list (`byCity` false), or one group per city in the bundled order
 * (Lahore, Karachi, ...), each named.
 */
function groupsOf<T extends Cinema>(
  cinemas: readonly T[],
  byCity: boolean,
): { slug: string; name: string | null; cinemas: T[] }[] {
  if (!byCity) return [{ slug: "all", name: null, cinemas: [...cinemas] }];
  return CITIES.map((city) => ({
    slug: city.slug,
    name: city.name,
    cinemas: cinemas.filter((c) => c.city === city.slug),
  })).filter((g) => g.cinemas.length > 0);
}
