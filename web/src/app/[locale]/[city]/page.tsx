import type { Metadata } from "next";
import { localeOf, localPath } from "../../../lib/locale";
import { alternatesOf } from "../../../lib/seo";
import { messagesOf, pagesOf } from "../../../messages";
import { fill } from "../../../messages/format";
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
  const { city: slug, ...rest } = await params;
  const city = findCity(slug);
  if (!city) return {};
  const locale = localeOf(rest);
  const t = pagesOf(locale).city;
  const name = { city: messagesOf(locale).cities[city.slug] ?? city.name };
  const title = fill(t.title, name);
  const url = localPath(locale, `/${city.slug}`);
  return {
    title,
    description: fill(t.description, name),
    alternates: alternatesOf(locale, `/${city.slug}`),
    openGraph: { title, url },
  };
}

export default async function CityPage({ params }: PageProps<"/[locale]/[city]">) {
  const { city: slug, ...rest } = await params;
  const city = findCity(slug);
  if (!city) notFound();
  const locale = localeOf(rest);
  const msg = messagesOf(locale);
  const heading = fill(msg.home.nowIn, { city: msg.cities[city.slug] ?? city.name });
  return <CityView city={city} heading={heading} locale={locale} />;
}
