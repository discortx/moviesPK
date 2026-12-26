"use client";

import { useState } from "react";
import { CITIES } from "@/lib/cities";
import { distanceKm, type Point } from "@/lib/distance";
import type { Cinema } from "@/lib/types";
import { CinemaCard } from "./CinemaCard";
import { NearMeButton } from "./NearMeButton";

interface Props {
  cinemas: Cinema[];
  /** How many movies each cinema shows, by cinema id. */
  movieCounts: Record<string, number>;
}

/** Cinemas grouped by city. After "Use my location" it is one list with the nearest first. */
export function CinemaList({ cinemas, movieCounts }: Props) {
  const [place, setPlace] = useState<Point | null>(null);

  return (
    <>
      <NearMeButton onFound={setPlace} />
      {place ? (
        <NearestCinemas cinemas={cinemas} movieCounts={movieCounts} place={place} />
      ) : (
        <CinemasByCity cinemas={cinemas} movieCounts={movieCounts} />
      )}
    </>
  );
}

function NearestCinemas({ cinemas, movieCounts, place }: Props & { place: Point }) {
  const items = cinemas.map((cinema) => ({
    cinema,
    distance: distanceKm(place, cinema.location),
  }));
  items.sort((a, b) => a.distance - b.distance);

  return (
    <section>
      <h2>Nearest to you</h2>
      <p className="note">Distances are in a straight line.</p>
      <ul className="cinema-grid">
        {items.map(({ cinema, distance }) => (
          <CinemaCard
            key={cinema.id}
            cinema={cinema}
            distance={distance}
            movieCount={movieCounts[cinema.id] ?? 0}
          />
        ))}
      </ul>
    </section>
  );
}

function CinemasByCity({ cinemas, movieCounts }: Props) {
  return CITIES.map((city) => {
    const inCity = cinemas.filter((cinema) => cinema.city === city.slug);
    if (inCity.length === 0) return null;
    return (
      <section key={city.slug}>
        <h2>{city.name}</h2>
        <ul className="cinema-grid">
          {inCity.map((cinema) => (
            <CinemaCard key={cinema.id} cinema={cinema} movieCount={movieCounts[cinema.id] ?? 0} />
          ))}
        </ul>
      </section>
    );
  });
}
