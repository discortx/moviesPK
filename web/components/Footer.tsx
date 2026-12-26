import Link from "next/link";
import { CONTACT_EMAIL, TMDB_NOTICE } from "@/lib/site";
import { TmdbLogo } from "./TmdbLogo";

export function Footer() {
  return (
    <footer className="footer">
      <nav aria-label="Footer">
        <Link href="/about">About</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/status">Status</Link>
        <a href={`mailto:${CONTACT_EMAIL}`}>Contact</a>
      </nav>
      <TmdbLogo />
      <p>{TMDB_NOTICE}</p>
    </footer>
  );
}
