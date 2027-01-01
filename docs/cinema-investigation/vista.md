# Vista HTML group (adapter B): Universal Cinemas, CineStar

Source: [cinema viability audit](../cinema-viability-audit.md) (2026-11-23), re-checked 2026-11-25 with `scripts/snapshot_evidence.py`.

## Universal Cinemas

| Field | Content |
|---|---|
| Data source | html: server-rendered Vista pages on `https://universalcinemas.com`. `/browsing/Cinemas/Details/<branch>` lists films and sessions (`<time datetime>`). No XHR/JSON for showtimes. |
| Login or CAPTCHA? | No |
| Showtime horizon | 4–5 days ahead |
| Seat data | None in the listing; would need the ticketing flow. Not pursued. |
| Branches | Emporium Mall, Lahore `8888` (in this draft); The Grand Mall, Multan `9999` (not yet investigated) |
| Booking link | `/Ticketing/visSelectTickets.aspx?cinemacode=<branch>&txtSessionId=<sessionId>` (seen in the session links of the details page, 2026-11-28) |
| Branch coordinates | Emporium Mall `[74.26677349646782, 31.467151031607372]` (map, by hand) |
| Robots evidence | `/robots.txt` redirects (→ `/browsing/robots.txt` → `/Browsing/General/Error`) to an HTML error page served as HTTP 200. That is a soft 404, so treated as missing → allow all. `/browsing/Cinemas`, `/browsing/Cinemas/Details/8888`, `/browsing/Movies/NowShowing` Allowed (2026-11-25). |
| Terms | `https://universalcinemas.com/browsing/General/TermsAndConditions` (sha256 `f802691c…8b8b206`, 2026-11-25). Ticketing terms only; nothing on automated access found (audit 2026-11-23; owner re-read 2026-11-25: no such clause). |
| Verdict | **Allowed** |
| Technical verdict | **Go** (runner probe passed 2026-11-25) |
| Effort | M (HTML parsing; same adapter serves CineStar) |

### Adapter notes

- If the site ever serves a real robots.txt, the canary sees the hash change from `null` and re-evaluation is required.
- The canary must check the expected page structure: a hijacked or changed domain must show as drift, never be published.

## CineStar

Use `cinestar.pk` only; the old `cinestar.com.pk` domain is a gambling site.

| Field | Content |
|---|---|
| Data source | html: same Vista pages as Universal on `https://cinestar.pk`; `/browsing/Cinemas/Details/<branch>` |
| Login or CAPTCHA? | No |
| Showtime horizon | 3–4 days ahead (audit: sessions 23–26 Nov) |
| Seat data | None in the listing. Not pursued. |
| Branches | Township, Lahore `0005` (in this draft; name confirmed on the page 2026-11-25); Xinhua Mall, Lahore `0001`; `0002`; Xin Mall, Sargodha `0000000006` |
| Booking link | Same Vista pattern: `https://cinestar.pk/Ticketing/visSelectTickets.aspx?cinemacode=0005&txtSessionId=<id>` (seen in the session links, 2026-11-28) |
| Branch coordinates | Township `[74.31080216763247, 31.450402964635277]` (map, by hand) |
| Robots evidence | `/robots.txt` redirects to an HTML error page served as HTTP 200 → soft 404 → allow all. `/browsing/Cinemas`, `/browsing/Cinemas/Details/0005` Allowed (2026-11-25). |
| Terms | `https://cinestar.pk/browsing/General/TermsAndConditions` (sha256 `7c6220b7…2d11d8080`, 2026-11-25). Ticketing terms; nothing on automated access found (audit 2026-11-23; owner re-read 2026-11-25: no such clause). |
| Verdict | **Allowed** |
| Technical verdict | **Go** (runner probe passed 2026-11-25) |
| Effort | S (reuses the Universal adapter) |

## Adapter (P2-01, `scraper/src/moviespk_scraper/adapters/vista.py`)

One GET per branch per run: `/browsing/Cinemas/Details/<branch>` (fixtures captured 2026-11-28 in `scraper/tests/fixtures/<cinema>/2026-11-28/`).

