# Excalibur for cinema listings

MoviesPK includes the private direct HTTP runtime from Excalibur v1.2.2.
Keep this repository private. No additional GitHub token or separate checkout
is required. The other engines are excluded.

## Local setup

From the repository root in PowerShell with Node.js, npm, the scraper virtual
environment and `SCRAPER_USER_AGENT` configured, run a dry test.

```powershell
npm.cmd ci --prefix vendor/excalibur --ignore-scripts --no-audit --no-fund
$env:MOVIESPK_EXCALIBUR_DIR = (Resolve-Path vendor/excalibur).Path
scraper\.venv\Scripts\python.exe -m moviespk_scraper run --job full --cinema cinepax-amanah-mall --dry-run
```

Unset the variable with `Remove-Item Env:MOVIESPK_EXCALIBUR_DIR` to return to
the standard transport. Offline fixtures always take precedence.

## GitHub Actions rollout

The full and canary workflows keep their existing schedules and Cloudflare
dispatches. Both use the standard transport until `EXCALIBUR_ENABLED` is set
to `true` or a manual run selects `test_excalibur`.

1. From the workflow branch, dispatch `scrape-full.yml` and `scrape-canary.yml`
   with `test_excalibur=true`. Tests and runs outside main use the dev
   environment, force a dry run and skip index creation. Check that listing requests
   report `transport: excalibur`, all enabled cinemas finish successfully and
   the canary reports no new failures.
2. After review and merge, set the Actions variable `EXCALIBUR_ENABLED=true`
   for the selected environment to switch subsequent scheduled runs. Seat collection is controlled separately.

For rollback set `EXCALIBUR_ENABLED=false`. A failed engine install stops
the job before database changes. The shared action installs locked dependencies
without package scripts. See `vendor/excalibur/README.md` for updates.

## Request handling

Omit `--cinema` to run every enabled cinema. The same transport also handles
listing requests in canary runs. Enabling the transport leaves each cinema's
existing schedule and enabled flag unchanged.

| Source | Requests handled by Excalibur |
| --- | --- |
| Cinepax | Movies and advance booking JSON |
| CineStar, Universal and CUE | Vista listings and QuickTickets movie and session filters |
| The Arena and CineGold | Schedule forms by date, branch and lounge |
| Nueplex | Branch selection, home page and daily showtime forms |
| Chalo | Daily branch listings |

The first listing starts one Node process for the job. Requests share Node's
HTTP connection pool. A request ID matches each response to its cinema, so
different hosts can finish out of order. MoviesPK still controls robots checks,
throttling, retries, redirects and validators. A worker crash or a 35-second
bridge timeout fails pending requests. The next attempt starts a fresh worker.
Individual fetch errors leave the worker running. Closing the client stops it.

MoviesPK supplies form bodies through the direct engine's fetch hook. Only Nueplex needs its anonymous
branch cookie, isolated by the adapter for each cinema. Listing failures follow
the normal retry policy. Robots, terms, binary downloads and unlisted URLs
use HTTPX. Check the `transport` field in `http.request` logs to confirm routing.

## Private seat collection

Set the Actions environment variable `MOVIESPK_SEATS_ENABLED=true` to collect
seat observations during full scrapes. A manual `test_excalibur` full run also
tests collection in dev without database writes. The API and website have
independent switches and remain off. The workflow saves `seat-coverage.json`
as a private artifact for 14 days. Locally set `MOVIESPK_SEAT_REPORT` to an
output path to generate the same report. Times are UTC. The file is a snapshot
of what each provider reported during one run, not a guarantee of bookability.

* Cinepax publishes counts with current and advance listings. The scraper stores
  counts and timestamps in showtimes. A zero is recorded with unknown status
  because closed sales can look like zero inventory. Missing counts stay unknown.
* For Vista, the scraper takes movie IDs from the branch's public QuickTickets
  movie list and type labels from the actual screening icons. A flag must match
  the branch, movie, unique session ID, start instant and label. Disagreements
  and missing labels stay unknown. These flags only appear in the artifact.
  Each branch has a 40-call limit and stops early with under 45 seconds left.
* Arena, CineGold, Chalo and Nueplex currently show schedules without verified
  inventory. Their parsers check for explicit counts on individual showtimes.
  Any new evidence is private until verified. Empty results never imply sold out.
* The Bookme and EasyTickets pages sampled on 2026-12-20 did not supply verified
  per-screening counts. No booking, hold, login or payment steps are automated.

Read `runStatus` before interpreting coverage. `reportedCounts` includes zero,
`reportedFlags` counts both boolean values, and `unknown` counts listings with
neither observation. For rollback set the scraper variable to false. Subsequent
full refreshes replace stored seat information with unknown status.
