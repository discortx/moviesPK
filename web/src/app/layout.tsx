import type { Metadata, Viewport } from "next";
import { Providers } from "../components/Providers";
import { SiteFooter } from "../components/SiteFooter";
import { SiteHeader } from "../components/SiteHeader";
import { LocationProvider } from "../features/location/LocationProvider";
import { CITIES } from "../lib/cities";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();

export const metadata: Metadata = {
  title: { default: "MoviesPK", template: "%s · MoviesPK" },
  description: "Movies playing at cinemas near you in Pakistan.",
  ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
  openGraph: { siteName: "MoviesPK", locale: "en_PK", type: "website" },
  twitter: { card: "summary" },
};

// Light and dark follow the system setting (plan §9.3 "Theme"): no toggle, no stored choice.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0f" },
  ],
  colorScheme: "light dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <Providers>
          <LocationProvider cities={CITIES}>
            <SiteHeader />
            <div className="flex flex-1 flex-col">{children}</div>
            <SiteFooter />
          </LocationProvider>
        </Providers>
      </body>
    </html>
  );
}