| Item | Source on the page |
|---|---|
| Film | `div.film-list > div.film-item` with `data-movie-id` (local key) and `h3.film-title`; items without `a.session-time` are coming soon and skipped |
| Rating | `img.rating-image` src `…/RatingIconGraphic/<rating>` (M, U, G, PG, R as published) |
| Start time | `a.session-time > time[datetime]`, naive PKT. A show after midnight is listed under the previous evening's `h4.session-date` heading, but `datetime` already has the real date (Sanjog `2026-11-29T00:00` under "Saturday, 28 November 2026"). A `datetime` that is neither the heading's date nor the early hours of the next day is drift. |
| Session id | `txtSessionId` in the session link; its `cinemacode` must equal the branch |
| Hall, format, language | the session's icon `img[alt]`: `3DX` → 3D (Universal's 3D branding), `Urdu`/`Japanese`/… → language (`ENG DUBBED` → English), an evening (`Fri Night`, `.Sunday Night`, `LATE NIGHT SHOW`) → ignored, anything else is the hall (`Screen-9`, `Gold`, `Diamond 11`, `SUPER ULTRA`, `Screen 1`…). Two different hall names → hall unknown. CUE prints the icons above a group of links instead of on them; they then describe every link in the group (`cue.md`) |

Drift (`SchemaDriftError`, page saved as `cinema-details.html`): non-200, no `div.film-list` or `div.film-item`, a film with sessions but no id or title, a session without `txtSessionId` or a parseable naive `datetime`, an unparseable or empty heading, a session block with no heading before it in its film, another cinema's code.

**Date headings (2026-12-20).** Universal and CineStar print an `h4.session-date` in every `div.session` (all 6 fixtures: 125 blocks, none without one). CUE Cinemas, on the same Vista build, prints it only in the first block of a day; the other blocks of that day (one per screen or format) have none. A block without a heading therefore inherits the previous block's heading **within the same film**. The heading resets for each film. The heading only cross-checks each session's own `time[datetime]`, which is what gives the show its date, so an inherited heading can never move a show to another day: a carried-over heading from a different day fails the check above and is drift. Tests: `tests/unit/test_adapter_vista_headings.py`. CUE Gulberg is configured as `cue-gulberg-lahore` (2026-12-20, terms verdict Allowed by the owner): see `cue.md`.

Live dry runs 2026-11-28: Universal 23 films / 97 shows, CineStar 9 films / 20 shows, 0 invalid. Both enabled.

## Runner reachability (P0-09)

2026-11-25T13:19Z, GitHub-hosted `ubuntu-latest`, real User-Agent, one GET per venue after robots.txt. (robots.txt 200 is the HTML error page after redirects, i.e. the soft 404.)

| Venue | robots.txt | Main GET | Bytes | Challenge page | Result |
|---|---|---|---|---|---|
| `universal-emporium-mall-lahore` (`/browsing/Cinemas/Details/8888`) | 200 (soft 404) | 200 | 174783 | no | reachable |
| `cinestar-township-lahore` (`/browsing/Cinemas/Details/0005`) | 200 (soft 404) | 200 | 64699 | no | reachable |

## Seat status (2026-12-05)

- **Listing page:** no seat counts. The page template leaves room for a second class on show
  links (`class="session-time "`); on 2026-12-05 none of 565 live show links (CineStar 57,
  Universal 508) had one, so whether sold-out shows are marked is unknown. The scraper now
  watches for markers and opens a `[digest] seat marker seen` issue the first time one
  appears (P2-02 follow-up). The "SoldOut" text in the page is a quick-tickets message
  string, not data.
- **Ticket-booking flow** (`/Ticketing/visSelectTickets.aspx`): not used. Seat maps sit
  behind ticket selection, which starts an order and can hold seats, and needs several
  requests per show.
- **Terms re-read 2026-12-05** (`/browsing/General/TermsAndConditions`, both sites): ticket
  purchase terms only (seat allocation, ticket limits, minimum seats per show, refunds);
  nothing on automated access or data use, as in P0-08.
- **Data service** (`/WSVistaWebClient/OData.svc`), checked 2026-12-05 with the owner's
  approval, one request per address per site, scraper user agent:
  - service root → **404**, OData error "No HTTP resource was found that matches the request
    URI" (Universal and CineStar alike: the Vista service is installed);
  - `$metadata` → **404**, same error: the service describes no data publicly.
  - **Result:** no documented public seat source. Not probed further: guessing undocumented
    addresses is not reading published data. Universal and CineStar keep "Seat status not
    available"; the passive marker watch stays on. The remaining route is to **ask the
    cinemas** for seat data or API access (contact from `docs/cinema-investigation/`), and
    to record any permission in `cinemas.yml` (`permission_ref`).
- **robots.txt:** both sites redirect `/robots.txt` to an error page (no rules).

## Coming soon (design.md M34)

`GET /Browsing/Movies/ComingSoon` (`#movies`): title, link and release date per film. Universal 13 entries and CUE 9 on 2027-01-01. CineStar's site is offline, so it has no `upcoming_path`.
