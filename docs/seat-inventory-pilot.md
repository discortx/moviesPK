# Private screening inventory pilot

Run the full job with MOVIESPK_SEATS_ENABLED=true and MOVIESPK_SEAT_REPORT pointing to a private file. The existing full workflow already sets both values and retains the artifact for 14 days. The v2 report covers all validated listings. Each branch also has pilotScreenings for the first 48 hours, including screenings with no count. No extra fetch is needed.

Use reportedCounts + flagsOnly + unknown to reconcile showtimes. reportedFlags includes any flag accompanying a count. A zero count can mean closed sales. A false Vista flag does not establish availability. Check failedListings separately. The asOf value is the run reference time. The provider update time stays null unless supplied. Dry runs leave showtimeId null because the database movie identity is unavailable.

## Compare an approved export offline

From scraper/ with the package installed, use a local registry copy and sanitized JSON outside the checkout. The comparison reads local files only and writes a private JSON summary to stdout.

~~~sh
python -m moviespk_scraper.services.seat_compare /private/seat-coverage.json example /private/sample.json --registry /private/providers.yml
~~~

All entries in config/seat-providers.yml are disabled. Enable a local entry only after verifying the export permission, branch, ID semantics, inventory scope and refresh interval. An example registry for synthetic data follows.

~~~yaml
example:
  enabled: true
  branches: {"01": cinepax-packages-mall}
  shared_ids: true
  scope: allocation
  refresh_minutes: 60
~~~

Use shared_ids only when the provider uses the exact cinema session IDs. Otherwise set it to false and supply a movies mapping from provider title to reviewed listing title. These matches require an exact screen. Supply language and format when available. Use strings for identifiers and timezone-aware dates. The example timestamps must correspond to the fresh report under test.

~~~json
[{"branch":"01","session":"0002","movie":"Movie","screen":"Hall",
  "starts_at":"2026-12-21T00:30:00+05:00","updated_at":"2026-12-20T18:30:00Z",
  "available":0,"total":10,"held":2,"blocked":1}]
~~~

Include total, held, blocked and sold only when the provider confirms disjoint categories within one scope. Unknown fields are rejected. No provider HTML, credentials, customer details or booking links belong in these files. The listing report must be less than two hours old. Samples expire after two provider refresh intervals. Inspect rejected counts and compare matching rows by scope and timestamp before interpreting differences. The command never updates the website, database or scheduled scraping.

## Complete seat maps

Enable complete_maps in a reviewed provider entry only when the export describes every seat within its stated whole_screen or allocation scope. For a map record, keep the same screening identifiers and timestamps. Replace the count fields with the following fields.

~~~json
{
  "complete": true,
  "cells": [
    {"section":"Main","row":"A","seat":"01","state":"available"},
    {"state":"aisle"},
    {"section":"Main","row":"A","seat":"02","state":"held"}
  ]
}
~~~

The reader skips aisle and decoration cells. It counts each section, row and seat combination once. Conflicting states, unknown labels, partial maps and maps without seats are rejected. The other recognized seat states are sold, blocked and unavailable. Generic unavailable cells make the exact sold, held and blocked breakdown unknown. Only the aggregate counts enter the report. Keep input files private and outside the checkout.

## Full run integration

Set MOVIESPK_SEAT_EXPORT_DIR to a private directory containing one sanitized JSON array per approved source, named after the alphanumeric registry key, for example example.json. Both the seat report and seat collection must be enabled. The full job reads local exports after processing official schedules. Offline fixture replays ignore the directory. No remote fetch or booking request is made by the comparison. The partner results are separate from the official totals and database. Missing or invalid exports are recorded per provider. The production workflow has no export directory configured.

The Packages Mall fixture from 16 December 2026 exercises 34 screenings using shared session IDs and reviewed title aliases. It checks matching against the original Cinepax listing. Independent provider accuracy and inventory scope remain unverified.

## Direct site checks on 21 December 2026 PKT

This snapshot covers public listing responses and embedded page data. No seat selection, booking controls, customer accounts or payment endpoints were used. Bookme and EasyTickets used the scraper's normal HTTP fallback. Nueplex used the existing Excalibur branch and schedule requests.

