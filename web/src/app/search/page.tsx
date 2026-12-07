import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchPage } from "../../components/SearchPage";

/** `/search` (plan §9.3, P3-09): client-rendered, `noindex`. */
export const metadata: Metadata = {
  title: "Search",
  description: "Find a movie or a cinema.",
  robots: { index: false, follow: true },
};

export default function Search() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-semibold sm:text-4xl">Search</h1>
      <Suspense fallback={<p role="status">Loading…</p>}>
        <SearchPage />
      </Suspense>
    </main>
  );
}
