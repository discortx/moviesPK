# Group D: Nueplex Cinemas (Karachi)

Adapter: `scraper/src/moviespk_scraper/adapters/nueplex.py` (added 2026-12-05). Desk audit:
`docs/cinema-viability-audit.md` rows 24–25 (CONDITIONALLY VIABLE: the address was not on
the official site; it is now, on `/contact.html`, re-checked 2026-12-05).

| Fact | Value |
|---|---|
| Site | `https://nueplex.com` (PHP, server-rendered HTML; jQuery on the homepage) |
| Session | The site gives every visitor an anonymous `PHPSESSID` cookie (2 h) and keeps the chosen branch in it. No login, CAPTCHA or cookie wall. Cinemas run in parallel (up to 3) on one shared HTTP client, so the client **never stores or sends nueplex.com cookies** (`ScraperHttpClient.isolate_cookies`); each cinema reads the cookie `POST /branch` opens and sends it explicitly on its own next requests. Session-bound GETs skip the conditional-request cache, and the cookie is dropped if a redirect leaves the host. Nothing is kept between runs (plan §10.2). Fixtures store the cookie's name only (`PHPSESSID=redacted`). |
| Requests | The visitor's own three steps: `POST /branch` (`branch=1` DHA, `2` Askari IV; JSON `{"movieCinema": [{cinemaId, cinema}]}` = the branch's halls), `GET /` (the homepage's `select#dateShowTime` lists the branch's dates as `2026-Dec-06`), then `POST /showtime.html` (`showDateTime=<date>&showMovie=All&showCinema=All`) per listed date. Read-only. |
| Per run | 2 + one per listed date in the 14-day window (7 until 2026-12-16): 4 per cinema on 2026-12-05 (dates 5 and 6 Dec listed, then a gap to 18 Dec), at most 17. On 2026-12-16 both branches listed dates to 1–3 Jan. |
| Answer | `div#show`: `div.cinema-heading h5` (hall) followed by its `li.show-time-li` entries: `span.time`, `h4` title, `span.label`s (show number, rating such as "Adults Only", format "Digital 2D"/"Digital 3D"). |
| Late night | Labelled by the site: `12:20 AM*` with a label `*Mon 7th December 2026`. That date is used (it must be the listed day or the next, else drift). An unlabelled time before 06:00 falls back to the next day. |
| Past shows | The site lists the whole day; shows older than now − 2 h are dropped in the adapter (the validator's window). |
| Safety checks | Every hall in a day's page must be one of the halls `POST /branch` returned for this branch (a mixed-up session is drift, never published; DHA's "Cinema 1–4" names also exist at Askari IV, so this catches Askari IV's halls 5–11 and Royal Cinema). A homepage with no dates (the branch choice did not stick) is drift; listed dates with no shows at all is drift. |
| robots.txt | None (HTTP 404) → allowed. `/`, `/branch`, `/showtime.html` Allowed (snapshot 2026-12-05). POST paths judged by URL path, as in the audit. |
| Terms | `https://www.nueplex.com/termsandconditions.html`: ticket and patron rules only (refunds, no smoking, no recording in the auditorium). Nothing on automated access, scraping or reuse (read 2026-12-05). The footer's "Terms of service" and "Privacy policy" links are empty (`#`). The terms page also shows ticket prices, so a price change will change its hash: the canary's terms alert is then checked by hand. |
| Seats | Not published (an empty "sold out logo" placeholder exists in the markup). "Seat status not available". |
| Booking | No web booking found. "Book" links to `https://nueplex.com/`. |

## Branches (2026-12-05)

| Cinema | Branch | Halls (from `POST /branch`) | Address (contact page) |
|---|---|---|---|
| Nueplex Cinemas DHA | 1 | Cinema 1–4, Royal Cinema | The Place, Khayaban-e-Shaheen, DHA Phase 8, Karachi |
| Nueplex Cinemas Askari IV | 2 | Cinema 1–11 | Rashid Minhas Road, Askari 4, Karachi |

## Fixtures

Captured by running the adapter live through the recording client
(`scripts/capture_fixture.py`, `CAPTURE_BY_RUNNING`), 5 responses each (robots.txt 404,
branch, homepage, two days). Only `content-type` and the redacted cookie name are kept.

## Coming soon (design.md M34)

The home page's `#comingg` tab, after the branch is chosen like for the showtimes: 35 entries on 2027-01-01, each with "Releasing On" and a date (one, "Not Alone", had none and is skipped). The same list for both branches, so only DHA asks (`upcoming_path: /`).
