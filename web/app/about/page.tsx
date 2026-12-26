import type { Metadata } from "next";
import Link from "next/link";
import { TmdbLogo } from "@/components/TmdbLogo";
import { CONTACT_EMAIL, SITE_NAME, TMDB_NOTICE } from "@/lib/site";

export const metadata: Metadata = { title: "About", alternates: { canonical: "/about" } };

export default function AboutPage() {
  return (
    <div className="text-page">
      <h1>About {SITE_NAME}</h1>
      <p>
        What is playing at cinemas across Pakistan, with showtimes, in one place. {SITE_NAME} is
        free to use: no ads, no tracking, no ticket sales.
      </p>

      <h2>How it works</h2>
      <ol>
        <li>We read each cinema&apos;s own website several times a day.</li>
        <li>The same movie at different cinemas goes on one page.</li>
        <li>You pick a city and a day, and see every cinema showing the movie.</li>
        <li>You tap a time to open the cinema&apos;s own website, and buy your ticket there.</li>
      </ol>

      <h2>Where the showtimes come from</h2>
      <p>
        From each cinema&apos;s own public website, read slowly, and only where the site&apos;s
        robots.txt file allows it. A site that refuses us is left out. Times can change at short
        notice, so always check the cinema&apos;s booking page before you go. The{" "}
        <Link href="/status">status page</Link> says how fresh each cinema&apos;s data is.
      </p>

      <h2>Movie information and posters</h2>
      <p>Titles, synopses, genres and posters come from The Movie Database (TMDB).</p>
      <TmdbLogo />
      <p>{TMDB_NOTICE}</p>

      <h2>Contact and data removal</h2>
      <p>
        Questions, corrections, or a cinema that wants its listings removed: email{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>

      <h2>Part of Wadi</h2>
      <p>
        {SITE_NAME} is one of the <a href="https://wadi.pk">Wadi</a> sites: free, informational
        websites made for Pakistan, by Pakistanis.
      </p>
    </div>
  );
}
