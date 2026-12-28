# 12 · Reading five different kinds of cinema site

An adapter translates one site's conventions into [RawMovie and RawShowtime](../../scraper/src/moviespk_scraper/adapters/base.py). For example, one cinema gives the calendar date directly. Another puts a 1 am show under the previous evening. Those differences must be resolved before [shared normalization](17-data-lifecycle-and-business-rules.md).

All five [registered adapters](../../scraper/src/moviespk_scraper/adapters/registry.py) have implementations. The [cinema register](../../scraper/config/cinemas.yml) has **27 enabled entries**, all with `robots_policy: respect` and `seats_allowed: true`, subject to a separate runtime switch. These are configuration facts. No live permissions or current listing availability were checked. IDs below are strings. Leading zeros matter.

| Adapter | Site | Configured ID → branch |
| --- | --- | --- |
| cinepax | web.cinepax.com | cinepax-packages-mall → 0000000014, cinepax-world-trade-center → 0000000011, cinepax-ocean-mall → 0000000002, cinepax-amanah-mall → 0000000012, cinepax-jinnah-park → 0000000003 |
| cinepax | web.cinepax.com | cinepax-hotelone → 0000000004, cinepax-boulevard-mall → 0000000010, cinepax-mall-of-sialkot → 0000000013, cinepax-nayyar-mall → 0000000009, cinepax-kings-mall → 0000000006 |
| vista | universalcinemas.com | universal-emporium-mall-lahore → 8888, universal-grand-mall-multan → 9999 |
| vista | cinestar.pk | cinestar-township-lahore → 0005, cinestar-xinhua-mall-lahore → 0001, cinestar-dha-raya-lahore → 0002, cinestar-xin-mall-sargodha → 0000000006 |
| vista | cuecinemas.com | cue-gulberg-lahore → 1001 |
| schedules | thearena.com.pk | arena-bahria-town-islamabad → 1, arena-bahria-orchard-lahore → 2, arena-bahria-town-tower-karachi → 3 |
| schedules | cinegoldplex.com | cinegold-bahria-town-islamabad → 2, cinegold-bahria-town-lahore → 1, cinegold-bahria-town-karachi → 3 |
| nueplex | nueplex.com | nueplex-dha-karachi → 1, nueplex-askari-iv-karachi → 2 |
| chalo | www.chalocinemas.com | chalo-fortress-lahore → 1, chalo-central-park-lahore → 4 |

For every reader, `RunContext.fetch` or `post_form` passes the configured policy and delay to the [shared cinema client](11-scraper-architecture.md). A selector such as `div.movie-card` means “find a div element with this class.” The HTML readers use Lexbor through selectolax to parse returned markup. They do not run the site's JavaScript. Neither a login nor a checkout request is part of these adapters. Their `fetch_seat_status` methods return None. The optional Vista sweep is separate.

## A · Cinepax

[CinepaxAdapter](../../scraper/src/moviespk_scraper/adapters/cinepax.py) uses two JSON lists. JSON represents nested fields and lists directly, so no page selectors are necessary.

1. `_payload` requests `GET /api/movies?cinemaId={branch}` and `GET /api/advance-booking?cinemaId={branch}`. Each must return 200 and a list. `_check` checks film ID, title, screen dictionary, session lists and required string fields. It checks the branch when included. Failure of either list prevents a half-programme from being published.
2. `_merge` retains first film and screen metadata, joins sessions by screen and keeps each session ID once across both lists. The combined payload stays on the cinema context for the second pass. Optional movie data include minutes from duration, genre, description, release date and rating.
3. `_starts_at` checks a timezone-free `showtime` against `calendarDate`. The calendar date wins over the business day convention for late-night shows. A mismatch raises drift. Include today through the requested last local date. The hall comes from session screenName or the enclosing key, format from screen type. Sort by time, hall and title.
4. The booking template uses `/pages/booking.html` with filmCode, movie, cinemaId and cinema. The link identifies a film and branch even though the adapter also knows a session ID. `build_booking_url` encodes values and returns no link when a required value is missing. The adapter reads nonnegative integer `seatsAvailable` only with the switch enabled and `allowTicketSales` exactly true, defaulting to true if absent.

