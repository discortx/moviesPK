/**
 * Client-side distance (plan §9.3 "Location flow"). Cinema `location` and city `center` are
 * `{lat, lng}` from the API (§9.1). Distances are straight-line (haversine) and labelled
 * "approx. straight-line distance": travel distance is not known.
 */

import type { Messages } from "../../messages/en";
import { fill } from "../../messages/format";
import type { City, LatLng } from "../../lib/types";

const EARTH_RADIUS_KM = 6371.0088; // mean Earth radius

const rad = (deg: number): number => (deg * Math.PI) / 180;

/** Great-circle distance in km. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The city whose center is nearest to `point` (the "data city" for the user). */
export function nearestCity(point: LatLng, cities: readonly City[]): City | null {
  let best: City | null = null;
  let bestKm = Infinity;
  for (const city of cities) {
    const km = haversineKm(point, city.center);
    if (km < bestKm) {
      best = city;
      bestKm = km;
    }
  }
  return best;
}

/** Items with a `location`, nearest first, each with `distanceKm` (stable for ties). */
export function sortByDistance<T extends { location: LatLng }>(
  items: readonly T[],
  point: LatLng,
): (T & { distanceKm: number })[] {
  return items
    .map((item, index) => ({ item, index, km: haversineKm(point, item.location) }))
    .sort((a, b) => a.km - b.km || a.index - b.index)
    .map(({ item, km }) => ({ ...item, distanceKm: km }));
}

/** "1.2 km", "12 km", "350 m" (one decimal under 10 km). */
export function formatDistance(km: number, msg: Messages): string {
  if (km < 1) return fill(msg.distance.m, { n: Math.max(50, Math.round((km * 1000) / 50) * 50) });
  return fill(msg.distance.km, { n: km < 10 ? km.toFixed(1) : Math.round(km) });
}
