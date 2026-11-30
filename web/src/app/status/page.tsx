import type { Metadata } from "next";

/** `/status` (plan §9.3). Placeholder from P3-06 so the route exists (static segments take
 * priority over `/[city]`); the content comes with P3-11. */
export const metadata: Metadata = {
  title: "Scraper status",
};

export default function StatusPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-12">
      <h1 className="text-2xl font-semibold">Scraper status</h1>
      <p className="text-muted">The health of the data for each cinema. Coming soon.</p>
    </main>
  );
}
