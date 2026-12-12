import type { Metadata } from "next";
import { CityView } from "../components/CityView";
import { SITE_NAME } from "../lib/site";

/**
 * Home (plan §9.3): ISR 300 s. "All cities" (owner decision, PR 2c): what is showing today at
 * every cinema the site lists, with each cinema's city. Choosing a city, or "Use my
 * location", goes to that city's page.
 */
export const revalidate = 300;

export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME} · Showtimes at cinemas in Pakistan` },
  description:
    "What is showing today at cinemas in Lahore, Karachi, Islamabad and more, with showtimes.",
  alternates: { canonical: "/" },
};

export default async function Home() {
  return <CityView city={null} heading="Now showing in all cities" />;
}
