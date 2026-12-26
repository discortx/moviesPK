import { distanceKm, type Point } from "./distance";

export interface City {
  slug: string;
  name: string;
  center: Point;
}

// The cities on the site. The API has the same list in api/src/cities.ts.
export const CITIES: City[] = [
  { slug: "lahore", name: "Lahore", center: { lat: 31.5204, lng: 74.3587 } },
  { slug: "karachi", name: "Karachi", center: { lat: 24.8607, lng: 67.0011 } },
  { slug: "islamabad", name: "Islamabad", center: { lat: 33.6844, lng: 73.0479 } },
  { slug: "rawalpindi", name: "Rawalpindi", center: { lat: 33.5651, lng: 73.0169 } },
  { slug: "faisalabad", name: "Faisalabad", center: { lat: 31.4504, lng: 73.0791 } },
  { slug: "multan", name: "Multan", center: { lat: 30.1575, lng: 71.5249 } },
  { slug: "hyderabad", name: "Hyderabad", center: { lat: 25.396, lng: 68.3578 } },
  { slug: "sialkot", name: "Sialkot", center: { lat: 32.4945, lng: 74.5229 } },
  { slug: "gujrat", name: "Gujrat", center: { lat: 32.5731, lng: 74.0789 } },
  { slug: "sargodha", name: "Sargodha", center: { lat: 32.0836, lng: 72.6711 } },
  { slug: "gujranwala", name: "Gujranwala", center: { lat: 32.1617, lng: 74.1883 } },
];

export function findCity(slug: string | undefined): City | undefined {
  return CITIES.find((city) => city.slug === slug);
}

export function findNearestCity(place: Point): City {
  return CITIES.reduce((nearest, city) =>
    distanceKm(place, city.center) < distanceKm(place, nearest.center) ? city : nearest,
  );
}