| Source | Sample | Result |
| --- | --- | --- |
| [Bookme](https://bookme.pk/movie-tickets-online?city=1) | Arena and CineGold venue directories in Karachi, Lahore and Islamabad | The embedded seat selection and category numbers are application references. No counts tied to a screening were verified. Check [reuse terms](https://bookme.pk/terms-conditions) before enabling collection. |
| EasyTickets [film 1](https://www.easytickets.pk/detail/index/6LEfb) and [film 2](https://www.easytickets.pk/detail/index/6LEff) | Both linked film pages from the movie directory | Nine and one booking controls respectively. Neither listing provided a seat count. |
| [Nueplex](https://nueplex.com/) | Schedule responses for 21 and 22 December, DHA 25 + 23 shows and Askari IV 49 + 49 shows | All 146 cards contained a sold-out logo placeholder in a comment. Removing comments left zero sold-out markers and zero images in the cards. No remaining counts. |

Keep these screenings unknown in the absence of a verified inventory signal. These observations apply to the sampled pages and dates. A future visible indicator needs its own check for screening identity, meaning and scope.

## Universal Emporium pilot with Vista OCAPI

The vista_ocapi importer reads a private single-site file. The availability member contains the [Vista availability list response](https://developer.vista.co/openapi/digital-platform/openapi/browsing/ocapishowtimeavailability_getshowtimeavailabilities). The surrounding fields are a MoviesPK import format. The operator must confirm which public session belongs to each OCAPI showtime. Do not derive this mapping by copying the target report for a real pilot.

The following synthetic example uses invented IDs. Keep the shipped registry disabled. In a private registry copy, substitute verified branch IDs and scope only after approval. The shared_ids setting refers to the public sessionId in the reviewed mapping. It does not imply equality with the Vista showtimeId.

~~~yaml
vista:
  enabled: true
  export_format: vista_ocapi
  shared_ids: true
  branches: {"demo-site": universal-emporium-mall-lahore}
  scope: whole_screen
  refresh_minutes: 60
~~~

Save the private file as vista.json in the approved export directory or use it as the sample argument to seat_compare. The observation timestamp must reflect when the operator captured the availability response. File modification time is never used. Use a fresh report and fresh sample for a real comparison.

~~~json
{
  "siteId": "demo-site",
  "observedAt": "2026-12-20T19:00:00Z",
  "screenings": [
    {"siteId":"demo-site","showtimeId":"demo-42","sessionId":"0001",
     "movie":"Example","screen":"Screen 1","startsAt":"2026-12-21T01:30:00+05:00"}
  ],
  "availability": {
    "showtimeAvailabilities": [
      {"showtimeId":"demo-42","isSoldOut":false,
       "seatSummary":{"totalCount":100,"availableCount":30},
       "areaCategorySeatSummaries":[]}
    ]
  }
}
~~~

The importer accepts one site per file. It rejects mixed sites, duplicate mappings, missing halls, category-only summaries, invalid totals and contradictory sold-out flags. Category counts are never added to the overall summary. The report preserves the internal showtimeId, public sessionId and sourceShowtimeId separately. The isSoldOut flag remains independent of the available count. Exact sold, held and blocked counts remain unknown. No authentication token, customer data or live Vista request is involved.

## Public listing indicators

The private report stores explicit listingStatus values separately from vistaSoldOut and available. A false Vista flag only means that the source did not mark that session sold out. Counts and flags can coexist. A screening with two flag sources counts once in reportedFlags. CSS classes, page translations, booking links and placeholder comments do not establish availability.

CUE places some QuickTickets attributes on the group containing the session links. Use a single directly attached group only when the link lacks its own attributes. The optional public lookup compares the labels as printed. Since 31 December 2026 they also give the show its hall, format and language, and so its showtime ID (the owner's decision; see `docs/cinema-investigation/cue.md`). Before that they were kept out of both, and shows of one film at the same time in different halls overwrote each other. A dry run on 21 December 2026 PKT matched 227 unique CUE sessions. All 227 flags were false and none contained a numeric count.

Run the optional audit from the repository root with Node, the web project's Playwright dependencies and Chromium installed.

~~~sh
node scripts/audit_listing_seats.mjs
~~~

An optional directory argument selects another set of trusted public listing captures. Chromium processes local HTML and inline scripts with external resources and network access blocked. The audit counts candidate labels by branch and never clicks a screening or updates the report. It cannot evaluate data loaded by external JavaScript or a later network request. The fixture totals include historical shows and repeat captures.

## Private seat history

Download the seat-dashboard artifact from a full run and open seat-coverage.html locally. Use Load reports to add earlier seat-coverage.json files from the private 14-day artifacts. The dashboard has no remote dependencies. It compares only upcoming shows with matching source, scope, branch, session, movie, screen and start time. It keeps dry runs, full runs and older reports without a run type separate. Missing counts and failed listings remain unknown. Changes do not establish ticket sales.

To build a combined dashboard locally, place each downloaded JSON in its own run directory under a private parent folder. From the repository root run the following command, replacing the paths with your private source directory and destination.

~~~sh
python scripts/seat_dashboard.py /private/reports /private/seat-coverage.html
~~~

The generated HTML contains private screening data. Keep it outside the repository and off public hosting. The dashboard reads snapshots already collected by the full workflow. No additional cinema requests or database writes are required.
