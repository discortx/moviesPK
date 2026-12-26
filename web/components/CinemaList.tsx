"use client";

import { useState } from "react";
import { distanceKm, type Point } from "@/lib/distance";
import type { Cinema } from "@/lib/types";
import { CinemaCard } from "./CinemaCard";
import { NearMeButton } from "./NearMeButton";

/** The list of cinemas. After "Use my location" the nearest cinema comes first. */
export function CinemaList({ cinemas }: { cinemas: Cinema[] }) {
  const [place, setPlace] = useState<Point | null>(null);

  const items = cinemas.map((cinema) => ({
    cinema,
    distance: place ? distanceKm(place, cinema.location) : undefined,
  }));
  if (place) items.sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));

  return (
    <>
      <NearMeButton onFound={setPlace} />
      <ul className="cinema-grid">
        {items.map(({ cinema, distance }) => (
          <CinemaCard key={cinema.id} cinema={cinema} distance={distance} />
        ))}
      </ul>
    </>
  );
}
