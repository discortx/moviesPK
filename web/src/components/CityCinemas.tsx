"use client";

import Link from "next/link";
import { useState } from "react";
import { formatDistance, sortByDistance } from "../features/location/distance";
import { useLocation } from "../features/location/useLocation";
import { directionsUrl } from "../lib/maps";
import type { Cinema, MovieListItem } from "../lib/types";
import { StaleNote } from "./StaleNote";

/**
 * The city's cinemas (ui.md §3.8), where the nav's Cinemas tab points (`#cinemas`). Each card:
 * name, area, how many movies it shows on the chosen day (from the list's `cinemaIds`), a
 * stale note when needed and Directions. "Sort by distance" asks for the location only when
 * tapped.
 */

/** The first part of the address ("Packages Mall"), else the city name. */
export function areaLabel(address: string, cityName: string): string {
  const i = address.indexOf(",");
  const first = (i < 0 ? "" : address.slice(0, i)).trim();
  return first || cityName;
}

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
  cityName: string;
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
          Cinemas in {cityName}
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
        <p>No cinemas are listed in {cityName} yet.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sorted.map((c) => {
            const n = counts.get(c.id) ?? 0;
            const km = "distanceKm" in c && typeof c.distanceKm === "number" ? c.distanceKm : null;
            return (
              <li
                key={c.id}
                className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4"
              >
                <h3 className="font-semibold leading-snug">
                  <Link href={`/cinemas/${c.id}`} className="text-foreground">
                    {c.name}
                  </Link>
                </h3>
                <p className="text-sm text-muted">
                  {areaLabel(c.address, cityName)}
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
                  <span className="sr-only"> to {c.name} (OpenStreetMap, opens in new tab)</span>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
