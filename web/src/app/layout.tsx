import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import { Suspense } from "react";
import { preconnect } from "react-dom";
import { EnterPace } from "../components/EnterPace";
import { HistoryHold, HistoryScroll } from "../components/HistoryTransition";
import { Intro } from "../components/Intro";
import { Providers } from "../components/Providers";
import { SiteFooter } from "../components/SiteFooter";
import { SiteHeader } from "../components/SiteHeader";
import { LocationProvider } from "../features/location/LocationProvider";
import { PageScopeProvider } from "../features/location/PageScope";
import { CITIES } from "../lib/cities";
import { imageBase, imagesEnabled } from "../lib/images";
import { siteUrl } from "../lib/seo";
import { MAIN_ID, SITE_NAME } from "../lib/site";
import "./globals.css";

/*
 * Manrope, the redesign's face (docs/design/figma-redesign-plan.md). One variable file, Latin
 * only, downloaded at build time and served from this origin (CSP `font-src 'self'`). Urdu
 * script falls through to the system fonts listed after it in `--font-sans`. `swap` shows text
 * at once in the size-adjusted fallback, so the font never holds back the first paint.
 */
const manrope = Manrope({ subsets: ["latin"], display: "swap", variable: "--font-manrope" });

export const metadata: Metadata = {
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: "Movies playing at cinemas near you in Pakistan.",
  metadataBase: new URL(siteUrl()),
  openGraph: { siteName: SITE_NAME, locale: "en_PK", type: "website" },
  twitter: { card: "summary" },
};

// One theme, dark, on every device (owner decision, 2026-12-07): no light mode, no toggle.
export const viewport: Viewport = {
  themeColor: "#0b1220",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  // Posters come from the image Worker, another origin: open that connection while the HTML
  // is still arriving, so the first poster (the LCP element on list pages) does not wait for
  // DNS, TCP and TLS. A hint, not a request: nothing is fetched, and none with the kill switch.
  const base = imageBase();
  if (imagesEnabled() && base !== null) preconnect(new URL(base).origin);
  return (
    // The intro's inline script may set `data-intro` on <html> before React hydrates it.
    // `data-scroll-behavior`: Next turns the CSS smooth scrolling off while it scrolls for a
    // route change, so a new page starts at its top at once (and the poster flight lands true).
    <html
      lang="en"
      className={`${manrope.variable} h-full antialiased`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        {/* The opening animation, on every full page load; it covers the page, never delays it. */}
        <Intro />
        <EnterPace />
        {/* Outside any Suspense boundary, so its popstate listener comes before Next's. */}
        <HistoryHold />
        {/* Reads the query (useSearchParams): its own boundary, so pages stay static. */}
        <Suspense fallback={null}>
          <HistoryScroll />
        </Suspense>
        {/* The first stop for the keyboard (design.md §D.2); every page's <main> is the target. */}
        <a href={`#${MAIN_ID}`} className="skip-link btn btn-primary">
          Skip to main content
        </a>
        <Providers>
          <LocationProvider cities={CITIES}>
            <PageScopeProvider>
              <SiteHeader />
              <div className="flex flex-1 flex-col">{children}</div>
              <SiteFooter />
            </PageScopeProvider>
          </LocationProvider>
        </Providers>
      </body>
    </html>
  );
}
