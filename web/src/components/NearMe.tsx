"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useOpenCityMenu, useRegisterPageScope } from "../features/location/PageScope";
import { sortByDistance } from "../features/location/distance";
import { useLocation } from "../features/location/useLocation";
import { browserGet } from "../lib/api";
import { areaLabel } from "../lib/area";
import { bookingSiteName } from "../lib/booking";
import { directionsUrl } from "../lib/maps";
import { pktDate } from "../lib/time";
import type { Cinema } from "../lib/types";
import { BookingNote } from "./BookingNote";
import { CinemaProgramme } from "./CinemaProgramme";
import type { CinemaShowtimesPayload } from "./CinemaShowtimes";
import { DistanceLabel } from "./DistanceLabel";
import { SeatLine } from "./SeatLine";
import { ListSkeleton, ShowtimesSkeleton } from "./Skeleton";
import { StaleNote } from "./StaleNote";

/**
 * `/near-me` (plan §9.3, P3-08; ui.md §4.5).
 * - Before permission: what the page does and that the location stays on the device, with
 *   "Use my location" and "Choose a city instead". The browser is never asked on load.
 * - After: the nearest cinemas by straight-line distance, each with Directions and a
 *   "Today's showtimes" disclosure that loads that cinema's showtimes only when opened, as
 *   text (no posters on this page).
 * - Denied or failed: a message and the city list.
 * Distances are computed here from the cinema list; no request carries the user's point.
 */
export const NEAREST = 10;

const FAILED: Partial<Record<string, string>> = {
  denied: "Location permission was denied.",
  timeout: "Finding your location took too long.",
  unavailable: "Your location is not available.",
};

const PRIMARY = "btn btn-primary";
const SECONDARY = "btn btn-secondary";

export function NearMe() {
  const { point, source, city, cities, status, restored, requestLocation, forget } = useLocation();
  // A city chosen in the nav measures from its centre, here (design.md §G.2): the nav saves
  // it and this page re-sorts. "Choose a city" opens that same menu; there is no second list.
  useRegisterPageScope(city?.slug ?? null, () => undefined);
  const openCityMenu = useOpenCityMenu();

  const cinemasQuery = useQuery({
    queryKey: ["cinemas"],
    queryFn: () => browserGet<Cinema[]>("cinemas"),
    enabled: point !== null,
    staleTime: 60 * 60 * 1000,
  });

  const nearest = useMemo(
    () =>
      point && cinemasQuery.data
        ? sortByDistance(cinemasQuery.data.data, point).slice(0, NEAREST)
        : [],
    [point, cinemasQuery.data],
  );

  if (!restored) return <ListSkeleton label="Loading…" />;

  const failed = FAILED[status];
  if (point === null) {
    return (
      <div className="panel max-w-3xl">
        <p className="m-0">
          Your location stays on this device: distances are worked out in your browser and never
          sent anywhere.
        </p>
        {failed ? (
          <p role="status" className="font-medium">
            {failed} Choose a city instead.
          </p>
        ) : null}
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className={PRIMARY}
            disabled={status === "locating"}
            onClick={() => requestLocation()}
          >
            {status === "locating" ? "Finding your location…" : "Use my location"}
          </button>
          <button type="button" className={SECONDARY} onClick={openCityMenu}>
            Choose a city
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="panel">
        <p className="m-0 text-muted">
          {source === "gps"
            ? "Nearest first, from your location."
            : `Nearest first, from the centre of ${city?.name ?? "your city"}.`}
        </p>
        <div className="flex flex-wrap gap-3">
          {source === "gps" ? null : (
            <button
              type="button"
              className={SECONDARY}
              disabled={status === "locating"}
              onClick={() => requestLocation()}
            >
              {status === "locating" ? "Finding your location…" : "Use my location"}
            </button>
          )}
          <button type="button" className={SECONDARY} onClick={openCityMenu}>
            Choose a city
          </button>
          {source === "gps" ? (
            <button type="button" className={SECONDARY} onClick={forget}>
              Forget my location
            </button>
          ) : null}
        </div>
        {failed ? (
          <p role="status" className="text-sm">
            {failed} Showing distances from the centre of {city?.name ?? "your city"}.
          </p>
        ) : null}
      </div>

      {cinemasQuery.isPending ? (
        <ListSkeleton label="Finding cinemas…" />
      ) : cinemasQuery.isError ? (
        <p role="status">
          Couldn&apos;t load cinemas.{" "}
          <button type="button" className="underline" onClick={() => void cinemasQuery.refetch()}>
            Try again
          </button>
        </p>
      ) : (
        <>
          <BookingNote />
          <ol className="near-list">
            {nearest.map((cinema) => (
              <NearCinema
                key={cinema.id}
                cinema={cinema}
                cityName={cities.find((c) => c.slug === cinema.city)?.name ?? city?.name ?? ""}
              />
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

function NearCinema({
  cinema,
  cityName,
}: {
  cinema: Cinema & { distanceKm: number };
  cityName: string;
}) {
  const [open, setOpen] = useState(false);
  const today = pktDate();
  const q = useQuery({
    queryKey: ["cinema-showtimes", cinema.id, today],
    queryFn: () =>
      browserGet<CinemaShowtimesPayload>(`cinemas/${cinema.id}/showtimes?date=${today}`),
    enabled: open,
    staleTime: 5 * 60 * 1000,
  });
  const movies = q.data?.data.movies ?? [];
  return (
    <li className="cinema-card">
      <div className="flex items-start justify-between gap-3">
        <h2 className="showtime-card-name">
          <Link href={`/cinemas/${cinema.id}`}>{cinema.name}</Link>
        </h2>
      </div>
      <DistanceLabel km={cinema.distanceKm} />
      <p className="m-0 text-sm text-muted">{areaLabel(cinema.address, cityName)}</p>
      <StaleNote lastScrapedAt={cinema.lastScrapedAt} />
      <a
        href={directionsUrl(cinema.location)}
        target="_blank"
        rel="noopener noreferrer"
        className="showtime-card-link self-start"
      >
        Directions
      </a>
      <details onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary className="near-toggle">Today&apos;s showtimes</summary>
        <div className="flex flex-col gap-3 pt-2">
          {!open ? null : q.isPending ? (
            <ShowtimesSkeleton groups={1} />
          ) : q.isError ? (
            <p role="status">
              Couldn&apos;t load showtimes.{" "}
              <button type="button" className="underline" onClick={() => void q.refetch()}>
                Try again
              </button>
            </p>
          ) : movies.length === 0 ? (
            <p role="status">No more shows today.</p>
          ) : (
            <>
              <SeatLine
                seatsEnabled={cinema.seatsEnabled}
                showtimes={movies.flatMap((m) => m.showtimes)}
              />
              <CinemaProgramme
                groups={movies}
                posterSet="small"
                posters={0}
                headingLevel={3}
                bookOn={bookingSiteName(cinema)}
              />
            </>
          )}
        </div>
      </details>
    </li>
  );
}
