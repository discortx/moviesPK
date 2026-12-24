"use client";

import { ViewTransition, useSyncExternalStore, type ReactNode } from "react";
import { flies, subscribeFlies } from "./cardMotion";
import { posterTransitionName } from "../features/movies/facts";

/**
 * A card's poster frame, named `movie-poster-{slug}` (shared with the movie page's poster, so
 * the move between them flies; globals.css) only on the card last clicked for that movie: a
 * movie can have several cards on a page, and the poster leaves from and comes back to the
 * one the reader used (cardMotion.ts). The boundary stays when the name comes or goes, so the
 * poster is never remounted.
 */
export function FlightPoster({
  slug,
  place,
  children,
}: {
  slug: string;
  place: string;
  children: ReactNode;
}) {
  const named = useSyncExternalStore(
    subscribeFlies,
    () => flies(slug, place),
    () => false,
  );
  return (
    <ViewTransition
      name={named ? posterTransitionName(slug) : undefined}
      share="poster-flight"
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
