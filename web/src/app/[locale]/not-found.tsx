import type { Metadata } from "next";
import { NotFoundView } from "../../components/NotFoundView";
import { localeOf } from "../../lib/locale";
import { pagesOf } from "../../messages";

/** Custom 404 (plan §9.3, P3-04), served with HTTP 404; also used by `/[city]` for unknown
 * slugs. No posters (§11.3.4), not indexed. */
export async function generateMetadata({
  params,
}: {
  params?: Promise<{ locale?: string }>;
}): Promise<Metadata> {
  return {
    title: pagesOf(localeOf((await params) ?? {})).notFoundTitle,
    robots: { index: false, follow: false },
  };
}

export default function NotFound() {
  return <NotFoundView />;
}
