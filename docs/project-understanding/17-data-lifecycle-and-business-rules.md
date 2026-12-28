# 17 · What changes, what stays and what disappears

Three different questions matter when reading a listing. Did a cinema publish it? Did a recent run see it? Would the public API include it for this date and city? Those answers can differ. For example, a show can still be stored for several days after it ends, while the website's current-day list has already moved on.

## Source of truth

The writer column identifies the intended application path visible in source. Actual account permissions could be different. The API and web app consume these records. They do not own the schedule.

| Information | First source | Stored or derived form | Writer or authority |
| --- | --- | --- | --- |
| City names, centers and default radii | [cities.yml](../../scraper/config/cities.yml) | [cities.json](../../shared/constants/cities.json) | Human review then [gen_constants.py](../../scripts/gen_constants.py) |
| Branch identity, location, evidence, eligibility and links | [cinemas.yml](../../scraper/config/cinemas.yml) | `cinemas` plus private configuration | Configuration owner and [sync_cinemas](../../scraper/src/moviespk_scraper/pipeline/sync_cinemas.py) |
| Show, time, format and optional hall | Cinema listing | `showtimes` plus copied display fields | Full scraper, reconciliation and expiration |
| Film identity and descriptive fields | Cinema title, reviewed mappings and TMDB | `movies` and `movie_aliases` | [Matcher](13-tmdb-integration.md), manual YAML, upsert and maintenance |
| Booking destination | Configured template and cinema IDs | `showtimes.bookingUrl` when constructible | Adapter plus full write. Booking itself belongs to the cinema. |
| Public seat evidence | Eligible Cinepax sessions | `showtimes.seats` | Full scraper only in this pipeline |
| Other availability observations | Listing elements, optional Vista flags and reviewed local exports | Private coverage JSON and rendered dashboard | Reporting functions and workflow artifacts |
| Poster and backdrop | TMDB or configured fallback art | R2 objects and movie references, copied poster stem on shows | [ImageStep and maintenance](14-cloudflare-r2-storage.md) |
| Health, run history and monitoring | Runner, canary and provider responses | `cinemas.health`, `scrape_runs`, logs and issues | Health service, canary and alerter |
| Recovery snapshot | Three durable collections | Compressed arrays plus manifest | [Export job](../../scraper/src/moviespk_scraper/services/export.py) and separate restore tooling |

### Registering a place

A city needs a unique slug that does not collide with a reserved web path, a name, a center in longitude then latitude order and a default radius of 5, 10, 25 or 50 km. The [vocabulary](../../scraper/src/moviespk_scraper/models/vocab.py) bounds longitude to 60.8–77.9 and latitude to 23.6–37.1. Regeneration produces the shared JSON used beyond the scraper. A city entry alone creates no showtimes.

A cinema refers to that slug. It needs a stable ID, chain, known adapter and matching fetch mode, source, location, contact and display fields as applicable, policy evidence and enablement. Existing adapters use branch strings. Verify saved examples and approval before enabling a new branch. A writing full run stores coordinates as a GeoJSON Point and initializes facilities and unknown health on insert. Optional phone and booking template are removed when absent. Existing health survives the sync. Missing or disabled entries are disabled without deleting history. The separate [purge tool](../../scripts/purge_cinema.py) is destructive.

## From text to a validated show

1. [normalize_text](../../scraper/src/moviespk_scraper/pipeline/text.py) applies Unicode NFKC, trims edges and collapses spaces. This regularizes equivalent text representations without translating a title. [parse_title](../../scraper/src/moviespk_scraper/pipeline/normalize.py) extracts leading age markers, known bracketed descriptors and trailing format labels. For example, `18+ Silver Kite (3D) [Urdu]` yields a film title, certification, format and language. A bracket containing unfamiliar words remains part of the title.
2. Explicit format text has precedence. Missing format falls back to title markers then 2D. Unknown nonempty format yields OTHER. Known formats are 2D, 3D, IMAX and 4DX. Spoken-language recognition prioritizes dubbing and excludes the subtitle language. Codes are ur, en, pa, hi, ps, sd and other. The genre mapper splits multiple values, maps synonyms such as sci-fi to science-fiction and deduplicates. Unknown genres become other. See [genre list](../../shared/constants/genres.json).
3. [The local clock](../../scraper/src/moviespk_scraper/core/clock.py) uses Pakistan Standard Time, five hours ahead of UTC. A timestamp without a time zone is interpreted as local. Convert to UTC and drop fractions of seconds. A synthetic show at 00:30 on 2 January 2027 is stored as `2027-01-01T19:30:00Z`. It belongs to the **2 January** local tab. Adapters resolve the after-midnight convention first. See [site differences](12-cinema-specific-scrapers.md).
4. [validate](../../scraper/src/moviespk_scraper/pipeline/validate.py) removes markup from display text, caps titles at 200 characters, synopsis at 2,000 and hall at 60. It drops runtimes outside 30–300 minutes, negative availability and nonpositive totals. It requires nonempty show title and title key, recognized format and language, time-zone-aware start, a later end if supplied and an optional booking URL starting with HTTP or HTTPS of at most 2,048 characters. The URL check here is a prefix check.
5. Keep shows from two hours before the run through 16 days after it, inclusive. That allows time around the normal publishing range and late shows. Rejected rows are counted by first validation reason. More than 20% invalid fails this cinema before its schedule is written. Exactly 2 of 10 fails **rows** but passes the rate check. Three of ten stops publication.

