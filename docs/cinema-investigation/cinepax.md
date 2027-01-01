# Cinepax (adapter A: public JSON)

Source: [cinema viability audit](../cinema-viability-audit.md) (2026-11-23), re-checked 2026-11-25 with `scripts/snapshot_evidence.py`.

| Field | Content |
|---|---|
| Data source | json: `GET /api/cinemas` (branch list), `GET /api/movies?cinemaId=<branch>` (movies with sessions, today and the next day or two) and `GET /api/advance-booking?cinemaId=<branch>` (advance-booking sessions after that; added 2026-12-16) on `https://web.cinepax.com` |
| Login or CAPTCHA? | No |
| Showtime horizon | `/api/movies`: 2–3 days ahead. `/api/advance-booking`: weeks ahead for big releases (2026-12-16: to 1 Jan at all 10 branches) |
| Seat data | `seatsAvailable` count per session, inside the same `/api/movies` response (0 extra requests per show). Not enabled yet; decide under plan §10.6. |
| Branches | Packages Mall `0000000014`, World Trade Center `0000000011`, Ocean Mall `0000000002` (enabled in this draft); 7 more branches listed by `/api/cinemas` |
| Booking link | `/pages/booking.html?filmCode=<film id>&movie=<title>&cinemaId=<branch>&cinema=<name>` (per film, not per session) |
| Branch coordinates | See below; taken from a map by hand, `[lng, lat]` |
| Robots evidence | `/robots.txt` returns HTTP 404 → allow all (RFC 9309). `/api/cinemas` Allowed, `/api/movies` Allowed (2026-11-25); `/api/advance-booking` Allowed (robots.txt still 404, 2026-12-16) |
| Terms | `https://web.cinepax.com/api/cms/pages/terms` (sha256 `62dc051d…46a2d56`, 2026-11-25). Ticket sales, patron conduct, Lahore jurisdiction. No clause on automated access, bots or copying found (audit 2026-11-23; owner re-read 2026-11-25: no such clause). |
| Verdict | **Allowed** |
| Technical verdict | **Go** (runner probe passed 2026-11-25) |
| Effort | S |

## Branches

| id | Branch | City | `[lng, lat]` | Notes |
|---|---|---|---|---|
| `cinepax-packages-mall` | `0000000014` | Lahore | `[74.35692149646812, 31.47168923714777]` | |
| `cinepax-world-trade-center` | `0000000011` | Islamabad | `[73.15827985420117, 33.5215501394146]` | Giga Mall, GT Road |
| `cinepax-ocean-mall` | `0000000002` | Karachi | `[67.03598697114558, 24.82401989059472]` | City confirmed by map coordinates (audit had inferred it) |

## Adapter notes

Implemented in `scraper/src/moviespk_scraper/adapters/cinepax.py` (P1-06, 2026-11-25):

- **Two requests per branch per run:** `GET /api/movies?cinemaId=<branch>` and `GET /api/advance-booking?cinemaId=<branch>`, the two lists Cinepax's own home page loads (`static/script.js`: `buildMoviesApiUrl`, `loadAdvanceBooking`). Same shape; merged by film `id`, a `sessionId` kept once. Either list failing its checks fails the whole cinema. `/api/cinemas` is not needed.
- **Why the second list (2026-12-16):** the two lists never share a session: `/api/movies` holds today and tomorrow, `/api/advance-booking` everything after. Before this, every Cinepax branch showed nothing after tomorrow (Packages Mall: 14 shows listed, 91 more on Cinepax's site).
- **Late shows:** Cinepax files a show after midnight under the previous `businessDate` with `lateNight: true`. The start is `calendarDate` + the clock time of `showtime` (PKT → UTC in the normalizer). Fixture case: Ocean Mall, *Resident Evil*, 00:15 listed under 27 Nov → starts 2026-11-28 00:15 PKT. A `showtime` whose date disagrees with `calendarDate` is treated as drift.
- **Fields used:** film `id` (local key), `title`, `duration`, `genre`, `rating`, `description`, `releaseDate`; session `sessionId`, `showtime`, `calendarDate`, `screenName`, screen `type` (format), `seatsAvailable`. Posters, backdrops and cast are ignored (cinema artwork is never mirrored).
- **Drift:** a non-200 answer, non-JSON, a non-list, a film or session missing a required key, or a film from another branch → `SchemaDriftError`; the cleaned payload is saved to `debug/`.
- **Booking link:** per film and branch, not per session: `https://web.cinepax.com/pages/booking.html?filmCode={filmId}&movie={movieTitle}&cinemaId={branch}&cinema={cinemaName}` (owner-checked 2026-11-25). Without `cinema` the page shows the cinema name the visitor last browsed (it showed "AMANAH MALL" for a Packages Mall link), so `movie` and `cinema` are included, URL-encoded; `poster` and `rating` are left out. Checked in a private window (2026-11-25): the link shows PACKAGES MALL and its own screens (Screen 4, Platinum 2). A browser that has used the Cinepax site keeps showing its previously selected cinema's name in the header, but the showtimes listed are those of `cinemaId` (a Cinepax quirk, not ours).

## Runner reachability (P0-09)

2026-11-25T13:19Z, GitHub-hosted `ubuntu-latest`, real User-Agent, one GET per venue after robots.txt:

| Venue | robots.txt | Main GET | Bytes | Challenge page | Result |
|---|---|---|---|---|---|
| `cinepax-packages-mall` (`/api/movies?cinemaId=0000000014`) | 404 | 200 | 10561 | no | reachable |
| `cinepax-world-trade-center` (`…=0000000011`) | 404 | 200 | 6961 | no | reachable |
| `cinepax-ocean-mall` (`…=0000000002`) | 404 | 200 | 15312 | no | reachable |

## Coming soon (design.md M34)

`GET /api/upcoming` (the site's own JSON, no key): the fields of `/api/movies` with a `releaseDate` and no sessions. 13 entries on 2027-01-01. Read once per full run (`upcoming_path`), for the whole chain.
