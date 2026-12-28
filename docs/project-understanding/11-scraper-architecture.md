# 11 · How the schedule gets into the database

Scraping means reading information a website publishes and turning it into structured records. For example, a human recognizes a show card as a film, date and time. An adapter recognizes those pieces in a particular site's page or data response. A shared Python pipeline then checks whether the results make sense before publishing them. This allows a visitor to compare several cinemas without waiting for each cinema website to respond.

## Where a run starts

[The module entry point](../../scraper/src/moviespk_scraper/__main__.py) calls [cli.main](../../scraper/src/moviespk_scraper/cli.py). GitHub Actions and an operator can both invoke `python -m moviespk_scraper run --job full`. That is a **writing** operation unless explicitly run dry. No commands here were run against services.

| Mode | What it actually does |
| --- | --- |
| `full` | Collect, validate, match and, on a writing run, update records, reconcile, process artwork and report health. |
| `canary` | Check evidence, test representative pages, examine recent database history and perform maintenance. Can delete data and objects. |
| `export` | Read movies, movie aliases and cinemas into files. A dry run counts records. Requires a database, rejects offline mode and returns before cinema filtering. |
| `seats` | The parser recognizes the word but `IMPLEMENTED_JOBS` excludes it. Returns configuration error. Some seat observations are part of full runs. |
| `--dry-run` | Avoids application database writes, R2 writes and issue posting. Can still use live cinema and TMDB requests, local debug and report files. Canary can still read the database and bucket. |
| `--offline FIXTURE_DIR --dry-run` | Full or canary replay, with no live transport. No TMDB or database. Uses the fixture capture time when provided. Manual aliases still work. No stored history for full-run guards. |

[load_config](../../scraper/src/moviespk_scraper/core/config.py) reads YAML lists from [cities](../../scraper/config/cities.yml), [cinemas](../../scraper/config/cinemas.yml) and optional [aliases](../../scraper/config/aliases.yml). Pydantic models reject unknown fields and check coordinates in longitude, latitude order against Pakistan bounds. They check duplicate keys, reserved city names, references to missing cities or cinemas, adapter registration and matching fetch mode. Configuration also checks retention limits. Errors are collected where possible. A malformed configuration can block even an export.

Unless `MOVIESPK_SEATS_ENABLED` is exactly `true`, the CLI replaces every cinema's seat flag with false in memory. The normal selection is every enabled cinema. `--cinema` accepts a known ID, including disabled locations only for dry runs. An empty default selection exits successfully. Online collection requires `SCRAPER_USER_AGENT`. Structured logging goes to standard error, with `LOG_LEVEL` defaulting to INFO.

**The selection is narrower than the write scope.** Before a writing full run starts its cinema threads, the CLI connects, loads all aliases and TMDB refresh timestamps, and [syncs the entire cinema configuration](../../scraper/src/moviespk_scraper/pipeline/sync_cinemas.py). Even a one-cinema run can disable records absent from the chosen config directory. A one-cinema canary can still run global maintenance.

## One cinema, in execution order

```mermaid
sequenceDiagram
    participant CLI
    participant Runner
    participant Cinema
    participant DB as MongoDB
    participant Catalog as TMDB
    participant Storage as R2
    CLI->>DB: Load aliases and refresh times, sync cinema configuration
    CLI->>Runner: Share services and run time
    Runner->>Cinema: Check robots and read listings through adapter
    Cinema-->>Runner: Pages or structured data
    Runner->>Runner: Parse, normalize and validate
    Runner->>DB: Compare with history and upcoming count
    alt Valid nonempty listing
        opt Permitted extra availability evidence
            Runner->>Cinema: Read public flags
        end
        opt Search or refresh needed
            Runner->>Catalog: Resolve movie identity and details
        end
        Runner->>DB: Upsert and reconcile
        opt Art eligible
            Runner->>Catalog: Obtain art when needed
            Runner->>Storage: Check and upload variants
            Runner->>DB: Store references after success
        end
    else Failed guard or accepted empty listing
        Runner->>Runner: Skip schedule writes
    end
    Runner->>DB: Record result and health
```

