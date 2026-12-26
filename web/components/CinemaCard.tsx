import Link from "next/link";
import { findCity } from "@/lib/cities";
import type { Cinema } from "@/lib/types";
import { ChainLogo } from "./ChainLogo";

interface Props {
  cinema: Cinema;
  /** How many movies the cinema shows on the day of the page. */
  movieCount?: number;
  /** In kilometres. Known only after the visitor shares their location. */
  distance?: number;
}

/** A cinema that looks like a ticket: a dark part, a dashed line and a light part. */
export function CinemaCard({ cinema, movieCount, distance }: Props) {
  return (
    <li>
      <Link href={`/cinemas/${cinema.id}`} className="ticket cinema-card">
        <div className="ticket-dark">
          <ChainLogo chain={cinema.chain} />
          <h3>{cinema.name}</h3>
          <p>{findCity(cinema.city)?.name}</p>
          {distance !== undefined && <p>About {distance.toFixed(1)} km away</p>}
        </div>
        <div className="ticket-light">
          {movieCount !== undefined && (
            <p>
              <strong>{movieCount}</strong>
              {movieCount === 1 ? "movie" : "movies"}
            </p>
          )}
          <p className="cinema-card-link">
            Showtimes <span aria-hidden="true">→</span>
          </p>
        </div>
      </Link>
    </li>
  );
}
