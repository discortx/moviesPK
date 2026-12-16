# Group C: schedules platform (The Arena, CineGold Plex)

Adapter: `scraper/src/moviespk_scraper/adapters/schedules.py` (added 2026-12-05). Desk audit:
`docs/cinema-viability-audit.md` rows 18–23 (VERIFIED VIABLE).

| Fact | Value |
|---|---|
| Sites | `https://thearena.com.pk`, `https://cinegoldplex.com` (same platform: both load `/assets/public/js/custom/show_times.js`) |
| Schedule source | `POST /api/get_schedules` with `branchId`, `showDate` (`YYYY-MM-DD`), and `loungeId` at CineGold: the request their own schedule pages make on load and on every day/branch/lounge click. Read-only. |
| GET alternative | None complete: The Arena's `/weekly_schedule` page carries no times; CineGold's `/showtimes` page carries only the default tab (one branch, lounge and day). Used as a cross-check: CineGold's default tab equals our POST answer (2026-12-05). |
| Answer | JSON `{status, message}`; `message` is an HTML fragment: The Arena a `table.showtimes-table`, CineGold `div.movie-section` blocks. "No Schedule Available!" = no shows (Arena `success`, CineGold `warning`). |
| Days | From today, one request per day (per lounge at CineGold), up to today + 14 (`FETCH_DAYS`), stopping after 3 days in a row with no shows (`EMPTY_DAYS_STOP`; since 2026-12-16, a fixed 7 days before). On 2026-12-16 The Arena published 16–24 Dec (12 requests per branch, stopping on the 27th) and CineGold about 3 days (5–6 days of requests per lounge). Worst case per run: The Arena 3 x 15 = 45, CineGold (2+2+3) x 15 = 105 (plan §10.6 ceiling: 150 per site per run). |
| Past shows | Both sites list the whole day; shows older than now − 2 h are dropped in the adapter (the validator's window), so they are not counted as invalid. |
| Late night | A time before 06:00 under a day is that night's show (next calendar day), e.g. The Arena's "12:00 AM". |
| robots.txt | The Arena: `User-agent: * / Allow: /` (sha256 cb6c0d18…); CineGold: none (HTTP 404) → allowed. `/api/get_schedules` Allowed on both (snapshot 2026-12-05). |
| Terms | No terms page found on either site (audit; re-checked 2026-12-05). |
| Seats | Not published. "Seat status not available". |
| Booking | The Arena: app only; CineGold: a login page for all shows. "Book" links to the cinema's schedule page. |

## Branches (2026-12-05)

| Cinema | Branch | Lounges (id → name) | Address (contact page) |
|---|---|---|---|
| The Arena Bahria Town Islamabad | 1 | none | Road A, Phase IV, Bahria Town, Islamabad |
| The Arena Bahria Orchard (Lahore) | 2 | none | Phase 1, Bahria Orchard, Raiwind Road, Lahore |
| The Arena Bahria Town Tower (Karachi) | 3 | none | 8th–9th Floor, Bahria Town Tower, Tariq Road, Karachi |
| CineGold Plex Bahria Town Islamabad | 2 | 4 Gold, 3 Red | Main Boulevard, Garden City, near Phase 7, Bahria Town, Islamabad |
| CineGold Plex Bahria Town Lahore | 1 | 1 Gold, 2 Red | Sector F, Bahria Town, Mohlanwal, Lahore |
| CineGold Plex Bahria Town Karachi | 3 | 6 Gold, 7 Red, 8 Platinum | Midway Commercial B, Phase 1, Bahria Town, Super Highway, Karachi |

Placement notes: both Bahria Town "Islamabad" cinemas are geographically nearer Rawalpindi's
centre; they are filed under Islamabad as the chains list them ("Near me" uses real
distance). Bahria Orchard (25.6 km), CineGold Lahore (26.1 km) and CineGold Karachi (36.1 km)
are beyond their city's 25 km default radius, which the site does not use for placement.

## Fixtures

Captured by running the adapter live through the recording client
(`scripts/capture_fixture.py`, `CAPTURE_BY_RUNNING`): each manifest entry carries `method`
and `form`, and `--offline` replays it by method, URL and form.
