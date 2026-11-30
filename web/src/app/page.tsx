import { CityView } from "../components/CityView";
import { CITIES } from "../lib/cities";
import { DEFAULT_CITY } from "../features/location/LocationProvider";

/**
 * Home (plan §9.3): ISR 300 s. The location prompt and what is showing today in the default
 * city (Lahore). Choosing a city, or "Use my location", goes to that city's page.
 */
export const revalidate = 300;

export default async function Home() {
  const city = CITIES.find((c) => c.slug === DEFAULT_CITY) ?? CITIES[0];
  if (!city) throw new Error("no cities bundled");
  return <CityView city={city} heading={`Movies in Pakistan · Now showing in ${city.name}`} />;
}
