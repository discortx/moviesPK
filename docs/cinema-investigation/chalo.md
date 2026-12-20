# Chalo Cinemas (proposed adapter `chalo`)

Source: research pass of 2026-12-19/20. All requests were made with the MoviesPKBot user agent, one at a time and at least 1.5 s apart, after reading robots.txt with the scraper's own `RobotsPolicy`. **Status: Fortress enabled 2026-12-20 (owner approval). Central Park is conditional.**

## Chalo Cinema Fortress (branch 1)

| Field | Content |
|---|---|
| Data source | html, server-rendered: `GET https://www.chalocinemas.com/showtimes?branch=<id>&date=<YYYY-MM-DD>`. The page's own branch selector and date pills build this URL (inline script `updateFilters`). One request per branch per day. |
| Login or CAPTCHA? | No, not for showtimes. Booking happens in a modal that needs the site's own login (`/auth/login`, cell number and PIN). The adapter must not touch it. |
| Branches | `<select id="branchSel">`: `1` Fortress Square Mall, `4` Central Park (2026-12-19). |
| Showtime horizon | The pills cover today to today + 6. Later dates also answer: `date=2027-01-01` returned *Dar-e-Nijaat* at 07:00 pm, while 2026-12-25 had nothing yet. |
| Volume measured | Branch 1: 2 films and 11 shows on 2026-12-20, 2 films and 11 shows on 2026-12-21, each day with its **own** show ids (49986–50002 and 50010–50038), so the days are not one repeated template. |
| Fields | Per film (`div.movie-card`): `h3.movie-title`; `.movie-genres` holds format and language ("2D • Urdu"); `img.movie-poster[src]` (site-relative); `.rating-value` ("7.7/10", IMDb-style); `.movie-year`. Per show (`a.showtime-badge`): `onclick="openBookingModal('<title>', '<h:mm am>', '<id>')"`. The id is per show. Times are 12-hour with lower-case am/pm. There is no hall/screen field. |
| Empty day | The text "No movies found for this date. Please select another date or branch." and no `div.movie-card`. |
| Seat data | Only through `/home/get_show_seats` inside the booking modal. robots.txt allows it, but it is part of the booking flow, so it is **not used** (seats.md ground rules). The adapter keeps `seats_allowed: false`. |
| Other endpoints seen | `GET /home/get_movie_schedule?movieName=&movieId=` (the modal's day list) returned `[]` without the site's session. Not needed and not pursued. |
| Booking link | No per-show URL exists, so the link goes to the showtimes page (`booking_url_template: https://www.chalocinemas.com/showtimes`). |
| Coordinates | `[74.3631271, 31.5323582]`: the Fortress Square Mall node in OpenStreetMap (node 5263722491). Wikipedia's Fortress Square coordinates (31°31′57″N 74°21′47″E) agree within about 15 m, and both lie west of Fortress Stadium (OSM 31.53178, 74.36606), as Wikipedia describes. The `/contact` page's Google Maps embed gives `!2d74.3605759 !3d31.5326157`. That is the map **centre**, not the marker, and it falls on a residential road about 240 m west of the mall, so it is not used. The owner still confirms the pin on a map, as for every venue. |
| Address | Contact page: "Shahrah-e-Quaid-e-Azam Road, Mian Mir Bridge, inside Fortress Stadium Circular Road, Lahore 54000". Phones 0334-4424256 and 0311-1124256. |
| Robots evidence | `https://www.chalocinemas.com/robots.txt` returns HTTP 404, which means allow all (RFC 9309). `/showtimes`, `/home/get_movie_schedule` and `/home/get_show_seats` are Allowed (snapshot_evidence.py, 2026-12-19). |
| Terms | `/terms` returns HTTP 404. The footer's "Terms of Service" link is dead, and only `/privacy` and `/cookies` exist. No terms page was found, the same as The Arena and CineGold (schedules.md). |
| Verdict | **Allowed** (robots), with no terms page. |
| Technical verdict | **Go.** Adapter `chalo` built and tested (2026-12-19); config in `scraper/config/cinemas.yml` with `enabled: false`. Waiting on the GitHub reachability dry run and owner approval. |
| Effort | S–M: about one day (adapter, fixture, tests). |

### After-midnight shows (resolved 2026-12-19)

Every day lists a "12:30 am" badge first, before 11:00 am. It could mean 00:30 on the page's date, or the late show of the page's business day (00:30 the next calendar day). The show ids settle it:

- Each screen's shows for a day are one consecutive run of ids in chronological order, 2 h 45 min apart.
- The "12:30 am" show is always the **last** id of its run, after that screen's 10:00 pm show:
  - 19 Dec: 49991 11:00 am … 49995 10:00 pm, then 49996 12:30 am;
  - 20 Dec: 49997–50001, then 50002 12:30 am;
  - 21 Dec: 50010–50014, then 50015 12:30 am.

So a time before 06:00 under date D starts on D + 1, the same rule as The Arena and CineGold Plex. The adapter (`adapters/chalo.py`) applies it, and `tests/unit/test_adapter_chalo.py` pins it against the captured fixture. Asking the cinema to confirm is still worthwhile, but it no longer blocks enabling.

### Parsing notes for the adapter

- Take the date from the request, not the page. The active pill is only present for today to today + 6, and a later date answers without one. When an active pill exists, assert that it equals the requested date; otherwise raise drift.
- Raise drift when:
  - there is no `div.movie-card` **and** no "No movies found" text;
  - a badge lacks `openBookingModal(...)`;
  - a time does not parse.
- Use the per-show id as the source showtime id and the title as the movie key, since the page has no film id. Strip the format suffix before TMDB matching ("Avengers: Doomsday" plus `2D • Urdu`).
- Shows are in PKT and naive. Convert to UTC in the shared pipeline as for the other adapters.
- Requests: up to 15 per branch per full run (today to today + 14), with an early stop after N empty days (as `schedules.py` does, `EMPTY_DAYS_STOP`).

### Shared infrastructure

The site footer links customer ticketing at `cloud.erpb2b.net/{LHRCGERP,ISLCGERP,KHICGERP}` and lists CineGold's Islamabad and Karachi phone numbers. Both sit in a booking modal that the page never opens: they are **template leftovers**, not Chalo's own back office.

Chalo's ticketing is a **separate instance** of the same vendor's product: Total Soft Tech's "Cine Master" (the vendor's apps include `com.totalsoft.chalo`, `com.totalsoft.cinegold` and `com.totalsoft.thearena`). Chalo's own customer portal is at `http://108.181.197.34:83/ChaloCinemaERP/CustomerTicketing/Login.aspx` (login only, not used). Same vendor, different operator: Chalo needs its own permission, and an agreement with CineGold or The Arena does not cover it.

