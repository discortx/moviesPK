import type { Metadata } from "next";

/** `/privacy` (plan §9.3). Placeholder from P3-06 so the route exists (static segments take
 * priority over `/[city]`); the content comes with P3-11. */
export const metadata: Metadata = {
  title: "Privacy",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-12">
      <h1 className="text-2xl font-semibold">Privacy</h1>
      <p className="text-muted">How MoviesPK handles your location and data. Coming soon.</p>
    </main>
  );
}
