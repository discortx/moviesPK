"use client";

import "./globals.css";
import { PageHeader } from "../components/PageHeader";
import { MAIN_ID, SITE_NAME } from "../lib/site";

/**
 * Root-layout failure (plan §9.3, P3-04). The layout is not rendered here, so this page has
 * its own <html>/<body> with the same design tokens (globals.css). No stack trace, no
 * posters, not indexed; a plain link home (no client navigation is assumed to work).
 */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <head>
        <meta name="robots" content="noindex, nofollow" />
        <title>{`Something went wrong · ${SITE_NAME}`}</title>
      </head>
      <body className="flex min-h-screen flex-col">
        <main id={MAIN_ID} tabIndex={-1} className="page-shell page-shell-center">
          <p className="text-lg font-bold tracking-tight">{SITE_NAME}</p>
          <PageHeader
            label="Error"
            title="Something went wrong"
            lead="The site could not be shown. Please try again in a moment."
          >
            <div className="page-actions">
              <button type="button" onClick={() => reset()} className="btn btn-primary">
                Try again
              </button>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the app shell failed; a full page load is the safe way home */}
              <a href="/" className="btn btn-ghost">
                Go to the home page
              </a>
            </div>
          </PageHeader>
        </main>
      </body>
    </html>
  );
}
