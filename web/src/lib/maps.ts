import type { Cinema } from "./types";

/**
 * "Directions" link (plan P3-08): Google Maps directions to the cinema (Maps URLs, no API key).
 * The destination is the cinema's name and address, so Google Maps routes to its own listing
 * for the cinema (the entrance it knows) rather than to our stored pin, which can be off.
 * The start is left to Google Maps (the user's own location there; the app opens on phones).
 * Only the cinema's public details are sent, never anything about the user.
 */
export function directionsUrl({ name, address }: Pick<Cinema, "name" | "address">): string {
  const params = new URLSearchParams({ api: "1", destination: `${name}, ${address}` });
  return `https://www.google.com/maps/dir/?${params}`;
}
