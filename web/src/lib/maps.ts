import type { LatLng } from "./types";

/**
 * "Directions" link (plan P3-08): Google Maps directions to the cinema (Maps URLs, no API key).
 * The start is left to Google Maps (the user's own location there; the app opens on phones).
 * Coordinates are the cinema's (public data), never the user's.
 */
export function directionsUrl({ lat, lng }: LatLng): string {
  const la = Number(lat.toFixed(6));
  const lo = Number(lng.toFixed(6));
  return `https://www.google.com/maps/dir/?api=1&destination=${la},${lo}`;
}
