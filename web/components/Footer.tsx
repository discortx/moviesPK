import Link from "next/link";
import { CITIES } from "@/lib/cities";
import { CONTACT_EMAIL, SITE_NAME, TMDB_NOTICE } from "@/lib/site";
import { TmdbLogo } from "./TmdbLogo";

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-columns">
        <div>
          <p className="footer-name">{SITE_NAME}</p>
          <p>
            Showtimes from cinemas in {CITIES.length} cities, checked every day. Pick a movie, pick
            a time, then book with the cinema.
          </p>
        </div>
        <nav aria-label="Browse">
          <h2>Browse</h2>
          <Link href="/">Now showing</Link>
          <Link href="/movies">All movies</Link>
          <Link href="/cinemas">All cinemas</Link>
          <Link href="/search">Search</Link>
        </nav>
        <nav aria-label="Cities" className="footer-cities">
          <h2>Cities</h2>
          {CITIES.map((city) => (
            <Link key={city.slug} href={`/${city.slug}`}>
              {city.name}
            </Link>
          ))}
        </nav>
        <nav aria-label="Company">
          <h2>Company</h2>
          <Link href="/about">About</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/status">Status</Link>
          <a href={`mailto:${CONTACT_EMAIL}`}>Contact</a>
        </nav>
      </div>
      <div className="footer-tmdb">
        <TmdbLogo />
        <p>{TMDB_NOTICE}</p>
      </div>
      <img className="footer-art" src="/wadi/mark.svg" alt="" width={1440} height={226} />
      <p className="footer-credits">
        <span>cinema.wadi.pk</span>
        <span>
          For Pakistanis by Pakistanis | <a href="https://wadi.pk">WADI.PK</a>
        </span>
      </p>
    </footer>
  );
}
