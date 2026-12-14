/** Project contact (plan OD8: "contact and data removal" on /about; approved for
 * publication by the owner, 2026-11). */
export const CONTACT_EMAIL = "kalime5891@gmail.com";

/**
 * The site's name (owner decision OD13, 2026-12-12; was "MoviesPK"). Every visible use reads
 * it from here. Infrastructure names (Vercel projects, buckets, Worker, database, the Python
 * package) keep their `moviespk` IDs: visitors and search engines never see them.
 */
export const SITE_NAME = "Cinema Ki Wadi";

/** The `id` of every page's `<main>`: the target of the "Skip to main content" link. */
export const MAIN_ID = "main-content";

/**
 * Whether the site shows seat status at all (owner decision, 2026-12-14: off for now). Off:
 * no seat line under a cinema, no dot, "Few seats left" or "Sold out" on a time chip, and no
 * seat words in a chip's accessible name; the data still comes from the API untouched. Turn it
 * back on here; `SeatLine` and `ShowtimeChip` read it.
 */
export const SEATS_ENABLED: boolean = false;
