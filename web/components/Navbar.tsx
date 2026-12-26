import Link from "next/link";
import { SITE_NAME } from "@/lib/site";

export function Navbar() {
  return (
    <header className="navbar">
      <Link href="/" className="navbar-logo">
        {SITE_NAME}
      </Link>
      <nav aria-label="Main">
        <Link href="/movies">Movies</Link>
        <Link href="/cinemas">Cinemas</Link>
        <Link href="/search">Search</Link>
      </nav>
    </header>
  );
}