The diagram follows a writing run with services configured. Schedule writes precede artwork. An unusable listing can still generate a health record. A failed request before the history check skips directly to error reporting.

1. [run_job](../../scraper/src/moviespk_scraper/runner.py) starts a thread pool with at most three cinemas. Each shares a reference time, HTTP client, matcher and optional services. `run_cinema` binds a logger and creates a [RunContext](../../scraper/src/moviespk_scraper/adapters/base.py) with per-cinema state, debug allowance and time budget.
2. `_run_full` gets a fresh adapter via [registry.get_adapter](../../scraper/src/moviespk_scraper/adapters/registry.py). Lazy factories import the required implementation at use time. It calls `list_movies` followed by `list_showtimes(days=14)`. A single payload may feed both. The actual date range depends on publication and adapter logic. See [all five readers](12-cinema-specific-scrapers.md).
3. Clean text, split format and language markers, interpret local dates, normalize times and validate. Over 20% invalid shows fails the cinema. Then check a zero result and sudden count drops against stored history. See [exact guard conditions](17-data-lifecycle-and-business-rules.md). A safe empty result still stops before matching.
4. [observations](../../scraper/src/moviespk_scraper/pipeline/availability.py) can collect additional private evidence. `_match_all` groups normalized movies by title key and fills in any missing title from a show. [Matching](13-tmdb-integration.md) selects an alias, TMDB match or local identity. A dry full run stops its publishing path here.
5. `upsert_cinema` updates movies and relinks IDs where applicable, bulk writes shows, raises last-showing timestamps and writes new aliases. `reconcile` counts missing shows up to the latest start just observed. [The image step](14-cloudflare-r2-storage.md) may then update both movies and showtime copies.
6. `_report_health` records counts and errors and updates cinema health. It raises or resolves alerts where configured. After the pool finishes, `report_image_failures` examines repeated image problems. The CLI closes resources, optionally writes private coverage, prints counts, unresolved keys and up to five sample shows per cinema in local time.

## How the HTTP client limits work

[ScraperHttpClient](../../scraper/src/moviespk_scraper/core/http.py) manages cinema requests. TMDB, R2 and issue posting have separate clients. There is no active browser-rendering adapter. The following rules describe local code, not any current website permissions.

- **Permission.** Config rejects `ignore`. The normal `respect` policy checks saved endpoint evidence and current robots rules. An enabled cinema cannot have refused evidence paths under this policy. Seat collection needs a seat path with allowed evidence. The separate `permission_granted` mode requires a permission reference and skips the live policy lookup. The program does not authenticate that document.
- **Robots.** [RobotsPolicy](../../scraper/src/moviespk_scraper/core/robots.py) caches via the client per scheme and host for this run. A 2xx text file selects the bot's groups or the wildcard groups. The longest rule on path plus query wins with Allow winning ties. HTML in place of the file and 4xx responses count as absent rules. Network failures and 5xx block collection, with two more robots attempts after 30 and 90 seconds plus up to one second each. An unreachable file and a specific refusal both block a listing, but have different operational meaning.
- **Spacing.** [HostThrottle.slot](../../scraper/src/moviespk_scraper/core/throttle.py) serializes each host, even across branches. It waits from the prior request's completion using the greater of configuration (minimum 1,500 ms) and applicable crawl delay, plus up to 500 ms of randomness.
- **Requests.** HTTPX uses 10-second connect and 30-second read settings. GET follows at most five redirects with renewed checks and strips explicit Cookie and Authorization on leaving the original host. Eligible GETs reuse ETag or Last-Modified validators for the same URL within a run. A 304 reuses the saved body. An explicit Cookie header disables this. Form POST reads some schedules without automatic redirects or this cache. Sessions do not persist between runs.
- **Retries.** [Tenacity policy](../../scraper/src/moviespk_scraper/core/retry.py) allows three total attempts on transport errors, timeouts, 502, 503, 504 and eligible 429 responses. Delays are 2 then 4 seconds plus up to one second. A usable Retry-After on 429 takes precedence, with values over 120 seconds ending retries. Other 4xx responses are left to the caller.
- **Stopping.** [CircuitBreaker](../../scraper/src/moviespk_scraper/core/circuit_breaker.py) prevents further calls to a host after five accumulated final network, 403, 429 or 5xx failures. Below 400 resets the streak, other 4xx are neutral. A majority of 403 or 429 produces blocked, otherwise failed. The 600-second cinema budget is checked before requests and attempts. It does not interrupt every operation at exactly ten minutes.

