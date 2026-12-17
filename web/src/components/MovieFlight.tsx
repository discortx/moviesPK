"use client";

import { useLayoutEffect } from "react";
import { movieMounted } from "./posterFlight";

/**
 * The movie page's end of the poster flight (posterFlight.ts): lands a poster flying in from
 * the grid, and notes where the poster is for the flight back. Renders nothing; a layout
 * effect, so the poster is held hidden before the first paint when a flight is landing.
 */
export function MovieFlight({ slug }: { slug: string }) {
  useLayoutEffect(() => movieMounted(slug), [slug]);
  return null;
}
