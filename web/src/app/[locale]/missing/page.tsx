import { notFound } from "next/navigation";
import { Suspense } from "react";
import NotFound from "../not-found";

export { generateMetadata } from "../not-found";

function Throw404(): never {
  notFound();
}

/**
 * Every address the site does not have is mapped here (lib/locale.ts), so the 404 is one
 * static page per language. The error is thrown inside a Suspense boundary: Next then answers
 * 404 and still sends the whole page as HTML. Thrown outside one, it sends an empty document
 * that stays blank until the scripts run.
 */
export default function Missing() {
  return (
    <Suspense fallback={<NotFound />}>
      <Throw404 />
    </Suspense>
  );
}
