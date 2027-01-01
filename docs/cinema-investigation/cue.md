# CUE Cinemas (adapter `vista`)

## Terms verdict: owner decision (ADR-0001 §3)

| Field | Content |
|---|---|
| Date | 2026-12-20 |
| Decided by | the project owner |
| Terms page | https://cuecinemas.com/Browsing/General/TermsAndConditions, sha256 `e3cb0378b3e16e613461239175bdb8f1e4b62d0c74d242032967113c156f660f` (normalized text, unchanged since 2026-11-23) |
| Clause reviewed | "Website Services are to be employed solely for their designated purposes and in the prescribed Manner" |
| Earlier verdict | Unclear (2026-11-23 audit; Phase 1–3 research) |
| **Verdict** | **Allowed.** The owner read the clause and found it acceptable for reading the public showtimes page, as with Universal's terms review (#552, #553, #569). The clause names no automated access, scraping or reuse restriction. |
| robots.txt | HTTP 404 → everything allowed (re-checked 2026-12-20) |
| Consequence | `robots_policy: respect` (no `permission_granted`: no permission was asked for or given). The canary re-checks the terms hash; any change opens a `terms-changed` alert for the owner to review again. |

## CUE Cinemas Gulberg (branch 1001)

| Field | Content |
|---|---|
| Data source | html: `GET https://cuecinemas.com/browsing/Cinemas/Details/1001`, the same Vista build as Universal and CineStar (`docs/cinema-investigation/vista.md`) |
| Structure difference | `h4.session-date` only in the first `div.session` of each day; the other blocks of that day inherit it within the same film (#572) |
| Hall, format, language | The icons are never on a show link. They stand once above each group of links (`div.session-times > div.session-attributes-list > img[alt]`) and describe every link in it: `3D` + `MAXIMUS`, `SCREEN 6` + `Urdu`. Read since 2026-12-31. Before that every CUE show was 2D without a hall, so one film at the same time in several halls was one showtime: on 2026-12-31, 193 sessions made 167 showtimes. A group that names two halls (`PLATINUM 7` + `PLATINUM 8`) leaves the hall unknown, and an evening (`.Sunday Night`) is not a hall. |
| Fixture | `scraper/tests/fixtures/cue-gulberg-lahore/2026-12-20`: 7 movies, 249 shows over 14 days, 0 invalid; shows after midnight dated by `time[datetime]` (00:00–01:15 the next day) |
| Requests per run | 2 (robots.txt + one details page) |
| Seats | not used (`seats_allowed: false`) |
| Booking link | `/Ticketing/visSelectTickets.aspx?cinemacode=1001&txtSessionId=<id>` (the cinema's own flow; never requested) |
| Location | `[74.350969, 31.530188]`: Yandex Maps and Mindtrip agree within ~10 m; about ±250 m on Main Boulevard. The cinema's own pin (31.582, 74.3293) is 6 km away in the old city and is not used. |
| Status | **Enabled** 2026-12-20 by the owner after GitHub dry run 50612506430: robots.txt 404, 1 page request (200), 7 movies, 248 valid shows, 0 invalid, 7.2 s, no blocks. Watch the first 3 days (`docs/adding-a-cinema.md` step 9). |

## Coming soon (design.md M34)

`GET /Browsing/Movies/ComingSoon`, the Vista page (see vista.md): 9 entries on 2027-01-01.
