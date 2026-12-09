// The bundled city list for the website (plan §9.2, §9.3): `generateStaticParams` of /[city]
// and the city picker, with no API call. Same approach as the API (api/src/lib/cities.ts):
// a TypeScript copy of shared/constants/cities.json (generated from scraper/config/cities.yml
// by scripts/gen_constants.py); web/test/cities.test.ts fails CI if they differ. A city
// change edits cities.yml, cities.json, api/src/lib/cities.ts and this file in one PR.

/** What the site shows when no city is chosen: every city's listings. */
export const ALL_CITIES = "All cities";

/** The `city` query parameter for an API path, or nothing for all cities: `?city=x` / `&city=x`. */
export function cityParam(slug: string | null | undefined, sep: "?" | "&" = "&"): string {
  return slug ? `${sep}city=${slug}` : "";
}

/** `city=x&` to put before `date=` in an API query, or nothing for all cities. */
export function cityAnd(slug: string | null | undefined): string {
  return slug ? `city=${slug}&` : "";
}

/** A movie page's query string: `?city=x&date=d`, each part only when given. */
export function moviePageQuery(city: string | null | undefined, date?: string | null): string {
  const p = new URLSearchParams();
  if (city) p.set("city", city);
  if (date) p.set("date", date);
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** A bundled city's name, from its slug. */
export function cityNameOf(slug: string): string | undefined {
  return CITIES.find((c) => c.slug === slug)?.name;
}

export interface City {
  slug: string;
  name: string;
  center: { lat: number; lng: number };
  defaultRadiusKm: 5 | 10 | 25 | 50;
}

export const CITIES: readonly City[] = [
  { slug: "lahore", name: "Lahore", center: { lat: 31.5204, lng: 74.3587 }, defaultRadiusKm: 25 },
  { slug: "karachi", name: "Karachi", center: { lat: 24.8607, lng: 67.0011 }, defaultRadiusKm: 25 },
  {
    slug: "islamabad",
    name: "Islamabad",
    center: { lat: 33.6844, lng: 73.0479 },
    defaultRadiusKm: 25,
  },
  {
    slug: "rawalpindi",
    name: "Rawalpindi",
    center: { lat: 33.5651, lng: 73.0169 },
    defaultRadiusKm: 25,
  },
  {
    slug: "faisalabad",
    name: "Faisalabad",
    center: { lat: 31.4504, lng: 73.0791 },
    defaultRadiusKm: 25,
  },
  { slug: "multan", name: "Multan", center: { lat: 30.1575, lng: 71.5249 }, defaultRadiusKm: 25 },
  {
    slug: "hyderabad",
    name: "Hyderabad",
    center: { lat: 25.396, lng: 68.3578 },
    defaultRadiusKm: 25,
  },
  { slug: "sialkot", name: "Sialkot", center: { lat: 32.4945, lng: 74.5229 }, defaultRadiusKm: 10 },
  { slug: "gujrat", name: "Gujrat", center: { lat: 32.5731, lng: 74.0789 }, defaultRadiusKm: 10 },
  {
    slug: "sargodha",
    name: "Sargodha",
    center: { lat: 32.0836, lng: 72.6711 },
    defaultRadiusKm: 10,
  },
  {
    slug: "gujranwala",
    name: "Gujranwala",
    center: { lat: 32.1617, lng: 74.1883 },
    defaultRadiusKm: 10,
  },
];
