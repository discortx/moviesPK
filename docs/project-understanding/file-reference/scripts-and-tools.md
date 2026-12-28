# Operator tools

These are maintenance entry points. Removing one can break a workflow or recovery procedure. See [arguments, callers and side effects](../25-scripts-and-developer-tools.md).

[Reading key and cross-reference limits](README.md) · 19 paths

### [`scripts/audit_listing_seats.mjs`](../../../scripts/audit_listing_seats.mjs)

Offline Chromium audit for captured public schedules.

Uses `web/package.json`.

### [`scripts/capture_fixture.py`](../../../scripts/capture_fixture.py)

Capture an offline fixture for one cinema (plan P1-05).

Definitions include `check_url_has_no_secrets`, `RecordingTransport`, `_slug`, `write_fixture`, `capture_by_running`, `main`.

Uses `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/adapters/registry.py`, `scraper/src/moviespk_scraper/core/circuit_breaker.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/core/logging.py`, `scraper/src/moviespk_scraper/core/offline.py`, `scraper/src/moviespk_scraper/core/redact.py`.

### [`scripts/check_db_access.py`](../../../scripts/check_db_access.py)

Attempt database writes to check the MongoDB users' privileges (plan P0-04). Prints OK or FAIL · never the URI.

Definitions include `_client`, `check_scraper`, `check_api`, `main`.

### [`scripts/check_image_cache.sh`](../../../scripts/check_image_cache.sh)

Repeat image and negative requests and report cache headers.

### [`scripts/create_indexes.js`](../../../scripts/create_indexes.js)

Apply named MongoDB indexes and list the resulting indexes.

Definitions include `createIndexes`, `main`.

### [`scripts/gen_constants.py`](../../../scripts/gen_constants.py)

Generate shared/constants/cities.json from scraper/config/cities.yml (plan §9.2).

Definitions include `CityConfigError`, `_load_json`, `build_cities`, `render`, `main`.

### [`scripts/healthcheck.py`](../../../scripts/healthcheck.py)

Hourly health check (plan P2-08, §10.5, §18.1). Run by healthcheck.yml.

Definitions include `CheckResult`, `_get`, `check_site`, `first_poster_key`, `check_images`, `_parse_time`, `_age`, `check_freshness`, `run_checks`, `main`.

Uses `scraper/src/moviespk_scraper/core/clock.py`, `scraper/src/moviespk_scraper/services/alerts.py`.

### [`scripts/keepalive.py`](../../../scripts/keepalive.py)

Monthly keepalive (plan P2-06, architecture §10.5, §18.2). Run by keepalive.yml.

Definitions include `EnableResult`, `scheduled_workflows`, `enable_all`, `results_table`, `run_link`, `maintenance_issue`, `make_client`, `main`.

### [`scripts/ops_report.py`](../../../scripts/ops_report.py)

Operations report for an unattended window (plan P2-09, gate G2).

Definitions include `parse_time`, `iso`, `Run`, `fetch_runs`, `fetch_issues`, `longest_gap`, `report`, `main`.

### [`scripts/package-lock.json`](../../../scripts/package-lock.json)

Generated npm dependency tree and integrity information used by npm ci.

### [`scripts/package.json`](../../../scripts/package.json)

npm entry points, package identity and dependency ranges for this directory.

### [`scripts/purge_cinema.py`](../../../scripts/purge_cinema.py)

Delete one cinema's data (plan P2-07a · used by §12.5, §17.3, §18.4 and the P4-05 drill).

Definitions include `targets`, `_fail`, `purge`, `main`.

Uses `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/logging.py`, `scraper/src/moviespk_scraper/db/repositories.py`, `scraper/src/moviespk_scraper/db/client.py`.

### [`scripts/restore_export.py`](../../../scripts/restore_export.py)

Restore a weekly export (plan P2-05, §17.3, §19 · runbook "Restore from export").

Definitions include `_fail`, `create_indexes`, `main`.

Uses `scraper/src/moviespk_scraper/db/client.py`, `scraper/src/moviespk_scraper/services/export.py`.

### [`scripts/review_aliases.py`](../../../scripts/review_aliases.py)

Alias review (plan P2-04, runbook "Alias review" · weekly).

Definitions include `ReviewItem`, `Candidate`, `Decision`, `review_items`, `candidates`, `note_for`, `entry_yaml`, `appended`, `write_aliases`, `describe`, `review`, `_decide`, `main`, `_write`.

Uses `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/db/repositories.py`, `scraper/src/moviespk_scraper/db/client.py`, `scraper/src/moviespk_scraper/pipeline/match.py`, `scraper/src/moviespk_scraper/pipeline/normalize.py`, `scraper/src/moviespk_scraper/services/tmdb.py`.

### [`scripts/seat-coverage.html`](../../../scripts/seat-coverage.html)

Standalone local HTML for viewing seat coverage.

Definitions include `read`, `cell`, `line`, `choose`, `selected`, `summary`, `inventory`, `draw`.

### [`scripts/seat_dashboard.py`](../../../scripts/seat_dashboard.py)

Build a standalone private HTML view from downloaded seat-coverage.json artifacts.

Definitions include `render`, `main`.

### [`scripts/seed_dev.py`](../../../scripts/seed_dev.py)

Seed the dev database with sample data (plan P0-06).

Definitions include `build_showtimes`, `main`.

Uses `scraper/src/moviespk_scraper/pipeline/ids.py`.

### [`scripts/snapshot_evidence.py`](../../../scripts/snapshot_evidence.py)

Record robots.txt / terms evidence for a cinema (plan P0-07).

Definitions include `build_evidence`, `_base_url_from_config`, `fetch_robots`, `main`.

Uses `scraper/src/moviespk_scraper/core/evidence.py`, `scraper/src/moviespk_scraper/core/robots.py`.

### [`scripts/watch_day.mjs`](../../../scripts/watch_day.mjs)

Daily watch-week check (plan P4-06, §21 "Data and operations"): public data only, no credentials.
