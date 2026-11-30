import Link from "next/link";
import { DISTANCE_LABEL, formatDistance } from "../features/location/distance";
import type { Cinema, Showtime } from "../lib/types";
import { ShowtimeChip } from "./ShowtimeChip";

/**
 * Showtimes grouped by cinema (plan P3-07). Each cinema shows its approximate straight-line
 * distance when the user's location is known, and "Seat status not available" when it has
 * no seat data (seat-less cinemas never show badges).
 */
export interface CinemaShows {
  cinema: Cinema;
  showtimes: Showtime[];
  distanceKm?: number;
}

export function CinemaShowtimeList({ groups }: { groups: readonly CinemaShows[] }) {
  return (
    <ul className="flex flex-col gap-4">
      {groups.map(({ cinema, showtimes, distanceKm }) => (
        <li
          key={cinema.id}
          className="flex flex-col gap-3 rounded-md border border-border bg-surface p-4"
        >
          <div className="flex flex-col gap-1">
            <h3 className="text-lg font-semibold">
              <Link href={`/cinemas/${cinema.id}`}>{cinema.name}</Link>
            </h3>
            <p className="text-sm text-muted">
              {cinema.address}
              {distanceKm !== undefined ? (
                <>
                  {" · "}
                  <span>{formatDistance(distanceKm)}</span>{" "}
                  <span className="text-xs">({DISTANCE_LABEL})</span>
                </>
              ) : null}
            </p>
            {!cinema.seatsEnabled ? (
              <p className="text-sm text-muted">Seat status not available</p>
            ) : null}
          </div>
          <ul className="flex flex-wrap gap-2" aria-label={`Showtimes at ${cinema.name}`}>
            {showtimes.map((show) => (
              <ShowtimeChip key={show.id} show={show} />
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
