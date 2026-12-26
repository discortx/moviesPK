import type { Metadata } from "next";
import { CONTACT_EMAIL, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "Terms of use", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return (
    <div className="text-page">
      <h1>Terms of use</h1>
      <p>
        {SITE_NAME} is part of Wadi, and the{" "}
        <a href="https://auth.wadi.pk/terms">Wadi Terms of Service</a> apply here too.
      </p>

      <h2>Showtimes can change</h2>
      <p>
        Showtimes come from the cinemas&apos; own websites and are for information only. A cinema
        can change or cancel a show at any time, and we can make mistakes. Always check with the
        cinema before you book or travel.
      </p>

      <h2>Tickets are between you and the cinema</h2>
      <p>
        We do not sell tickets or take payments. When you book, you do it on the cinema&apos;s own
        website, under its terms.
      </p>

      <h2>Names, logos and posters</h2>
      <p>
        Cinema names and logos, movie titles and posters belong to their owners. Showing them here
        does not mean that a cinema or studio endorses {SITE_NAME}.
      </p>

      <h2>Fair use of the site</h2>
      <p>
        Use the site freely for yourself, and share links to it. Please do not copy its listings in
        bulk with automated tools.
      </p>

      <h2>Questions</h2>
      <p>
        Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </div>
  );
}
