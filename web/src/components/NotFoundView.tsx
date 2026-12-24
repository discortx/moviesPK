"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { MAIN_ID } from "../lib/site";
import { Link } from "./LocaleLink";
import { PageHeader } from "./PageHeader";

/** The 404 page's content, in the page's language: a not-found file gets no `params`. */
export function NotFoundView() {
  const msg = useMessages();
  return (
    <main id={MAIN_ID} tabIndex={-1} className="page-shell page-shell-center">
      <PageHeader label="404" title={msg.notFound.title} lead={msg.notFound.lead}>
        <p className="page-actions">
          <Link href="/" className="btn btn-primary">
            {msg.notFound.home}
          </Link>
        </p>
      </PageHeader>
    </main>
  );
}
