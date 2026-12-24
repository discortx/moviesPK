import type { Metadata } from "next";
import { MovieGone } from "../../../../components/MovieGone";
import { localeOf } from "../../../../lib/locale";
import { pagesOf } from "../../../../messages";

/** A movie that is not (or no longer) in the catalogue (ui.md §5.3): HTTP 404, not indexed,
 * no posters. */
export async function generateMetadata({
  params,
}: {
  params?: Promise<{ locale?: string }>;
}): Promise<Metadata> {
  return {
    title: pagesOf(localeOf((await params) ?? {})).movieGone.metaTitle,
    robots: { index: false, follow: false },
  };
}

export default function MovieNotFound() {
  return <MovieGone text={{ en: pagesOf("en").movieGone, ur: pagesOf("ur").movieGone }} />;
}