Evidence includes the cinema site's terms endpoint and listing paths. [Packages Mall's later recording](../../scraper/tests/fixtures/cinepax-packages-mall/2026-12-16/manifest.json) adds useful advance-sale coverage. [Unit tests](../../scraper/tests/unit/test_adapter_cinepax.py) check merging, wrong branches, malformed responses, late nights, paused seats and booking encoding. There is no general page-number loop.

## B · Vista at Universal, CineStar and CUE

[VistaAdapter](../../scraper/src/moviespk_scraper/adapters/vista.py) reads `GET /browsing/Cinemas/Details/{branch}` once for regular listings. The configuration includes terms evidence and separate QuickTickets paths. The class comment mentions only two brands, but the register also selects it for CUE.

1. `_parse` requires `div.film-list` with `div.film-item` children. Ignore films without `a.session-time` links. Read `data-movie-id`, `.film-title` and optional certification from the rating icon path. Check `data-cinema-id` when present.
2. Within each film, `div.session` groups have an English date heading `h4.session-date`. CUE can omit repeated headings, so later blocks inherit the last date within that film. A missing first date, invalid heading or session link outside a block triggers drift.
3. `_session` checks `txtSessionId` and any `cinemacode` in the link. The timezone-free `time[datetime]` must be on the heading day or the next day before 06:00. Use this actual timestamp. Icon alternative text supplies format (including 3DX mapped to 3D), language and the first remaining non-status label as hall. Grouped fallback labels can support a private flag check without changing the hall already classified.
4. Filter to the inclusive day range. Build `/Ticketing/visSelectTickets.aspx` with branch and session ID. Unusual classes or non-link session elements become observations for review. They do not prove that a session sold out. New markup can still cause missing shows.

[The CUE recording](../../scraper/tests/fixtures/cue-gulberg-lahore/2026-12-20/manifest.json), [Vista tests](../../scraper/tests/unit/test_adapter_vista.py) and [heading tests](../../scraper/tests/unit/test_adapter_vista_headings.py) illustrate date inheritance, marker changes, invalid links and icon handling.

### Optional Vista flag checks

[availability.vista_flags](../../scraper/src/moviespk_scraper/pipeline/availability.py) requires enabled observations, a branch and allowed evidence for both `/Browsing/QuickTickets/Movies` and `/Browsing/QuickTickets/Sessions`. It uses form POST with Cinemas, then Movies and ShowTypes from actual film IDs and listing icon labels. It matches unique session IDs, film keys, timestamps in milliseconds and labels. Only unambiguous Boolean SoldOut signals survive. Contradictory signals are discarded. The sweep stops before another call once 40 calls are reached or less than 45 seconds remain. Handled errors log `seats.partial` and preserve the regular schedule. This data is private.

## C · The Arena and CineGold Plex

[SchedulesAdapter](../../scraper/src/moviespk_scraper/adapters/schedules.py) reads `POST /api/get_schedules`. The form carries branchId and showDate in year-month-day order. CineGold adds loungeId for each configured lounge, whose name becomes the hall. The Arena has no configured lounge breakdown.

`parse_schedule` requires a JSON object with a string `message` containing HTML. Success or warning with “No Schedule Available” is an empty day. Unexpected statuses and unknown layouts raise drift.

| Layout | Extraction |
| --- | --- |
| Arena | `table.showtimes-table tr.showtime-item` contains a poster alt title with a heading fallback. The last heading suffix supplies format and language. Read `td.movie_times .showtime-btn` with `.showtime-time` or older plain spans. A button without a readable clock fails. |
| CineGold | `div.movie-section` contains `.show-popup-title p`. Remove the trailing `span.watch-lang` label from the title, split that label into format and language, then read `.showtime-timings li` clocks. |

Try up to 15 local dates beginning today. Three consecutive days without shows across all lounges end collection, which can miss releases after longer gaps. A clock before 06:00 belongs to the next date. Drop entries older than two hours before validation. Filter the requested last day after conversion. The first occurrence of a title supplies movie-level language. Per-screening labels may be observed privately. Links point to `/weekly_schedule` or `/showtimes`. The stored configuration has no terms URL for these providers.

