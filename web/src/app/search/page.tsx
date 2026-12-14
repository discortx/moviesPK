import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "../../components/PageHeader";
import { SearchPage } from "../../components/SearchPage";
import { MAIN_ID } from "../../lib/site";

/** `/search` (plan §9.3, P3-09): client-rendered, `noindex`. */
export const metadata: Metadata = {
  title: "Search",
  description: "Find a movie or a cinema.",
  robots: { index: false, follow: true },
};

export default function Search() {
  return (
    <main id={MAIN_ID} tabIndex={-1} className="page-shell">
      <PageHeader
        label="Movies and cinemas"
        title="Search"
        lead="Find a movie or a cinema. Matches for today and tomorrow show as you type; press Search for later days."
      />
      <Suspense fallback={<p role="status">Loading…</p>}>
        <SearchPage />
      </Suspense>
    </main>
  );
}
