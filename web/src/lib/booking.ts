/**
 * Booking hand-off copy (ui.md §4.2). The chip's accessible name says whose site the booking
 * link opens, by chain, so it reads "book on Cinepax" rather than repeating the cinema name.
 */
const CHAIN_NAMES: Record<string, string> = {
  arena: "Arena",
  cinegold: "CineGold",
  cinepax: "Cinepax",
  cinestar: "CineStar",
  nueplex: "Nueplex",
  universal: "Universal",
};

/** The name of the site a cinema's booking links open: its chain, else the cinema itself. */
export function bookingSiteName(cinema: { chain?: string; name: string }): string {
  return (cinema.chain && CHAIN_NAMES[cinema.chain]) || cinema.name;
}

/** The reminder shown above every list of showtimes (ui.md §4.2). */
export const BOOKING_NOTE = "Times come from each cinema's website. Confirm when you book.";

/** A cinema's showtimes are stale after this long without a successful full scrape (ui.md §5.5). */
export const STALE_AFTER_MS = 6 * 60 * 60 * 1000;
