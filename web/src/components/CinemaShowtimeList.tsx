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
 * Showtimes grouped by cinema (plan P3-07; ui.md §4.1; figma-redesign-plan.md, PR 4): one card
 * per cinema, its details on the left and its time chips on the right from 1024px (under them
 * on narrower screens). The details: the cinema's name, its area and, when the user's location
 * is known, its approximate straight-line distance; one seat line for the cinema (§4.2); a
 * note when its showtimes are more than 6 hours old (§5.5); and "Directions".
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
    <ul className="flex flex-col gap-3">
      {groups.map(({ cinema, showtimes, distanceKm }) => (
        <li key={cinema.id} className="showtime-card">
          <div className="showtime-card-info">
            <Name className="showtime-card-name">
              <Link href={`/cinemas/${cinema.id}`}>{cinema.name}</Link>
            </Name>
            <p className="text-sm text-muted">
              {areaLabel(cinema.address, cityNameOf(cinema.city) ?? cityName)}
              {distanceKm !== undefined ? (
                <span title={DISTANCE_LABEL}>, {formatDistance(distanceKm)} away</span>
              ) : null}
            </p>
            <SeatLine seatsEnabled={cinema.seatsEnabled} showtimes={showtimes} />
            <StaleNote lastScrapedAt={cinema.lastScrapedAt} />
            <a
              href={directionsUrl(cinema.location)}
              target="_blank"
              rel="noopener noreferrer"
              className="showtime-card-link"
            >
              Directions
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
                <path d="M14 4h6v6M20 4l-9 9M18 13v6H5V6h6" />
              </svg>
            </a>
          </div>
          <ul className="showtime-card-times" aria-label={`Showtimes at ${cinema.name}`}>
            {showtimes.map((show) => (
              <ShowtimeChip key={show.id} show={show} bookOn={bookingSiteName(cinema)} />
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
