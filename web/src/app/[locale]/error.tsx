"use client";

import { useMessages } from "../../features/locale/LocaleProvider";
import { Link } from "../../components/LocaleLink";
import { PageHeader } from "../../components/PageHeader";
import { MAIN_ID, SITE_NAME } from "../../lib/site";

/**
 * Route error boundary (plan §9.3, P3-04): the page-shell styling, "Try again" and a link home.
 * No stack trace or error text is shown, no posters are loaded, and the page is not
 * indexed (React hoists the <meta> into the document head).
 */
export default function RouteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const msg = useMessages();
  return (
    <main id={MAIN_ID} tabIndex={-1} className="page-shell page-shell-center">
      <meta name="robots" content="noindex, nofollow" />
      <title>{`${msg.error.title} · ${SITE_NAME}`}</title>
      <PageHeader label={msg.error.label} title={msg.error.title} lead={msg.error.lead}>
        <div className="page-actions">
          <button type="button" onClick={() => reset()} className="btn btn-primary">
            {msg.tryAgain}
          </button>
          <Link href="/" className="btn btn-ghost">
            {msg.notFound.home}
          </Link>
        </div>
      </PageHeader>
    </main>
  );
}
