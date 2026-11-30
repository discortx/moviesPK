import type { LatLng } from "./types";

/**
 * "Directions" link (plan P3-08): OpenStreetMap centred on the cinema with a marker, zoom 17.
 * Coordinates are the cinema's (public data), never the user's.
 */
export function directionsUrl({ lat, lng }: LatLng): string {
  const la = Number(lat.toFixed(6));
  const lo = Number(lng.toFixed(6));
  return `https://www.openstreetmap.org/?mlat=${la}&mlon=${lo}#map=17/${la}/${lo}`;
}
