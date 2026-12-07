import type { Metadata } from "next";
import { NearMe } from "../../components/NearMe";

/** `/near-me` (plan §9.3, P3-08): client-rendered, `noindex`. */
export const metadata: Metadata = {
  title: "Near me",
  description: "Cinemas nearest to you and what they show today.",
  robots: { index: false, follow: true },
};

export default function NearMePage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-semibold sm:text-4xl">Cinemas near me</h1>
      <NearMe />
    </main>
  );
}