Compare the [Arena fixture](../../scraper/tests/fixtures/arena-bahria-orchard-lahore/2026-12-05/manifest.json) and [CineGold fixture](../../scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/manifest.json). [Schedule tests](../../scraper/tests/unit/test_adapter_schedules.py) cover both layouts, newer buttons, gaps, POST matching and robots decisions.

## D · Nueplex

[NueplexAdapter](../../scraper/src/moviespk_scraper/adapters/nueplex.py) must remember a branch while reading multiple pages. The two branches can be processed concurrently, so `isolate_cookies` prevents the shared client from mixing their choices.

1. `POST /branch` with branch ID. Extract an anonymous PHP session cookie and parse `movieCinema` hall names from JSON. Keep the cookie within this cinema's requests.
2. `GET /` with the session. `parse_dates` reads `select#dateShowTime option` values like `2026-Dec-06`. Sort and deduplicate published days, which can have gaps. A missing session, empty hall set or missing date options suggests a broken selection.
3. For each listed date in range, `POST /showtime.html` with showDateTime and both showMovie and showCinema set to All. In `div#show` follow `div.cinema-heading h5` then `li.show-time-li`. Reject unknown halls and shows preceding a hall. Read title from h4, time from span.time and format and possible rating from labels. An explicit late-night date must be that day or the next. Without it, clocks before 06:00 roll forward. Drop shows over two hours old.
4. A nonempty date window yielding no shows is drift. Optional listing labels remain private. The link is the homepage. The register includes a terms URL on the www host.

**Window detail.** [The runner](../../scraper/src/moviespk_scraper/runner.py) calls `list_movies` first. That calls `_shows` with 7, using a strict upper bound. `list_showtimes(days=14)` then reuses the same cache without a days key. In this path only the first seven calendar dates are requested, even though an after-midnight screening can fall on another date. See [DHA recording](../../scraper/tests/fixtures/nueplex-dha-karachi/2026-12-05/manifest.json) and [tests](../../scraper/tests/unit/test_adapter_nueplex.py) for branch isolation, redirects, missing cookies and date parsing.

## E · Chalo

[ChaloAdapter](../../scraper/src/moviespk_scraper/adapters/chalo.py) requests `GET /showtimes?branch={branch}&date={YYYY-MM-DD}` for up to 15 dates, stopping after three empty days. The saved evidence has no terms URL. It reads only the public page.

- `parse_day` verifies exactly one selected branch in `select#branchSel`. An active date pill, if present, must agree with the requested date. This accommodates requests beyond the visible strip.
- Each `div.movie-card` needs `h3.movie-title` and `a.showtime-badge`. Parse the text of the onclick attribute for the modal's title, clock and numeric show ID without running the modal. Verify title agreement and unique show IDs across days. Take the recognized format from `.movie-genres`. Its language label is considered unreliable. No hall is supplied.
- Clocks before 06:00 roll forward. Drop shows older than two hours and apply the last-day limit. Link to `/showtimes?branch={branch}`. No login-only seat or booking requests are made. Optional explicit labels remain private.
- Missing cards are accepted only with the site's explicit no-movies message. If every fetched day is empty before past-time filtering, set `listing_confirmed_empty`. This affects the 24-hour guard only when the database has no upcoming shows and there is positive history.

[Fortress recording](../../scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/manifest.json) and [tests](../../scraper/tests/unit/test_adapter_chalo.py) cover escaped titles, late shows, empty days, malformed cards and robots. There is no equivalent dedicated Central Park recording in this snapshot.

## What the recordings establish

The [fixture tree](../../scraper/tests/fixtures) has 27 manifests across 26 cinema IDs, including two dates for Cinepax Packages Mall. Manifests map requests to saved bodies, which were inspected structurally. Snapshot tests compare parser output with expected rows and constructed cases simulate changed markup. These recordings establish historical examples only. No tests or website requests were performed here.

[listing_seats.py](../../scraper/src/moviespk_scraper/adapters/listing_seats.py) accepts an unambiguous numeric label or count attribute scoped to a show. Its status reader looks for explicit visible labels such as “house full” or “sales closed” and ignores hidden status elements, comments and class-name guesses. The presence of this extraction logic does not show that any particular site supplies those labels. See [public versus private inventory](17-data-lifecycle-and-business-rules.md).
