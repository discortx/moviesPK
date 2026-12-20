import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CityView } from "../../components/CityView";
import { CITIES } from "../../lib/cities";

/**
 * City landing (plan §9.3): ISR 300 s; only the slugs of the bundled city list exist
 * (`generateStaticParams` + `dynamicParams = false`), so any other single-segment path is
 * the custom 404. Static folders (about, cinemas, privacy, status, search) always take
 * priority over this dynamic segment.
 */
export const revalidate = 300;
export const dynamicParams = false;

export function generateStaticParams(): { city: string }[] {
  return CITIES.map((c) => ({ city: c.slug }));
}

const findCity = (slug: string) => CITIES.find((c) => c.slug === slug);

export async function generateMetadata({ params }: PageProps<"/[city]">): Promise<Metadata> {
  const city = findCity((await params).city);
  if (!city) return {};
  return {
    title: `Movies in ${city.name} Today · Cinema Showtimes`,
    description: `Movies playing today at every cinema in ${city.name}, with showtimes and timings for the next two weeks.`,
    alternates: { canonical: `/${city.slug}` },
    openGraph: { title: `Movies in ${city.name} Today · Cinema Showtimes`, url: `/${city.slug}` },
  };
}

export default async function CityPage({ params }: PageProps<"/[city]">) {
  const city = findCity((await params).city);
  if (!city) notFound();
  return <CityView city={city} heading={`Now showing in ${city.name}`} />;
}
