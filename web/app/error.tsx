"use client"; // Next.js needs error pages to run in the browser

/** Shown when a page fails, for example because the API did not answer. */
export default function ErrorPage() {
  return (
    <>
      <h1>Something went wrong</h1>
      <p>We could not load this page. Please try again in a moment.</p>
      <button type="button" className="button" onClick={() => window.location.reload()}>
        Try again
      </button>
    </>
  );
}
