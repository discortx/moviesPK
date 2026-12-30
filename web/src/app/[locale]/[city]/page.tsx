import type { Metadata } from "next";
import { localeOf, localPath, type Locale } from "../../../lib/locale";
import { alternatesOf, metaDescription } from "../../../lib/seo";
import { messagesOf, pagesOf } from "../../../messages";
import { fill, plural } from "../../../messages/format";
import { notFound } from "next/navigation";
import { CityView } from "../../../components/CityView";
import { cityDay } from "../../../features/movies/cityDay";
import { topCinemas } from "../../../features/movies/rows";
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

/** A search result shows about this much. */
const DESCRIPTION_MAX = 160;

/** The page's day at its cinemas, as many by name as fit; the plain line when they are unknown. */
async function describe(slug: string, locale: Locale, city: string): Promise<string> {
  const msg = messagesOf(locale);
  const t = pagesOf(locale).city;
  const { movies, cinemas, rolled } = await cityDay(slug);
  const names = topCinemas(cinemas?.data ?? [], movies).map((c) => c.cinema.name);
  const playing = new Set((movies ?? []).flatMap((m) => m.cinemaIds));
  const open = (cinemas?.data ?? []).filter((c) => playing.has(c.id)).length;
  const when = rolled ? msg.when.tomorrow : msg.when.today;
  for (let k = names.length; k > 0; k--) {
    const values = { city, when, cinemas: names.slice(0, k).join(msg.listComma) };
    const text = open > k ? plural(t.namedMore, open - k, values) : fill(t.named, values);
    if (text.length <= DESCRIPTION_MAX || k === 1) return metaDescription(text, DESCRIPTION_MAX);
  }
  return fill(t.description, { city });
}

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
    description: await describe(city.slug, locale, name.city),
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
