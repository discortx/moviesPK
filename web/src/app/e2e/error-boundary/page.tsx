import { notFound } from "next/navigation";

/**
 * Test-only route for the error-boundary E2E spec (plan P3-04: "a forced render error
 * shows the error page"). It throws only when the server runs with `MOVIESPK_E2E=1`
 * (Playwright's local server); everywhere else, production included, it is a 404.
 */
export const dynamic = "force-dynamic";

export default async function ForcedError({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.MOVIESPK_E2E !== "1") notFound();
  const { mode } = await searchParams;
  if (mode === "ok") return <main className="px-4 py-16">Recovered</main>;
  throw new Error("Forced render error for the E2E error-boundary test");
}