The public showtime pages are different code from CineGold's, so the `schedules` adapter cannot be reused; Chalo has its own adapter (`chalo`).

## Chalo Cinema Central Park (branch 4)

| Field | Content |
|---|---|
| Status | Listed in the branch selector. No shows on 2026-12-19/20 (morning). **Shows from 2026-12-20**: Avengers: Doomsday 03:30, 06:15, 09:00 and 11:45 pm. Configured as `chalo-central-park-lahore` and enabled 2026-12-20 after GitHub dry run 50622881693 (robots.txt 404; 4 requests, all 200; 1 movie, 4 shows, 0 invalid, 9.1 s). |
| Address | Central Park Housing Scheme, Ferozepur Road, Lahore. The contact page gives no street address. Phones 0300-1124256 and 0333-8824256. |
| Coordinates | `[74.3766762, 31.3438118]`: the owner's Google Maps pin (2026-12-20), about 1 km west of Ferozepur Road (Kahna). Yandex org 217847169661 shows only a map centre 2.7 km south; not used. |
| Verdict | **CONDITIONAL.** Uses the same adapter. Add it as config only once shows appear and a map pin is confirmed. |

The branch selector on every page lists only two branches: `1` (Fortress) and `4` (Central Park). No other Chalo venue exists on the site.

Config to add once shows appear **and** a map pin is confirmed from an independent source (the `location` line is deliberately left as a placeholder that fails validation, so it cannot be enabled by accident):

```yaml
  - id: chalo-central-park-lahore
    chain: Chalo Cinemas
    name: Chalo Cinema Central Park
    city: lahore
    adapter: chalo
    branch: "4"
    fetch_mode: html
    base_url: https://www.chalocinemas.com
    booking_url_template: https://www.chalocinemas.com/showtimes?branch={branch}
    location: TODO  # [lng, lat], verified pin only
    address: Central Park Housing Scheme, Ferozepur Road, Lahore
    phone: "0300-1124256"
    enabled: false
    seats_allowed: false
    robots_policy: respect
    evidence: (copy the Fortress entry's evidence block, re-checked on the day)
```

Re-check: one GET of `/showtimes?branch=4` a week is enough. The adapter's empty-day stop means an enabled Central Park with no shows costs 3 requests a run, so it could also be enabled early, but an empty cinema card on the site is worse than none.

## Contact (for the late-night question, or if robots or terms change)

customersupport@chalocinemas.com · 0334-4424256 · 0311-1124256 (from the official site, 2026-12-19).

## Evidence

- https://www.chalocinemas.com/showtimes?branch=1&date=2026-12-20 (also 2026-12-21, 2026-12-25 and 2027-01-01; branch 4 on 2026-12-20 and 2026-12-26)
- https://www.chalocinemas.com/contact
- https://www.chalocinemas.com/robots.txt (404); https://www.chalocinemas.com/terms (404)
- Offline fixture: `scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/` (sanitized; cookies redacted)
- Tribune, 18 Mar 2025 (one screen temporarily shut): https://tribune.com.pk/story/2534873/pakistani-cinemas-shutting-down-at-an-alarming-rate

## GitHub dry runs and enabling (2026-12-20)

| Run | Time (UTC) | Result |
|---|---|---|
| 50606063162 | 09:12 | `blocked`: robots.txt ConnectTimeout ×3 (10 s each, retries 30 s and 90 s); nothing else requested |
| 50608437943 | 09:36 | `ok`: robots.txt 404 (allow all); 8 GETs of `/showtimes`, all 200, about 0.3 s each; 2 movies (both matched), 53 valid shows, 0 invalid, 17.9 s; no 403/429/challenge; no seat data |

The host (145.79.30.73) is Hostinger shared hosting, in the same block as CineGold and The Arena (145.79.26.253). Those also time out intermittently from GitHub runners. The site-down handling covers this: last good shows stay up, a warning, and the job fails only after 3 runs in a row. Enabled by the owner after the passing run. Watch the first 3 days (docs/adding-a-cinema.md step 9).
