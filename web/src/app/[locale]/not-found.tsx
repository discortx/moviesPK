import type { Metadata } from "next";
import { Link } from "../../components/LocaleLink";
import { PageHeader } from "../../components/PageHeader";
import { MAIN_ID } from "../../lib/site";

/** Custom 404 (plan §9.3, P3-04), served with HTTP 404; also used by `/[city]` for unknown
 * slugs. No posters (§11.3.4), not indexed. */
export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main id={MAIN_ID} tabIndex={-1} className="page-shell page-shell-center">
      <PageHeader
        label="404"
        title="This page isn't showing"
        lead="The link may be old, or the page may have moved. Showtimes for your city are on the home page."
      >
        <p className="page-actions">
          <Link href="/" className="btn btn-primary">
            Go to the home page
          </Link>
        </p>
      </PageHeader>
    </main>
  );
}
