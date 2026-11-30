import type { Metadata } from "next";

/** `/near-me` (plan §9.3). Placeholder from P3-06 so the route exists (static segments take
 * priority over `/[city]`); the content comes with P3-10. */
export const metadata: Metadata = {
  title: "Near me",
  robots: { index: false, follow: true },
};

export default function NearMePage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-12">
      <h1 className="text-2xl font-semibold">Near me</h1>
      <p className="text-muted">Cinemas nearest to you and what they show. Coming soon.</p>
    </main>
  );
}
