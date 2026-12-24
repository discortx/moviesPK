import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchPage, SearchStart } from "../../../components/SearchPage";
import { MAIN_ID } from "../../../lib/site";

/**
 * `/search` (plan §9.3, P3-09; design.md §0.6 M15): every match for the nav's search,
 * client-rendered, `noindex`. The page draws its own heading, which names the query.
 */
export const metadata: Metadata = {
  title: "Search",
  description: "Find a movie or a cinema.",
  robots: { index: false, follow: true },
};

export default function Search() {
  return (
    <main id={MAIN_ID} tabIndex={-1} className="page-shell">
      <Suspense fallback={<SearchStart />}>
        <SearchPage />
      </Suspense>
    </main>
  );
}
