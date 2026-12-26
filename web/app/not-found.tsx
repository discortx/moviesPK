import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1>Page not found</h1>
      <p>The link may be old, or the movie may have left cinemas.</p>
      <Link href="/" className="button">
        See what is showing now
      </Link>
    </>
  );
}
