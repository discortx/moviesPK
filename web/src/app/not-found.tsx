import type { Metadata } from "next";
import Link from "next/link";

/** Custom 404 (plan §9.3, P3-04), served with HTTP 404; also used by `/[city]` for unknown
 * slugs. No posters (§11.3.4), not indexed. */
export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 px-4 py-16">
      <p className="text-sm font-semibold tracking-wide text-accent">404</p>
      <h1 className="text-2xl font-semibold">This page isn&apos;t showing</h1>
      <p className="text-muted">
        The link may be old, or the page may have moved. Showtimes for your city are on the home
        page.
      </p>
      <p>
        <Link href="/" className="font-medium">
          Go to the home page
        </Link>
      </p>
    </main>
  );
}
