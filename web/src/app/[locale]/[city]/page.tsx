import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CityView } from "../../../components/CityView";
import { CITIES } from "../../../lib/cities";

/**
 * City landing (plan §9.3): ISR 300 s; only the slugs of the bundled city list exist
 * (`generateStaticParams`); the rewrites (lib/locale.ts) send any other single-segment path to
 * the custom 404, and here only a city typed in capitals can still be one. Static folders
 * (about, cinemas, privacy, status, search) always take priority over this dynamic segment.
 */
export const revalidate = 300;

export function generateStaticParams(): { city: string }[] {
  return CITIES.map((c) => ({ city: c.slug }));
}

const findCity = (slug: string) => CITIES.find((c) => c.slug === slug);

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/[city]">): Promise<Metadata> {
  const city = findCity((await params).city);
  if (!city) return {};
  return {
    title: `Movies in ${city.name} Today · Cinema Showtimes`,
    description: `Movies playing today at every cinema in ${city.name}, with showtimes and timings for the next two weeks.`,
    alternates: { canonical: `/${city.slug}` },
    openGraph: { title: `Movies in ${city.name} Today · Cinema Showtimes`, url: `/${city.slug}` },
  };
}

export default async function CityPage({ params }: PageProps<"/[locale]/[city]">) {
  const city = findCity((await params).city);
  if (!city) notFound();
  return <CityView city={city} heading={`Now showing in ${city.name}`} />;
}