## When low numbers should prevent a write

[guard_reason](../../scraper/src/moviespk_scraper/pipeline/reconcile.py) reads the cinema's history through [repositories.py](../../scraper/src/moviespk_scraper/db/repositories.py). These rules operate before matching, schedule upserts and reconciliation.

| Situation | Result |
| --- | --- |
| Zero valid shows and upcoming active records exist, history is absent or upcoming count is unknown | Fail the cinema. This includes a dry full run with zero shows. |
| Zero, no upcoming shows, and prior positive ok history | Accept an empty result unless the last positive success is known to be over 24 hours old. Explicit confirmation of an empty programme lifts only this time limit. No schedule writes, no refreshed success time and no closing of an earlier run alert. |
| Positive result with fewer than three previous positive ok full runs | Median check still warming up. |
| Positive result after warm-up | Compare against the median of up to seven prior positive ok full counts. Fail only when below half that median and also below half the active upcoming count, or when below half the median and the upcoming count is unavailable. |

For example, with a median of 80 and 30 active upcoming shows, a new count of 20 is small relative to history but still above the upcoming threshold of 15. A count of 10 fails both comparisons. The separate [canary](11-scraper-architecture.md) can flag a low result even when the writing guard passed.

## Why rerunning usually updates instead of duplicating

An **upsert** finds an existing record and updates it, or inserts a record when none exists. An **idempotent** identity rule lets a repeated observation find the same record. Timestamps and health logs can still change on every run.

- **Movie.** [upsert_movie](../../scraper/src/moviespk_scraper/pipeline/upsert.py) serializes movie writes within this process. Search by accepted TMDB ID first, then local key. A natural local key is an ASCII title slug with optional year. An empty ASCII result uses `movie-` plus eight digest characters. Colliding new slugs gain numeric suffixes from 2. An explicit local alias can select a different key. An existing document preserves its ID, slug and local key when it gains a TMDB ID. The branch's own film code does not serve as a global movie ID.
- **Alias.** Manual corrections are loaded from [aliases.yml](../../scraper/config/aliases.yml). A global database mapping uses the normalized title as ID. A cinema-specific one appends a vertical bar and cinema ID. New automatic and pending mappings are global. Confidence is rounded to one decimal. The upsert avoids overwriting manual mappings, repeating the same source or replacing auto with pending. See [match states and thresholds](13-tmdb-integration.md).
- **Show.** [showtime_id](../../scraper/src/moviespk_scraper/pipeline/ids.py) joins cinema ID, movie key, UTC start to seconds, normalized hall and format with vertical bars. A missing hall keeps its empty slot, for example `sample-venue|silver-kite-2027|2027-01-01T19:30:00Z||2D`. A SHA-1 digest gives a 40-character ID for record identification. Language, price, external session ID, seats and booking URL are outside this identity. Otherwise identical shows differing only in language can address the same record.
- **Copies.** `showtime_update` stores display fields from the cinema and movie directly on each show. These copies avoid repeated lookups. It sets active status, zero misses, observation time, seats and expiration. It derives end time from runtime and removes obsolete optional values when missing. `bulk_upsert` sends a group of operations with `ordered=False`. Other operations can succeed even if one fails. There is no all-or-nothing transaction covering the entire run.
- **Identity correction.** `relink_showtimes` checks that a row's old ID really corresponds to the old key. It inserts a rekeyed copy if needed, then deletes the old ID. A key change on the same movie document applies across cinemas. Moving from a different natural-key movie is limited to this cinema and excludes already matched source documents. A corrected alias is not a guarantee that every historical copy changes. Newly observed rows get their display blocks refreshed.

## If a show disappears

```mermaid
stateDiagram-v2
    [*] --> Active: First observation
    Active --> Missed: One eligible absence
    Missed --> Active: Seen again
    Missed --> Cancelled: Second eligible absence
    Cancelled --> Active: Same identity returns
    Active --> Expired: TTL cleanup
    Missed --> Expired: TTL cleanup
    Cancelled --> Expired: TTL cleanup
```

