import type { Metadata } from "next";
import { localeOf } from "../../../lib/locale";
import { messagesOf, pagesOf } from "../../../messages";
import { Suspense } from "react";
import { SearchPage, SearchStart } from "../../../components/SearchPage";
import { MAIN_ID } from "../../../lib/site";

/**
 * `/search` (plan §9.3, P3-09; design.md §0.6 M15): every match for the nav's search,
 * client-rendered, `noindex`. The page draws its own heading, which names the query.
 */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/search">): Promise<Metadata> {
  const locale = localeOf(await params);
  const t = pagesOf(locale);
  return {
    title: messagesOf(locale).search.title,
    description: t.search.description,
    robots: { index: false, follow: true },
  };
}

export default function Search() {
  // At least a screen tall, so the footer starts below the fold and does not jump in view while
  // the form gives way to the results (QA-05).
  return (
    <main id={MAIN_ID} tabIndex={-1} className="page-shell min-h-screen">
      <Suspense fallback={<SearchStart />}>
        <SearchPage />
      </Suspense>
    </main>
  );
}
