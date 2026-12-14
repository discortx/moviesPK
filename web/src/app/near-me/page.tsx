import type { Metadata } from "next";
import { NearMe } from "../../components/NearMe";
import { PageHeader } from "../../components/PageHeader";
import { MAIN_ID } from "../../lib/site";

/** `/near-me` (plan §9.3, P3-08): client-rendered, `noindex`. */
export const metadata: Metadata = {
  title: "Near me",
  description: "Cinemas nearest to you and what they show today.",
  robots: { index: false, follow: true },
};

export default function NearMePage() {
  return (
    <main id={MAIN_ID} tabIndex={-1} className="page-shell">
      <PageHeader
        label="Near me"
        title="Cinemas near me"
        lead="The cinemas nearest to you, and what they show today."
      />
      <NearMe />
    </main>
  );
}
