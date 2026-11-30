import { notFound } from "next/navigation";
import Link from "next/link";
import { SeatBadge } from "../../../components/SeatBadge";

/**
 * Test-only page for the P3-04 contrast checks: every design token in use (body text,
 * muted text, links, seat badges) on the background and the surface. Rendered only when
 * the server runs with `MOVIESPK_E2E=1`; a 404 everywhere else.
 */
export const dynamic = "force-dynamic";

const AS_OF = "2026-11-30T14:30:00Z";

export default function Tokens() {
  if (process.env.MOVIESPK_E2E !== "1") notFound();
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-semibold">Design tokens</h1>
      <p>Body text on the page background.</p>
      <p className="text-muted">Muted text on the page background.</p>
      <p>
        <Link href="/">A link on the page background</Link>
      </p>
      <section className="flex flex-col gap-3 rounded-md border border-border bg-surface p-4">
        <p>Body text on a surface.</p>
        <p className="text-muted">Muted text on a surface.</p>
        <Link href="/">A link on a surface</Link>
        <div className="flex flex-wrap gap-2">
          <SeatBadge status="available" asOf={AS_OF} />
          <SeatBadge status="filling" asOf={AS_OF} />
          <SeatBadge status="sold_out" asOf={AS_OF} />
          <SeatBadge status="unknown" asOf={AS_OF} />
        </div>
      </section>
    </main>
  );
}
