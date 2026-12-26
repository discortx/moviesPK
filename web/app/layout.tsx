import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import { type ReactNode, Suspense } from "react";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { SITE_NAME, siteUrl } from "@/lib/site";
import "./globals.css";

const font = Manrope({ subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: `${SITE_NAME} · Movie Showtimes in Pakistan`, template: `%s · ${SITE_NAME}` },
  description: "Movies playing at cinemas near you in Pakistan, with showtimes.",
};

/** The frame around every page: the navbar, the page itself and the footer. */
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className={font.className}>
        {/* The navbar reads the address, which is not known yet when a text page is built. */}
        <Suspense fallback={<header className="navbar" />}>
          <Navbar />
        </Suspense>
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
