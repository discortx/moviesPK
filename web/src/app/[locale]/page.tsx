import type { Metadata } from "next";
import { localeOf } from "../../lib/locale";
import { alternatesOf } from "../../lib/seo";
import { messagesOf, pagesOf } from "../../messages";
import { fill } from "../../messages/format";
import { CityView } from "../../components/CityView";
import { SITE_NAME } from "../../lib/site";

/**
 * Home (plan §9.3): ISR 300 s. "All cities" (owner decision, PR 2c): what is showing today at
 * every cinema the site lists, with each cinema's city. Choosing a city, or "Use my
 * location", goes to that city's page.
 */
export const revalidate = 300;

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const locale = localeOf(await params);
  const t = pagesOf(locale);
  return {
    title: { absolute: fill(t.home.title, { site: SITE_NAME }) },
    description: t.home.description,
    alternates: alternatesOf(locale, "/"),
  };
}

export default async function Home({ params }: PageProps<"/[locale]">) {
  const locale = localeOf(await params);
  return <CityView city={null} heading={messagesOf(locale).home.now} locale={locale} />;
}
