import type { Metadata } from "next";
import { Link } from "../../../components/LocaleLink";
import { PageHeader } from "../../../components/PageHeader";
import { MAIN_ID, SITE_NAME } from "../../../lib/site";

/**
 * `/privacy` (plan §9.3, P3-11). Static. Every statement here matches what the code does:
 * - features/location: coordinates stay in memory and localStorage; no request carries them
 *   (tests in web/test/location.test.tsx, movie.test.tsx, cinema.test.tsx);
 * - no analytics, no cookies, no third-party scripts (the only other origin contacted by the
 *   browser is the poster Worker on Cloudflare's workers.dev);
 * - the API logs paths only, never query strings or coordinates (plan §9.2).
 */
export const metadata: Metadata = {
  title: "Privacy",
  description: `${SITE_NAME} keeps your location on your device and uses no trackers or cookies.`,
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <main id={MAIN_ID} tabIndex={-1} className="page-shell">
      <PageHeader
        label="Your data"
        title="Privacy"
        lead={`${SITE_NAME} keeps your location on your device, and uses no trackers, no cookies and no accounts.`}
      />

      <div className="prose-grid">
        <section className="prose-section">
          <h2>Your location stays on your device</h2>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            <li>
              We ask for your location only when you press &ldquo;Use my location&rdquo;. Your
              browser asks your permission first.
            </li>
            <li>
              Distances to cinemas are worked out in your browser. Your coordinates are{" "}
              <strong>never sent</strong> to {SITE_NAME} or anyone else: no request contains them.
            </li>
            <li>
              Your chosen city or location is saved in your browser&apos;s local storage so the site
              remembers it. &ldquo;Forget my location&rdquo; deletes it, and so does clearing your
              browser&apos;s site data.
            </li>
          </ul>
        </section>

        <section className="prose-section">
          <h2>No trackers, no cookies</h2>
          <p>
            {SITE_NAME} uses no analytics, no advertising, no cookies and no third-party scripts. We
            do not have accounts and do not collect personal data.
          </p>
        </section>

        <section className="prose-section">
          <h2>Who else sees your requests</h2>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            <li>
              The site and its data are served by Vercel. Like any web host, it receives your IP
              address and the address you request, including a search you submit. {SITE_NAME}&apos;s
              own API logs keep only the path, without the search terms.
            </li>
            <li>
              Poster images load from Cloudflare (a <code>workers.dev</code> address). Cloudflare
              receives your IP address and the address of this site, as for any web request.
            </li>
            <li>
              Booking links open the cinema&apos;s own website, which has its own privacy policy.
            </li>
          </ul>
        </section>

        <section className="prose-section">
          <h2>Questions</h2>
          <p>
            See <Link href="/about#contact">Contact and data removal</Link>.
          </p>
        </section>
      </div>
    </main>
  );
}
