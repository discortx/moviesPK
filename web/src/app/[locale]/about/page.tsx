import type { Metadata } from "next";
import { localeOf } from "../../../lib/locale";
import { alternatesOf } from "../../../lib/seo";
import { messagesOf, pagesOf } from "../../../messages";
import { fill, rich } from "../../../messages/format";
import { Link } from "../../../components/LocaleLink";
import { TMDB_NOTICE } from "../../../components/SiteFooter";
import { PageHeader } from "../../../components/PageHeader";
import { TmdbLogo } from "../../../components/TmdbLogo";
import { serverGetOrNull } from "../../../lib/api";
import { CITIES } from "../../../lib/cities";
import { CONTACT_EMAIL, MAIN_ID, SEATS_ENABLED, SITE_NAME } from "../../../lib/site";
import type { Cinema } from "../../../lib/types";
import { WADI_SITES } from "../../../lib/wadi";

/**
 * `/about` (design.md §E.8 and §0.6, M24; plan §9.3, OD8 "contact and data removal"): ISR
 * 3600 s, for the list of cities and cinemas covered (without it, the rest of the page still
 * renders). The page ends with "More from Wadi" (rulebook GR-UI-8): nothing goes below it.
 */
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/about">): Promise<Metadata> {
  const locale = localeOf(await params);
  const t = pagesOf(locale);
  return {
    // absolute: the layout template would add " · ${SITE_NAME}" again after the name.
    title: { absolute: fill(t.about.title, { site: SITE_NAME }) },
    description: fill(t.about.description, { site: SITE_NAME }),
    alternates: alternatesOf(locale, "/about"),
  };
}

export default async function AboutPage({ params }: PageProps<"/[locale]/about">) {
  const locale = localeOf(await params);
  const t = pagesOf(locale).about;
  const msg = messagesOf(locale);
  const cinemas = (await serverGetOrNull<Cinema[]>("cinemas", revalidate))?.data ?? null;
  const covered = CITIES.map((city) => ({
    city,
    cinemas: (cinemas ?? []).filter((c) => c.city === city.slug),
  })).filter((g) => g.cinemas.length > 0);
  return (
    <main id={MAIN_ID} tabIndex={-1} className="page-shell">
      <PageHeader
        label={t.label}
        title={fill(t.title, { site: SITE_NAME })}
        lead={fill(t.lead, { site: SITE_NAME })}
      />

      <div className="prose-grid">
        <section className="prose-section">
          <h2>{t.why.title}</h2>
          <p>{t.why.one}</p>
          <p>{fill(t.why.two, { site: SITE_NAME })}</p>
        </section>

        <section className="prose-section">
          <h2>{t.how.title}</h2>
          <ol className="about-steps">
            {t.how.steps.map((s) => (
              <li key={s.name}>
                <strong>{s.name}</strong>
                <span>{s.text}</span>
              </li>
            ))}
          </ol>
        </section>

        {covered.length > 0 ? (
          <section className="prose-section prose-wide" aria-labelledby="covered">
            <h2 id="covered">{t.covered}</h2>
            <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
              {covered.map(({ city, cinemas: list }) => (
                <li key={city.slug} className="flex flex-col gap-1">
                  <Link href={`/${city.slug}`} className="font-semibold text-foreground">
                    {msg.cities[city.slug] ?? city.name}
                  </Link>
                  {/* The space is inside the links: 28px targets (WCAG 2.5.8 asks for 24). */}
                  <ul className="flex flex-col text-sm text-muted">
                    {list.map((c) => (
                      <li key={c.id}>
                        <Link href={`/cinemas/${c.id}`} className="inline-block py-1 text-muted">
                          <bdi>{c.name}</bdi>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="prose-section">
          <h2>{t.source.title}</h2>
          <ul className="flex list-disc flex-col gap-1 ps-5">
            <li>{rich(t.source.read, { robots: <code>robots.txt</code> })}</li>
            <li>{t.source.change}</li>
            {SEATS_ENABLED ? <li>{t.source.seats}</li> : null}
            <li>
              {rich(t.source.fresh, { link: <Link href="/status">{t.source.freshLink}</Link> })}
            </li>
          </ul>
        </section>

        <section className="prose-section">
          <h2>{t.info.title}</h2>
          <p>
            {rich(t.info.text, {
              link: (
                <a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer">
                  <bdi>{t.info.link}</bdi>
                </a>
              ),
            })}{" "}
            {/* TMDB asks for this sentence as it is, so it stays in English on Urdu pages. */}
            <bdi lang="en">{TMDB_NOTICE}</bdi>
          </p>
          <TmdbLogo idSuffix="about" className="h-5 w-auto self-start" />
        </section>

        <section className="prose-section prose-wide">
          <h2>{t.faq.title}</h2>
          <dl className="about-faq">
            {t.faq.items.map((f) => (
              <div key={f.q}>
                <dt>{f.q}</dt>
                <dd>{rich(f.a, { below: <a href="#contact">{t.faq.below}</a> })}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="prose-section" id="contact">
          <h2>{t.contact.title}</h2>
          <p>
            {rich(t.contact.text, {
              email: (
                <a href={`mailto:${CONTACT_EMAIL}`}>
                  <bdi>{CONTACT_EMAIL}</bdi>
                </a>
              ),
            })}
          </p>
          <p>
            {rich(t.contact.links, {
              privacy: <Link href="/privacy">{t.contact.privacy}</Link>,
              terms: <Link href="/terms">{t.contact.terms}</Link>,
            })}
          </p>
        </section>

        <section className="prose-section">
          <h2>{t.part.title}</h2>
          <p>{fill(t.part.text, { site: SITE_NAME })}</p>
        </section>

        <section className="prose-section prose-wide" aria-labelledby="more-from-wadi">
          <h2 id="more-from-wadi">{t.more.title}</h2>
          <ul className="wadi-sites">
            {WADI_SITES.map((site) => (
              <li key={site.url}>
                <a href={site.url} translate="no">
                  <bdi>{site.name}</bdi>
                </a>
                <p>{t.more.sites[site.key]}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
