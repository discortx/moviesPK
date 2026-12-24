import type { Metadata } from "next";
import { Link } from "../../../../components/LocaleLink";
import { MAIN_ID } from "../../../../lib/site";

/** A movie that is not (or no longer) in the catalogue (ui.md §5.3): HTTP 404, not indexed,
 * no posters. */
export const metadata: Metadata = {
  title: "Movie not found",
  robots: { index: false, follow: false },
};

export default function MovieNotFound() {
  return (
    <main
      id={MAIN_ID}
      tabIndex={-1}
      className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 px-4 py-16"
    >
      <h1 className="text-2xl font-semibold">This movie isn&apos;t showing anymore</h1>
      <p className="text-muted">
        It may have left cinemas, or the link may be old. See what&apos;s showing now instead.
      </p>
      <p>
        <Link href="/" className="font-medium">
          Now showing
        </Link>
      </p>
    </main>
  );
}
