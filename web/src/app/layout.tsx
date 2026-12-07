import type { Metadata, Viewport } from "next";
import { preconnect } from "react-dom";
import { Providers } from "../components/Providers";
import { SiteFooter } from "../components/SiteFooter";
import { SiteHeader } from "../components/SiteHeader";
import { LocationProvider } from "../features/location/LocationProvider";
import { CITIES } from "../lib/cities";
import { imageBase, imagesEnabled } from "../lib/images";
import { siteUrl } from "../lib/seo";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "MoviesPK", template: "%s · MoviesPK" },
  description: "Movies playing at cinemas near you in Pakistan.",
  metadataBase: new URL(siteUrl()),
  openGraph: { siteName: "MoviesPK", locale: "en_PK", type: "website" },
  twitter: { card: "summary" },
};

// One theme, dark, on every device (owner decision, 2026-12-07): no light mode, no toggle.
export const viewport: Viewport = {
  themeColor: "#0f1115",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  // Posters come from the image Worker, another origin: open that connection while the HTML
  // is still arriving, so the first poster (the LCP element on list pages) does not wait for
  // DNS, TCP and TLS. A hint, not a request: nothing is fetched, and none with the kill switch.
  const base = imageBase();
  if (imagesEnabled() && base !== null) preconnect(new URL(base).origin);
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <Providers>
          <LocationProvider cities={CITIES}>
            <SiteHeader />
            {/* Room for the pull-tab (46px) and, at the top of the page, the open capsule. */}
            <div className="flex flex-1 flex-col pt-12">{children}</div>
            <SiteFooter />
          </LocationProvider>
        </Providers>
      </body>
    </html>
  );
}
