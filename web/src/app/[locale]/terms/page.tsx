import type { Metadata } from "next";
import { Link } from "../../../components/LocaleLink";
import { PageHeader } from "../../../components/PageHeader";
import { CONTACT_EMAIL, MAIN_ID, SITE_NAME } from "../../../lib/site";
import { WADI_TERMS_URL } from "../../../lib/wadi";

/**
 * `/terms` (design.md §0.6, M25). Static. One set of terms covers every Wadi site (rulebook
 * GR-PV-5), so this page links to it and adds only what is particular to cinema showtimes.
 * It may add to the Wadi terms but never weaken them: change those with the network owner.
 */
export const metadata: Metadata = {
  title: "Terms of use",
  description: `The terms for using ${SITE_NAME}: the Wadi terms, and what to know about showtimes, tickets and posters.`,
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <main id={MAIN_ID} tabIndex={-1} className="page-shell">
      <PageHeader
        label="Using the site"
        title="Terms of use"
        lead={`${SITE_NAME} is part of Wadi, and the Wadi terms apply here. This page adds what is particular to cinema showtimes.`}
      />

      <div className="prose-grid">
        <section className="prose-section">
          <h2>The Wadi terms</h2>
          <p>
            One set of terms covers every Wadi site. Read the{" "}
            <a href={WADI_TERMS_URL}>Wadi Terms of Service</a>.
          </p>
          <p>
            Parts of them are about accounts, comments and ratings. {SITE_NAME} has none of these,
            so you never need an account here.
          </p>
        </section>

        <section className="prose-section">
          <h2>Showtimes can change</h2>
          <p>
            Showtimes come from the cinemas&apos; own websites and are for information only. A
            cinema can change or cancel a show at any time, and we can make mistakes, so we cannot
            promise that every time is right.
          </p>
          <p>Always check with the cinema before you book or travel.</p>
        </section>

        <section className="prose-section">
          <h2>Tickets are between you and the cinema</h2>
          <p>
            We do not sell tickets or take payments. When you book, you do it on the cinema&apos;s
            own website, under its terms. Ask the cinema about prices, refunds, age limits and
            cancelled shows.
          </p>
        </section>

        <section className="prose-section">
          <h2>Names, logos and posters</h2>
          <p>
            Cinema names and logos, movie titles and posters belong to their owners. Showing them
            here does not mean that a cinema or studio endorses {SITE_NAME}.
          </p>
          <p>
            Where movie information comes from: <Link href="/about">About</Link>.
          </p>
        </section>

        <section className="prose-section">
          <h2>Fair use of the site</h2>
          <p>
            Use the site freely for yourself, and share links to it. Please do not copy its listings
            in bulk with automated tools or republish them, or send so many requests that the site
            slows down for others. If you need the data for something, ask us first.
          </p>
        </section>

        <section className="prose-section">
          <h2>Questions</h2>
          <p>
            For questions, corrections, or to have something removed, email{" "}
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. How we handle your data:{" "}
            <Link href="/privacy">Privacy</Link>.
          </p>
        </section>
      </div>
    </main>
  );
}
