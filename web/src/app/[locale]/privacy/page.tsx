import type { Metadata } from "next";
import { LANGUAGE_COOKIE, localeOf, urduEnabled } from "../../../lib/locale";
import { alternatesOf } from "../../../lib/seo";
import { pagesOf } from "../../../messages";
import { fill, rich } from "../../../messages/format";
import { Link } from "../../../components/LocaleLink";
import { PageHeader } from "../../../components/PageHeader";
import { MAIN_ID, SITE_NAME } from "../../../lib/site";

/**
 * `/privacy` (plan §9.3, P3-11). Static. Every statement here matches what the code does:
 * - features/location: coordinates stay in memory and localStorage; no request carries them
 *   (tests in web/test/location.test.tsx, movie.test.tsx, cinema.test.tsx);
 * - no analytics, no third-party scripts, and no cookie but the language chosen with the switch
 *   (components/LanguageScript.tsx), said only where the switch exists (the only other origin contacted by the
 *   browser is the poster Worker on Cloudflare's workers.dev);
 * - the API logs paths only, never query strings or coordinates (plan §9.2).
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/privacy">): Promise<Metadata> {
  const locale = localeOf(await params);
  const t = pagesOf(locale);
  return {
    title: t.privacy.title,
    description: fill((urduEnabled() ? t.privacy.withSwitch : t.privacy).description, {
      site: SITE_NAME,
    }),
    alternates: alternatesOf(locale, "/privacy"),
  };
}

export default async function PrivacyPage({ params }: PageProps<"/[locale]/privacy">) {
  const t = pagesOf(localeOf(await params)).privacy;
  const said = urduEnabled() ? t.withSwitch : t;
  return (
    <main id={MAIN_ID} tabIndex={-1} className="page-shell">
      <PageHeader label={t.label} title={t.title} lead={fill(said.lead, { site: SITE_NAME })} />

      <div className="prose-grid">
        <section className="prose-section">
          <h2>{t.location.title}</h2>
          <ul className="flex list-disc flex-col gap-1 ps-5">
            <li>{t.location.ask}</li>
            <li>
              {rich(t.location.sent, {
                never: <strong>{t.location.never}</strong>,
                site: SITE_NAME,
              })}
            </li>
            <li>{t.location.saved}</li>
          </ul>
        </section>

        <section className="prose-section">
          <h2>{said.trackers.title}</h2>
          <p>{fill(said.trackers.text, { site: SITE_NAME })}</p>
        </section>

        {urduEnabled() ? (
          <section className="prose-section">
            <h2>{t.withSwitch.cookie.title}</h2>
            <p>{rich(t.withSwitch.cookie.text, { name: <code>{LANGUAGE_COOKIE}</code> })}</p>
          </section>
        ) : null}

        <section className="prose-section">
          <h2>{t.others.title}</h2>
          <ul className="flex list-disc flex-col gap-1 ps-5">
            <li>{fill(t.others.host, { site: SITE_NAME })}</li>
            <li>{rich(t.others.images, { domain: <code>workers.dev</code> })}</li>
            <li>{t.others.booking}</li>
          </ul>
        </section>

        <section className="prose-section">
          <h2>{t.questions.title}</h2>
          <p>
            {rich(t.questions.text, {
              link: <Link href="/about#contact">{t.questions.link}</Link>,
            })}
          </p>
        </section>
      </div>
    </main>
  );
}