### Alternative transports

[FixtureTransport](../../scraper/src/moviespk_scraper/core/offline.py) resolves bodies inside a fixture directory, matches exact URLs including query and sorted POST fields, and fails on missing recordings except that absent robots returns 404. This tests the parser against a saved response without establishing what a site publishes now.

When `MOVIESPK_EXCALIBUR_DIR` is configured, [ExcaliburTransport](../../scraper/src/moviespk_scraper/core/excalibur.py) checks Node, tsx and version 1.2.2. A shared Node child runs the [bridge](../../scraper/src/moviespk_scraper/core/excalibur.mjs). Numbered messages on standard input and output allow concurrent replies. Only specific public GETs and form POSTs go through the direct HTTP tier. Other URLs, including robots, and authorized requests use the HTTPX fallback transport. The bridge forwards selected headers, handles Nueplex session cookies separately and returns redirects to Python. Node sets 30 seconds for fetching, and Python stops a worker that misses the 35-second reply deadline. A selected request failure becomes a transport error. This path does not start a browser.

## Reading a result

[run_status_for](../../scraper/src/moviespk_scraper/core/errors.py) maps changed structures to `drift`, explicit BlockedError and robots problems to `blocked`, and most other exceptions to `failed`. A single non-200 status can also become adapter drift. [Debug capture](../../scraper/src/moviespk_scraper/core/redact.py) attempts redaction before writing and is limited by `RunContext.save_debug` to 2 MiB cumulative per cinema. A body labelled JSON that fails decoding can be returned unchanged as text. Treat captures as private even after cleaning.

[record_run](../../scraper/src/moviespk_scraper/services/health.py) validates the shared run shape, stores up to 20 errors with messages capped at 300 characters and strips host and query from recognized URLs in messages. `lastRunAt` changes on a recorded attempt. Full success timestamps require actual shows. [GitHubAlerter](../../scraper/src/moviespk_scraper/services/alerts.py) needs `GITHUB_TOKEN` and `GITHUB_REPOSITORY`. It uses issue state markers to limit repeat posts, generally to changes or 24-hour reminders. An accepted empty result does not close the run alert. Three successive blocked runs change the advice according to outage versus refusal. No automatic disabling follows.

Exit 0 covers ok, partial and selected site outages with fewer than three consecutive runs of that status. Dry runs have no stored streak. Exit 1 covers other unsuccessful cinema results. Exit 2 covers handled usage or setup failures. A green job can therefore coexist with a failed cinema. Job-step exceptions are contained per cinema, but setup, reporting and database failures outside that try block can abort more broadly. The introductory comment in runner.py predates the implemented image and health calls.

## Canary and export are separate paths

[run_canary](../../scraper/src/moviespk_scraper/pipeline/canary.py) compares path decisions and terms fingerprints for selected cinemas. A robots fingerprint change alone is logged when verdicts agree. A changed terms fingerprint raises a review alert without disabling the source. Unreachable evidence can produce a note instead of a finding. One representative cinema per adapter is probed with the adapter's default range. A structural change triggers a probe issue, while a fetch failure is noted. This cannot establish that every branch works.

The canary compares the latest positive ok full count with half the median of seven prior such runs, checks for over 18 hours without full success, and for publishing cinemas checks six hours against the more recent of full and seats success. It checks data plus indexes above 70% of a configured 512 MiB, prepares a digest of provisional or unmatched movies created in the last 24 hours, and closes old digests after seven days. Maintenance hooks follow. A writing canary stores a synthetic `canary` run. Alerts or check errors make it partial. Reported check errors lead to exit 1, findings alone do not.

[write_export](../../scraper/src/moviespk_scraper/services/export.py) has its own versioned manifest and does not take a complete database or image backup. See [automation](16-cron-jobs-and-scheduled-automation.md) for actual triggers. Comments mentioning older intervals do not control schedules.
