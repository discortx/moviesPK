"use client";

import "./globals.css";
import { useSyncExternalStore } from "react";
import { HTML_LANG, localPath, splitLocale } from "../lib/locale";
import { PageHeader } from "../components/PageHeader";
import { MAIN_ID, SITE_NAME } from "../lib/site";

/** Its own copy of these few lines (en.ts, ur.ts): there is no layout here to hand them over. */
const ENGLISH = {
  label: "Error",
  title: "Something went wrong",
  site: "The site could not be shown. Please try again in a moment.",
  tryAgain: "Try again",
  home: "Go to the home page",
};
const URDU = {
  label: "خرابی",
  title: "کچھ غلط ہو گیا",
  site: "ویب سائٹ نہیں کھل سکی۔ تھوڑی دیر بعد دوبارہ کوشش کریں۔",
  tryAgain: "دوبارہ کوشش کریں",
  home: "صفحۂ اول پر جائیں",
};
const subscribe = () => () => {};

/**
 * Root-layout failure (plan §9.3, P3-04). The layout is not rendered here, so this page has
 * its own <html>/<body>, takes the language from the address, and has the same design tokens (globals.css). No stack trace, no
 * posters, not indexed; a plain link home (no client navigation is assumed to work).
 */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const locale = useSyncExternalStore(
    subscribe,
    () => splitLocale(window.location.pathname).locale,
    () => "en" as const,
  );
  const t = locale === "ur" ? URDU : ENGLISH;
  return (
    <html {...HTML_LANG[locale]}>
      <head>
        <meta name="robots" content="noindex, nofollow" />
        <title>{`${t.title} · ${SITE_NAME}`}</title>
      </head>
      <body className="flex min-h-screen flex-col">
        <main id={MAIN_ID} tabIndex={-1} className="page-shell page-shell-center">
          <p className="text-lg font-bold tracking-tight">{SITE_NAME}</p>
          <PageHeader label={t.label} title={t.title} lead={t.site}>
            <div className="page-actions">
              <button type="button" onClick={() => reset()} className="btn btn-primary">
                {t.tryAgain}
              </button>
              {/* The app shell failed; a full page load is the safe way home. */}
              <a href={localPath(locale, "/")} className="btn btn-ghost">
                {t.home}
              </a>
            </div>
          </PageHeader>
        </main>
      </body>
    </html>
  );
}
