import Link from "next/link";
import { DISTANCE_LABEL, formatDistance } from "../features/location/distance";
import { areaLabel } from "../lib/area";
import { cityNameOf } from "../lib/cities";
import { bookingSiteName } from "../lib/booking";
import { directionsUrl } from "../lib/maps";
import type { Cinema, Showtime } from "../lib/types";
import { SeatLine } from "./SeatLine";
import { ShowtimeChip } from "./ShowtimeChip";
import { StaleNote } from "./StaleNote";

/**
 * Showtimes grouped by cinema (plan P3-07; ui.md §4.1). Each group header: the cinema's name,
 * its area and, when the user's location is known, its approximate straight-line distance;
 * "Directions"; one seat line for the cinema (§4.2); and a note when its showtimes are more
 * than 6 hours old (§5.5).
 */
export interface CinemaShows {
  cinema: Cinema;
  showtimes: Showtime[];
  distanceKm?: number;
}

export function CinemaShowtimeList({
  groups,
  cityName,
  level = 3,
}: {
  groups: readonly CinemaShows[];
  /** The city shown; each cinema's own city is used when it has one. */
  cityName: string;
  /** The cinema headings' level: 4 when the list sits under a city heading. */
  level?: 3 | 4;
}) {
  const Name = level === 4 ? "h4" : "h3";
  return (
    <ul className="flex flex-col gap-4">
      {groups.map(({ cinema, showtimes, distanceKm }) => (
        <li
          key={cinema.id}
          className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4 sm:p-5"
        >
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <Name className="text-lg font-semibold">
                <Link href={`/cinemas/${cinema.id}`}>{cinema.name}</Link>
              </Name>
              <a
                href={directionsUrl(cinema.location)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm"
              >
                Directions
              </a>
            </div>
            <p className="text-sm text-muted">
              {areaLabel(cinema.address, cityNameOf(cinema.city) ?? cityName)}
              {distanceKm !== undefined ? (
                <span title={DISTANCE_LABEL}>, {formatDistance(distanceKm)} away</span>
              ) : null}
            </p>
            <SeatLine seatsEnabled={cinema.seatsEnabled} showtimes={showtimes} />
            <StaleNote lastScrapedAt={cinema.lastScrapedAt} />
          </div>
          <ul className="flex flex-wrap gap-2" aria-label={`Showtimes at ${cinema.name}`}>
            {showtimes.map((show) => (
              <ShowtimeChip key={show.id} show={show} bookOn={bookingSiteName(cinema)} />
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
