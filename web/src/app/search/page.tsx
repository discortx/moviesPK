import type { Metadata } from "next";

/** `/search` (plan §9.3). Placeholder from P3-06 so the route exists (static segments take
 * priority over `/[city]`); the content comes with P3-09. */
export const metadata: Metadata = {
  title: "Search",
  robots: { index: false, follow: true },
};

export default function SearchPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-12">
      <h1 className="text-2xl font-semibold">Search</h1>
      <p className="text-muted">Search for a movie or a cinema. Coming soon.</p>
    </main>
  );
}
