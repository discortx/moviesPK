import Link from "next/link";
import { findCity } from "@/lib/cities";
import type { Cinema } from "@/lib/types";
import { ChainLogo } from "./ChainLogo";

/** `distance` is in kilometres, and only known after the visitor shares their location. */
export function CinemaCard({ cinema, distance }: { cinema: Cinema; distance?: number }) {
  return (
    <li className="cinema-card">
      <ChainLogo chain={cinema.chain} />
      <div>
        <h3>
          <Link href={`/cinemas/${cinema.id}`}>{cinema.name}</Link>
        </h3>
        <p>{findCity(cinema.city)?.name}</p>
        {distance !== undefined && <p>About {distance.toFixed(1)} km away</p>}
      </div>
    </li>
  );
}
