import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { preconnect, preload } from "react-dom";
import { EnterPace } from "../../components/EnterPace";
import { HistoryHold, HistoryScroll } from "../../components/HistoryTransition";
import { Intro } from "../../components/Intro";
import { LanguageScript } from "../../components/LanguageScript";
import { LiveOnLoad } from "../../components/LiveOnLoad";
import { Providers } from "../../components/Providers";
import { SiteFooter } from "../../components/SiteFooter";
import { SiteHeader } from "../../components/SiteHeader";
import { LocaleProvider } from "../../features/locale/LocaleProvider";
import { LocationProvider } from "../../features/location/LocationProvider";
import { PageScopeProvider } from "../../features/location/PageScope";
import { CITIES } from "../../lib/cities";
import { imageBase, imagesEnabled } from "../../lib/images";
import { siteUrl } from "../../lib/seo";
import { HTML_LANG, isLocale, localeOf, LOCALES, urduEnabled, type Locale } from "../../lib/locale";
import { messagesOf, pagesOf } from "../../messages";
import { MAIN_ID, SITE_NAME } from "../../lib/site";
import "../globals.css";

/*
 * Manrope, the redesign's face (docs/design/figma-redesign-plan.md). One variable file, Latin
 * only, downloaded at build time and served from this origin (CSP `font-src 'self'`). Urdu
 * script falls through to the system fonts listed after it in `--font-sans`. `swap` shows text
 * at once in the size-adjusted fallback, so the font never holds back the first paint.
 */
const manrope = Manrope({ subsets: ["latin"], display: "swap", variable: "--font-manrope" });

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const locale = localeOf(await params);
  return {
    title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
    description: pagesOf(locale).site.description,
    metadataBase: new URL(siteUrl()),
    icons: {
      icon: [
        { url: "/favicon.svg", type: "image/svg+xml" },
        { url: "/favicon.ico", sizes: "any" },
        { url: "/icon-48.png", type: "image/png", sizes: "48x48" },
        { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      ],
      apple: { url: "/apple-touch-icon.png", sizes: "180x180" },
    },
    openGraph: {
      siteName: SITE_NAME,
      locale: locale === "ur" ? "ur_PK" : "en_PK",
      type: "website",
    },
    twitter: { card: "summary" },
  };
}

// One light theme on every device.
export const viewport: Viewport = {
  themeColor: "#F3EBDD",
  colorScheme: "light",
};

/** Both languages are built ahead; Urdu only where it is on (lib/locale.ts). */
export function generateStaticParams(): { locale: Locale }[] {
  return LOCALES.filter((l) => l === "en" || urduEnabled()).map((locale) => ({ locale }));
}

export default async function RootLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale) || (locale === "ur" && !urduEnabled())) notFound();
  // Posters come from the image Worker, another origin: open that connection while the HTML
  // is still arriving, so the first poster (the LCP element on list pages) does not wait for
  // DNS, TCP and TLS. A hint, not a request: nothing is fetched, and none with the kill switch.
  const base = imageBase();
  // Urdu's reading face, on Urdu pages only; an English page never fetches it (globals.css).
  if (locale === "ur")
    preload("/fonts/noto-naskh-urdu.woff2", {
      as: "font",
      type: "font/woff2",
      crossOrigin: "anonymous",
    });
  if (imagesEnabled() && base !== null) preconnect(new URL(base).origin);
  return (
    // The intro's inline script may set `data-intro` on <html> before React hydrates it.
    // `data-scroll-behavior`: Next turns the CSS smooth scrolling off while it scrolls for a
    // route change, so a new page starts at its top at once (and the poster flight lands true).
    <html
      {...HTML_LANG[locale]}
      className={`${manrope.variable} h-full antialiased`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        {/* The opening animation, on a tab's first load; it covers the page, never delays it. */}
        <Intro />
        {/* No page-wide transition while the page loads: it would swallow the first taps. */}
        <LiveOnLoad />
        <EnterPace />
        {/* Outside any Suspense boundary, so its popstate listener comes before Next's. */}
        <HistoryHold />
        {/* Reads the query (useSearchParams): its own boundary, so pages stay static. */}
        <Suspense fallback={null}>
          <HistoryScroll />
        </Suspense>
        {/* The first stop for the keyboard (design.md §D.2); every page's <main> is the target. */}
        <a href={`#${MAIN_ID}`} className="skip-link btn btn-primary">
          {pagesOf(locale).site.skip}
        </a>
        <LocaleProvider locale={locale} messages={messagesOf(locale)}>
          <Providers>
            <LocationProvider cities={CITIES}>
              <PageScopeProvider>
                <SiteHeader languages={urduEnabled()} />
                <div className="flex flex-1 flex-col">{children}</div>
                <SiteFooter locale={locale} languages={urduEnabled()} />
              </PageScopeProvider>
            </LocationProvider>
          </Providers>
        </LocaleProvider>
        {/* After the page, before its first paint: the switch's memory, and the reader's place. */}
        {urduEnabled() ? <LanguageScript /> : null}
      </body>
    </html>
  );
}
