import type { Metadata } from "next";

/** `/about` (plan §9.3). Placeholder from P3-06 so the route exists (static segments take
 * priority over `/[city]`); the content comes with P3-11. */
export const metadata: Metadata = {
  title: "About MoviesPK",
};

export default function AboutPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-12">
      <h1 className="text-2xl font-semibold">About MoviesPK</h1>
      <p className="text-muted">
        Data sources, our robots.txt policy, TMDB attribution and how to contact us. Coming soon.
      </p>
    </main>
  );
}
