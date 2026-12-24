import type { Metadata } from "next";
import { localeOf } from "../../../lib/locale";
import { alternatesOf } from "../../../lib/seo";
import { pagesOf } from "../../../messages";
import { fill, rich } from "../../../messages/format";
import { Link } from "../../../components/LocaleLink";
import { PageHeader } from "../../../components/PageHeader";
import { CONTACT_EMAIL, MAIN_ID, SITE_NAME } from "../../../lib/site";
import { WADI_TERMS_URL } from "../../../lib/wadi";

/**
 * `/terms` (design.md §0.6, M25). Static. One set of terms covers every Wadi site (rulebook
 * GR-PV-5), so this page links to it and adds only what is particular to cinema showtimes.
 * It may add to the Wadi terms but never weaken them: change those with the network owner.
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/terms">): Promise<Metadata> {
  const locale = localeOf(await params);
  const t = pagesOf(locale);
  return {
    title: t.terms.title,
    description: fill(t.terms.description, { site: SITE_NAME }),
    alternates: alternatesOf(locale, "/terms"),
  };
}

export default async function TermsPage({ params }: PageProps<"/[locale]/terms">) {
  const t = pagesOf(localeOf(await params)).terms;
  return (
    <main id={MAIN_ID} tabIndex={-1} className="page-shell">
      <PageHeader label={t.label} title={t.title} lead={fill(t.lead, { site: SITE_NAME })} />

      <div className="prose-grid">
        <section className="prose-section">
          <h2>{t.wadi.title}</h2>
          <p>{rich(t.wadi.one, { link: <a href={WADI_TERMS_URL}>{t.wadi.link}</a> })}</p>
          <p>{fill(t.wadi.two, { site: SITE_NAME })}</p>
        </section>

        <section className="prose-section">
          <h2>{t.change.title}</h2>
          <p>{t.change.one}</p>
          <p>{t.change.two}</p>
        </section>

        <section className="prose-section">
          <h2>{t.tickets.title}</h2>
          <p>{t.tickets.text}</p>
        </section>

        <section className="prose-section">
          <h2>{t.names.title}</h2>
          <p>{fill(t.names.one, { site: SITE_NAME })}</p>
          <p>{rich(t.names.two, { link: <Link href="/about">{t.names.link}</Link> })}</p>
        </section>

        <section className="prose-section">
          <h2>{t.fair.title}</h2>
          <p>{t.fair.text}</p>
        </section>

        <section className="prose-section">
          <h2>{t.questions.title}</h2>
          <p>
            {rich(t.questions.text, {
              email: (
                <a href={`mailto:${CONTACT_EMAIL}`}>
                  <bdi>{CONTACT_EMAIL}</bdi>
                </a>
              ),
              link: <Link href="/privacy">{t.questions.link}</Link>,
            })}
          </p>
        </section>
      </div>
    </main>
  );
}