Missed is shorthand for an active document with one miss. Expired means removed. The two actual stored statuses are active and cancelled. After writing a valid nonempty schedule, `reconcile` considers only active shows for that cinema from run time through the latest start observed, inclusive. It increments unseen IDs and cancels at two misses. Failed collections, an accepted empty result and shorter horizons do not automatically cancel everything. A moved start time creates a new identity, so the old one can temporarily remain visible.

[Movie listings](../../api/src/routes/movies.ts) require enabled cinemas and active shows within the selected [local day](../../api/src/lib/dates.ts), starting no earlier than now for today. Search likewise checks upcoming shows. A movie can disappear from the list even while its document and slug remain. The inspected upsert sets `nowShowing` true. No matching reset to false was found in the scraper. Do not use this flag alone to establish current availability. `lastShowingAt` uses a maximum update, so removing a later screening does not move it backward.

## Availability has two separate uses

[seats_field](../../scraper/src/moviespk_scraper/pipeline/seats.py) is the public storage rule. Both the runtime switch and per-cinema approval must be on, and [publishes_seat_counts](../../scraper/src/moviespk_scraper/core/config.py) additionally requires Cinepax. A strictly positive integer means available. Zero stores the count and observation time with status unknown because sales might be closed. Missing, negative, Boolean or disabled input produces unknown without a count. The contract also permits filling and sold_out, but this writer does not derive either. Each full write replaces this block, including when disabled.

[coverage](../../scraper/src/moviespk_scraper/services/seat_report.py) produces a separate private schema version 2 when `MOVIESPK_SEAT_REPORT` is set and a selected cinema allows collection. It counts flags, counts, zeros, gaps and failed listings, includes observed evidence and selects upcoming screenings in a 48-hour window. A dry run may lack stored show IDs. The [full workflow](../../.github/workflows/scrape-full.yml) can retain the JSON and a rendered dashboard as artifacts.

[compare_exports](../../scraper/src/moviespk_scraper/services/seat_compare.py) optionally reads local JSON from `MOVIESPK_SEAT_EXPORT_DIR` after online collection. All seven [provider entries](../../scraper/config/seat-providers.yml) are disabled here. There is no automatic partner feed. The comparison requires a report under two hours old, an approved branch, unique session, fresh provider sample younger than twice the refresh interval, upcoming show within 48 hours and consistent totals. It checks a shared session ID or a reviewed title alias and screen, then matches title, start and any supplied screen, language and format. Ambiguity rejects the sample.

Complete maps require reviewed scope. They deduplicate by section, row and seat, skip decorations and reject conflicting cells. Generic unavailable seats cannot establish how many were sold. [Vista export conversion](../../scraper/src/moviespk_scraper/adapters/vista_inventory.py) also needs a single verified site and a unique operator mapping between show and session IDs. It rejects category-only totals and inconsistent counts. A partner allocation stays separate from public cinema availability.

## Freshness and retirement

| Clock | Meaning |
| --- | --- |
| `lastSeenAt` and seat `asOf` | Run reference time for an observed show and count. A cached response can be older than the latest write. |
| `health.lastRunAt` | A recorded attempt finished. Unknown is the initial health. Subsequent outcomes include ok, partial, failed, blocked and drift. |
| `health.lastSuccessAt` and `lastScrapedAt` | A positive full success can advance both. Empty listings and failures cannot. Over 18 hours without full success is a canary concern. The seat check uses six hours for publishing cinemas. |
| `expireAt` | Show start plus seven days, or run finish plus 30 days for run records. [TTL indexes](../../scripts/create_indexes.js) make deletion eligible at that time. Actual removal can lag, and depends on index installation. |
| `tmdbRefreshedAt` | At seven days a matched film is due for refresh when encountered again. |
| `lastShowingAt` | Older than 90 days can qualify a movie for [art and metadata cleanup](14-cloudflare-r2-storage.md). Unreferenced image cleanup is separate on UTC day one with a seven-day grace period. |

The [configuration check](../../scraper/src/moviespk_scraper/core/config.py) budgets seven days for metadata refresh, 90 until purge, one for maintenance and 60 for [export retention](../../.github/workflows/export.yml), or 158 days against a project ceiling of 180. The purge interval also has an absolute 150-day cap. These are planning bounds in code. They cannot prove actual deletion when runs fail, a movie lacks a qualifying timestamp or storage is unavailable. See [database reference](09-database-and-data-model.md) and [automation](16-cron-jobs-and-scheduled-automation.md).
