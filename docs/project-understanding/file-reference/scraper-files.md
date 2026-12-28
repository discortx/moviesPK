# Collection and processing

Python package loaded by the CLI for scheduled and manual jobs. A change upstream can alter persisted identities or listings for all readers. See [execution order](../11-scraper-architecture.md) and [adapter details](../12-cinema-specific-scrapers.md).

[Reading key and cross-reference limits](README.md) · 63 paths

### [`scraper/config/aliases.yml`](../../../scraper/config/aliases.yml)

Manual title decisions and artwork exceptions for the matcher and image service.

### [`scraper/config/cinemas.yml`](../../../scraper/config/cinemas.yml)

Branch identifiers, adapter selection, source permissions and listing configuration.

### [`scraper/config/cities.yml`](../../../scraper/config/cities.yml)

Authoritative city records for the generator and cinema validation.

### [`scraper/config/seat-providers.yml`](../../../scraper/config/seat-providers.yml)

Partner comparison configuration used when private exports are supplied.

### [`scraper/pyproject.toml`](../../../scraper/pyproject.toml)

Python build metadata, CLI installation, extras and quality gates.

### [`scraper/requirements.lock`](../../../scraper/requirements.lock)

Pinned downloads with hashes for the credential-bearing Python jobs.

### [`scraper/src/moviespk_scraper/__init__.py`](../../../scraper/src/moviespk_scraper/__init__.py)

Python package boundary for moviespk_scraper. MoviesPK scraper.

Referenced by `scraper/src/moviespk_scraper/cli.py`.

### [`scraper/src/moviespk_scraper/__main__.py`](../../../scraper/src/moviespk_scraper/__main__.py)

Command-line entry point: python -m moviespk_scraper run --job ... (see cli.py).

Uses `scraper/src/moviespk_scraper/cli.py`.

### [`scraper/src/moviespk_scraper/adapters/__init__.py`](../../../scraper/src/moviespk_scraper/adapters/__init__.py)

Python package boundary for adapters.

### [`scraper/src/moviespk_scraper/adapters/base.py`](../../../scraper/src/moviespk_scraper/adapters/base.py)

Adapter contract (plan §10.1).

Definitions include `build_booking_url`, `RawMovie`, `RawShowtime`, `ShowRef`, `RawSeats`, `RunContext`, `CinemaAdapter`.

Uses `scraper/src/moviespk_scraper/core/circuit_breaker.py`, `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/core/redact.py`, `scraper/src/moviespk_scraper/models/vocab.py`.

Referenced by `scraper/src/moviespk_scraper/adapters/cinepax.py`, `scraper/src/moviespk_scraper/adapters/nueplex.py`, `scraper/src/moviespk_scraper/adapters/registry.py`, `scraper/src/moviespk_scraper/adapters/schedules.py`, `scraper/src/moviespk_scraper/adapters/vista.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/pipeline/availability.py`, `scraper/src/moviespk_scraper/pipeline/canary.py`, `scraper/src/moviespk_scraper/pipeline/normalize.py`, `scraper/src/moviespk_scraper/runner.py`, `scraper/tests/integration/test_relink.py`, `scraper/tests/integration/test_upsert.py`, `scraper/tests/unit/test_adapter_chalo.py`, `scraper/tests/unit/test_adapter_cinepax.py`, `scraper/tests/unit/test_adapter_nueplex.py`, `scraper/tests/unit/test_adapter_schedules.py`, `scraper/tests/unit/test_adapter_vista.py`, `scraper/tests/unit/test_availability.py`, `scraper/tests/unit/test_normalize.py`, `scraper/tests/unit/test_seat_pilot.py`, `scripts/capture_fixture.py`.

- `build_booking_url` — Fill cinema.booking_url_template. Placeholders: {branch}, {sessionId},
- `fetch` — GET url for cinema under its robots policy, delay and budget.
- `post_form` — POST form to url for cinema under the same robots policy, delay and
- `save_debug` — Keep a fetched payload for diagnosis after a parse failure (plan §10.3 step 1):
- `list_movies` — May return  when movie info comes with the showtimes.
- `fetch_seat_status` — Called only when cinema.seats_allowed.

### [`scraper/src/moviespk_scraper/adapters/chalo.py`](../../../scraper/src/moviespk_scraper/adapters/chalo.py)

Chalo Cinemas, Lahore (docs/cinema-investigation/chalo.md).

Definitions include `_Show`, `_text`, `_format`, `_clock`, `parse_day`, `ChaloAdapter`.

Uses `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/errors.py`, `scraper/src/moviespk_scraper/adapters/listing_seats.py`.

Referenced by `scraper/tests/unit/test_adapter_chalo.py`.

- `parse_day` — One branch and day of /showtimes. Raises drift on anything unexpected.
- `fetch_seat_status` — Only check the public listing. No per-show booking request.

### [`scraper/src/moviespk_scraper/adapters/cinepax.py`](../../../scraper/src/moviespk_scraper/adapters/cinepax.py)

Cinepax adapter: public JSON API (adapter group A · docs/cinema-investigation/cinepax.md).

Definitions include `_require`, `_optional_str`, `_runtime`, `_release_date`, `CinepaxAdapter`.

Uses `scraper/src/moviespk_scraper/core/clock.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/errors.py`, `scraper/src/moviespk_scraper/adapters/base.py`.

Referenced by `scraper/tests/unit/test_adapter_cinepax.py`.

- `_merge` — One film list from several: the first list's film entry wins, sessions are
- `_starts_at` — Naive PKT start: calendarDate + the clock time of showtime.
- `fetch_seat_status` — Only check the public listing. No per-show booking request.

### [`scraper/src/moviespk_scraper/adapters/listing_seats.py`](../../../scraper/src/moviespk_scraper/adapters/listing_seats.py)

Explicit inventory evidence scoped to one screening element.

Definitions include `listing_count`, `status_label`, `_hidden`, `listing_status`.

Referenced by `scraper/src/moviespk_scraper/adapters/chalo.py`, `scraper/src/moviespk_scraper/adapters/nueplex.py`, `scraper/src/moviespk_scraper/adapters/schedules.py`, `scraper/src/moviespk_scraper/adapters/vista.py`, `scraper/tests/unit/test_availability.py`.

### [`scraper/src/moviespk_scraper/adapters/nueplex.py`](../../../scraper/src/moviespk_scraper/adapters/nueplex.py)

Group D: Nueplex Cinemas, Karachi (plan §10.1 · docs/cinema-investigation/nueplex.md).

Definitions include `_Show`, `_text`, `_session_cookie`, `parse_halls`, `parse_dates`, `_start`, `parse_showtimes`, `NueplexAdapter`.

Uses `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/errors.py`, `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/adapters/listing_seats.py`.

- `_session_cookie` — The anonymous session the site opened with step 1 (PHPSESSID=...).
- `parse_halls` — Step 1: the branch's hall names. Raises drift on anything unexpected.
- `parse_dates` — Step 2: the dates in the homepage's date picker. Raises drift if there are none.
- `parse_showtimes` — Step 3: one day of one branch. Raises drift on anything unexpected.
- `_parsed` — Run parse · on drift keep the payload for diagnosis, then re-raise.
- `fetch_seat_status` — Only check the public listing. No per-show booking request.

### [`scraper/src/moviespk_scraper/adapters/registry.py`](../../../scraper/src/moviespk_scraper/adapters/registry.py)

Adapter registry (plan §10.1, P1-03).

Definitions include `AdapterSpec`, `UnknownAdapterError`, `AdapterNotImplementedError`, `_lazy`, `specs`, `spec`, `register`, `get_adapter`.

Uses `scraper/src/moviespk_scraper/adapters/base.py`.

Referenced by `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/pipeline/canary.py`, `scraper/src/moviespk_scraper/runner.py`, `scraper/tests/integration/test_relink.py`, `scraper/tests/integration/test_upsert.py`, `scraper/tests/unit/test_adapter_chalo.py`, `scraper/tests/unit/test_adapter_cinepax.py`, `scraper/tests/unit/test_adapter_vista.py`, `scraper/tests/unit/test_cli.py`, `scraper/tests/unit/test_config.py`, `scripts/capture_fixture.py`.

### [`scraper/src/moviespk_scraper/adapters/schedules.py`](../../../scraper/src/moviespk_scraper/adapters/schedules.py)

Group C: the schedules platform behind The Arena and CineGold Plex (plan §10.1 · docs/cinema-investigation/schedules.md).

Definitions include `_Show`, `_text`, `_split_label`, `_clock`, `_arena_times`, `parse_schedule`, `SchedulesAdapter`.

Uses `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/errors.py`, `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/adapters/listing_seats.py`.

Referenced by `scraper/tests/unit/test_adapter_schedules.py`.

- `_arena_times` — Each show's clock text and the node that carries its seat labels. A booking button
- `parse_schedule` — One day (and lounge) from the JSON answer. Raises drift on anything unexpected.
- `_shows` — Every show fetched for the run, once (list_movies and list_showtimes
- `fetch_seat_status` — Only check the public listing. No per-show booking request.

### [`scraper/src/moviespk_scraper/adapters/vista.py`](../../../scraper/src/moviespk_scraper/adapters/vista.py)

Vista adapter: the public cinema details page of a Vista

Definitions include `_Session`, `_Film`, `_text`, `_heading_date`, `_classify`, `session_markers`, `VistaAdapter`.

Uses `scraper/src/moviespk_scraper/core/clock.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/errors.py`, `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/adapters/listing_seats.py`.

Referenced by `scraper/tests/unit/test_adapter_vista.py`, `scraper/tests/unit/test_adapter_vista_headings.py`.

- `_classify` — (hall, format, language) from a session's icon alts. Anything that is not a known
- `session_markers` — Anything that could mark a show's seat state on the cinema details page: classes on a
- `fetch_seat_status` — QuickTickets observations are collected per branch after validation.

### [`scraper/src/moviespk_scraper/adapters/vista_inventory.py`](../../../scraper/src/moviespk_scraper/adapters/vista_inventory.py)

Read a single-site Vista OCAPI export and its operator-supplied screening crosswalk.

Definitions include `_Record`, `_Screening`, `_Summary`, `_Availability`, `_Response`, `_Export`, `vista_rows`.

Referenced by `scraper/src/moviespk_scraper/services/seat_compare.py`.

### [`scraper/src/moviespk_scraper/cli.py`](../../../scraper/src/moviespk_scraper/cli.py)

Command line (plan P1-04):: python -m moviespk_scraper run --job {fullseatscanaryexport} --cinema ID --dry-run --offline FIXTURE_DIR --rebuild-images Exit codes: 0 = all ok, 1 = any cinema failed/blocked/drift, 2 = config or usage error.

Definitions include `build_parser`, `_error`, `print_report`, `_samples`, `_image_step`, `print_canary`, `_canary_run_document`, `_canary`, `_export`, `main`.

Uses `scraper/src/moviespk_scraper/__init__.py`, `scraper/src/moviespk_scraper/core/clock.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/excalibur.py`, `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/core/logging.py`, `scraper/src/moviespk_scraper/core/offline.py`, `scraper/src/moviespk_scraper/db/repositories.py`, `scraper/src/moviespk_scraper/db/client.py`, `scraper/src/moviespk_scraper/models/contract.py`, `scraper/src/moviespk_scraper/pipeline/canary.py`, `scraper/src/moviespk_scraper/pipeline/match.py`, `scraper/src/moviespk_scraper/pipeline/normalize.py`, `scraper/src/moviespk_scraper/pipeline/sync_cinemas.py`, `scraper/src/moviespk_scraper/runner.py`, `scraper/src/moviespk_scraper/services/alerts.py`, `scraper/src/moviespk_scraper/services/export.py`, `scraper/src/moviespk_scraper/services/health.py`, `scraper/src/moviespk_scraper/services/images.py`, `scraper/src/moviespk_scraper/services/r2.py`, `scraper/src/moviespk_scraper/services/seat_compare.py`, `scraper/src/moviespk_scraper/services/seat_report.py`, `scraper/src/moviespk_scraper/services/tmdb.py`.

Referenced by `scraper/src/moviespk_scraper/__main__.py`, `scraper/tests/integration/test_export_restore.py`, `scraper/tests/unit/test_adapter_chalo.py`, `scraper/tests/unit/test_adapter_cinepax.py`, `scraper/tests/unit/test_adapter_vista.py`, `scraper/tests/unit/test_canary.py`, `scraper/tests/unit/test_cli.py`, `scraper/tests/unit/test_excalibur.py`, `scraper/tests/unit/test_exit_rule.py`, `scraper/tests/unit/test_smoke.py`.

- `_image_step` — The poster step runs only on writing runs with TMDB and R2 configured. A dry run makes
- `_canary_run_document` — The canary's own scrape_runs record (cinemaId canary).
- `_canary` — --job canary (P2-03). A dry run reads the database when it is configured but
- `_export` — --job export (P2-05): reads the database, writes files · a dry run only counts.

### [`scraper/src/moviespk_scraper/core/__init__.py`](../../../scraper/src/moviespk_scraper/core/__init__.py)

Python package boundary for core.

### [`scraper/src/moviespk_scraper/core/circuit_breaker.py`](../../../scraper/src/moviespk_scraper/core/circuit_breaker.py)

Per-host circuit breaker and per-cinema time budget (plan §10.2, P1-02).

Definitions include `is_failure_status`, `_HostState`, `CircuitBreaker`, `CinemaBudget`.

Uses `scraper/src/moviespk_scraper/core/errors.py`.

Referenced by `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/pipeline/canary.py`, `scraper/src/moviespk_scraper/runner.py`, `scraper/tests/integration/test_relink.py`, `scraper/tests/integration/test_upsert.py`, `scraper/tests/unit/test_adapter_chalo.py`, `scraper/tests/unit/test_adapter_cinepax.py`, `scraper/tests/unit/test_adapter_nueplex.py`, `scraper/tests/unit/test_adapter_schedules.py`, `scraper/tests/unit/test_adapter_vista.py`, `scraper/tests/unit/test_circuit_breaker.py`, `scripts/capture_fixture.py`.

### [`scraper/src/moviespk_scraper/core/clock.py`](../../../scraper/src/moviespk_scraper/core/clock.py)

Pakistan time (plan §10.3 step 2).

Definitions include `pkt_date`.

Referenced by `scraper/src/moviespk_scraper/adapters/cinepax.py`, `scraper/src/moviespk_scraper/adapters/vista.py`, `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/pipeline/canary.py`, `scraper/src/moviespk_scraper/pipeline/normalize.py`, `scraper/tests/unit/test_normalize.py`, `scripts/healthcheck.py`.

### [`scraper/src/moviespk_scraper/core/config.py`](../../../scraper/src/moviespk_scraper/core/config.py)

Load and validate the human-edited config files (plan §8.3, P1-03).

Definitions include `purge_window_problems`, `ConfigError`, `_Model`, `_check_lng_lat`, `CityConfig`, `EvidenceEndpoint`, `Evidence`, `CinemaConfig`, `AliasConfig`, `AppConfig`, `_read_list`, `_where`, `_errors`, `_parse`, `_keys`, `_duplicates`, `load_config`.

Uses `scraper/src/moviespk_scraper/adapters/registry.py`, `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/models/vocab.py`, `scraper/src/moviespk_scraper/pipeline/text.py`.

Referenced by `scraper/src/moviespk_scraper/adapters/chalo.py`, `scraper/src/moviespk_scraper/adapters/cinepax.py`, `scraper/src/moviespk_scraper/adapters/nueplex.py`, `scraper/src/moviespk_scraper/adapters/schedules.py`, `scraper/src/moviespk_scraper/adapters/vista.py`, `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/pipeline/availability.py`, `scraper/src/moviespk_scraper/pipeline/canary.py`, `scraper/src/moviespk_scraper/pipeline/maintenance.py`, `scraper/src/moviespk_scraper/pipeline/match.py`, `scraper/src/moviespk_scraper/pipeline/sync_cinemas.py`, `scraper/src/moviespk_scraper/pipeline/upsert.py`, `scraper/src/moviespk_scraper/runner.py`, `scraper/src/moviespk_scraper/services/seat_compare.py`, `scraper/src/moviespk_scraper/services/seat_report.py`, `scraper/tests/integration/test_blocked_streak.py`, `scraper/tests/integration/test_canary_db.py`, `scraper/tests/integration/test_export_restore.py`, `scraper/tests/integration/test_purge_cinema.py`, `scraper/tests/integration/test_reconcile.py`, `scraper/tests/integration/test_relink.py`, `scraper/tests/integration/test_upsert.py`, `scraper/tests/unit/test_adapter_chalo.py`, `scraper/tests/unit/test_adapter_cinepax.py`, `scraper/tests/unit/test_adapter_nueplex.py`, `scraper/tests/unit/test_adapter_schedules.py`, `scraper/tests/unit/test_adapter_vista.py`, `scraper/tests/unit/test_adapter_vista_headings.py`, `scraper/tests/unit/test_availability.py`, `scraper/tests/unit/test_canary.py`, `scraper/tests/unit/test_cli.py`, `scraper/tests/unit/test_config.py`, `scraper/tests/unit/test_maintenance.py`, `scraper/tests/unit/test_match.py`, `scraper/tests/unit/test_review_aliases.py`, `scraper/tests/unit/test_seat_pilot.py`, `scripts/capture_fixture.py`, `scripts/purge_cinema.py`, `scripts/review_aliases.py`.

- `purge_window_problems` — Worst-case age of TMDB data in an export: refresh (7) + N + daily purge (1) +
- `publishes_seat_counts` — Only Cinepax has a verified public count. Other observations stay private.
- `series_art` — Film tmdbId → the TV series whose art it may borrow.
- `local_posters` — localKey of a film TMDB does not have → its approved poster URL.
- `load_config` — Load and validate all three files · raise :class:ConfigError listing every problem.

### [`scraper/src/moviespk_scraper/core/errors.py`](../../../scraper/src/moviespk_scraper/core/errors.py)

Typed errors (plan §10.2, P1-01/P1-02).

Definitions include `HttpError`, `RetryableStatusError`, `RateLimitedError`, `TooManyRedirectsError`, `RobotsUnavailableError`, `BlockedError`, `CircuitOpenError`, `SchemaDriftError`, `ParseError`, `BudgetExceededError`, `run_status_for`.

Uses `scraper/src/moviespk_scraper/core/robots.py`.

Referenced by `scraper/src/moviespk_scraper/adapters/chalo.py`, `scraper/src/moviespk_scraper/adapters/cinepax.py`, `scraper/src/moviespk_scraper/adapters/nueplex.py`, `scraper/src/moviespk_scraper/adapters/schedules.py`, `scraper/src/moviespk_scraper/adapters/vista.py`, `scraper/src/moviespk_scraper/core/circuit_breaker.py`, `scraper/src/moviespk_scraper/core/retry.py`, `scraper/src/moviespk_scraper/pipeline/canary.py`, `scraper/src/moviespk_scraper/runner.py`, `scraper/tests/unit/test_adapter_chalo.py`, `scraper/tests/unit/test_adapter_cinepax.py`, `scraper/tests/unit/test_adapter_nueplex.py`, `scraper/tests/unit/test_adapter_schedules.py`, `scraper/tests/unit/test_adapter_vista.py`, `scraper/tests/unit/test_adapter_vista_headings.py`, `scraper/tests/unit/test_cli.py`, `scraper/tests/unit/test_excalibur.py`.

- `run_status_for` — The run status a failed cinema gets for exc.

### [`scraper/src/moviespk_scraper/core/evidence.py`](../../../scraper/src/moviespk_scraper/core/evidence.py)

Terms-page fingerprint shared by scripts/snapshot_evidence.py (P0-07) and the canary (P2-03): the SHA-256 of the page's visible text, normalized, so markup, script and whitespace changes do not count as a terms change.

Definitions include `html_text`, `terms_sha256`.

Uses `scraper/src/moviespk_scraper/core/robots.py`.

Referenced by `scraper/src/moviespk_scraper/pipeline/canary.py`, `scraper/tests/unit/test_canary.py`, `scripts/snapshot_evidence.py`.

### [`scraper/src/moviespk_scraper/core/excalibur.mjs`](../../../scraper/src/moviespk_scraper/core/excalibur.mjs)

Node bridge from Python to the direct listing transport with isolated request state.

Definitions include `listing`.

### [`scraper/src/moviespk_scraper/core/excalibur.py`](../../../scraper/src/moviespk_scraper/core/excalibur.py)

Opt-in Excalibur direct HTTP transport for public cinema listings.

Definitions include `_Worker`, `ExcaliburTransport`.

Referenced by `scraper/src/moviespk_scraper/cli.py`, `scraper/tests/unit/test_excalibur.py`.

### [`scraper/src/moviespk_scraper/core/http.py`](../../../scraper/src/moviespk_scraper/core/http.py)

Cinema listing client with per-host controls for live or replayed responses.

Definitions include `_host`, `ScraperHttpClient`.

Uses `scraper/src/moviespk_scraper/core/circuit_breaker.py`, `scraper/src/moviespk_scraper/core/logging.py`, `scraper/src/moviespk_scraper/core/retry.py`, `scraper/src/moviespk_scraper/core/robots.py`, `scraper/src/moviespk_scraper/core/throttle.py`.

Referenced by `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/pipeline/canary.py`, `scraper/src/moviespk_scraper/runner.py`, `scraper/tests/integration/test_reconcile.py`, `scraper/tests/integration/test_relink.py`, `scraper/tests/integration/test_upsert.py`, `scraper/tests/unit/test_adapter_chalo.py`, `scraper/tests/unit/test_adapter_cinepax.py`, `scraper/tests/unit/test_adapter_nueplex.py`, `scraper/tests/unit/test_adapter_schedules.py`, `scraper/tests/unit/test_adapter_vista.py`, `scraper/tests/unit/test_canary.py`, `scraper/tests/unit/test_capture_fixture.py`, `scraper/tests/unit/test_circuit_breaker.py`, `scraper/tests/unit/test_cli.py`, `scraper/tests/unit/test_excalibur.py`, `scraper/tests/unit/test_http_client.py`, `scraper/tests/unit/test_http_logging.py`, `scripts/capture_fixture.py`.

- `robots_for` — The robots policy for the host of url, fetched at most once per run.
- `_check_robots` — Raise if url may not be fetched · return the delay to use for its host.
- `isolate_cookies` — Never store or send the host's cookies through this shared client. For sites
- `get` — GET url under every §10.2 rule. Returns the final response (any status
- `post_form` — POST a form to url under the same §10.2 rules as :meth:get: circuit breaker,

### [`scraper/src/moviespk_scraper/core/logging.py`](../../../scraper/src/moviespk_scraper/core/logging.py)

structlog JSON logging (plan §10.2, P1-01).

Definitions include `configure_logging`, `get_logger`, `url_path`.

Referenced by `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/pipeline/match.py`, `scraper/src/moviespk_scraper/runner.py`, `scraper/src/moviespk_scraper/services/alerts.py`, `scraper/src/moviespk_scraper/services/images.py`, `scraper/src/moviespk_scraper/services/tmdb.py`, `scraper/tests/integration/test_blocked_streak.py`, `scraper/tests/integration/test_relink.py`, `scraper/tests/integration/test_upsert.py`, `scraper/tests/unit/test_adapter_chalo.py`, `scraper/tests/unit/test_adapter_cinepax.py`, `scraper/tests/unit/test_adapter_nueplex.py`, `scraper/tests/unit/test_adapter_schedules.py`, `scraper/tests/unit/test_adapter_vista.py`, `scraper/tests/unit/test_canary.py`, `scraper/tests/unit/test_http_logging.py`, `scraper/tests/unit/test_normalize.py`, `scripts/capture_fixture.py`, `scripts/purge_cinema.py`.

### [`scraper/src/moviespk_scraper/core/offline.py`](../../../scraper/src/moviespk_scraper/core/offline.py)

Offline mode: serve HTTP from a saved fixture directory (plan P1-04 --offline).

Definitions include `FixtureMissingError`, `FixtureResponse`, `_manifest`, `captured_at`, `fixture_key`, `load_fixtures`, `FixtureTransport`.

Referenced by `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/pipeline/availability.py`, `scraper/tests/integration/test_reconcile.py`, `scraper/tests/integration/test_relink.py`, `scraper/tests/integration/test_upsert.py`, `scraper/tests/unit/test_adapter_chalo.py`, `scraper/tests/unit/test_adapter_cinepax.py`, `scraper/tests/unit/test_adapter_nueplex.py`, `scraper/tests/unit/test_adapter_schedules.py`, `scraper/tests/unit/test_adapter_vista.py`, `scraper/tests/unit/test_capture_fixture.py`, `scripts/capture_fixture.py`.

- `captured_at` — When the fixture was captured (aware), if the manifest says. Offline runs use it as
- `fixture_key` — How a recorded response is looked up: the URL for GET · method, URL and the sorted

### [`scraper/src/moviespk_scraper/core/redact.py`](../../../scraper/src/moviespk_scraper/core/redact.py)

Strip cookies and credentials from captured payloads (fixtures, P1-05 · debug artifacts, §10.3 step 1).

Definitions include `redact_text`, `redact_json`, `clean_body`, `url_has_secret_params`.

Referenced by `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/tests/unit/test_capture_fixture.py`, `scripts/capture_fixture.py`.

### [`scraper/src/moviespk_scraper/core/retry.py`](../../../scraper/src/moviespk_scraper/core/retry.py)

Retry policy (plan §10.2).

Definitions include `parse_retry_after`, `is_retryable`, `make_wait`, `retrying`.

Uses `scraper/src/moviespk_scraper/core/errors.py`.

Referenced by `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/services/tmdb.py`, `scraper/tests/unit/test_http_client.py`.

### [`scraper/src/moviespk_scraper/core/robots.py`](../../../scraper/src/moviespk_scraper/core/robots.py)

robots.txt parsing, per-path checks and evidence hashing (plan §10.2, P0-07).

Definitions include `RobotsDisallowedError`, `robots_url`, `product_token`, `normalized_text_sha256`, `_Rule`, `_Group`, `_compile`, `_parse`, `_looks_like_html`, `RobotsPolicy`.

Referenced by `scraper/src/moviespk_scraper/core/errors.py`, `scraper/src/moviespk_scraper/core/evidence.py`, `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/pipeline/canary.py`, `scraper/tests/unit/test_snapshot_evidence.py`, `scripts/snapshot_evidence.py`.

- `robots_url` — The robots.txt URL for the scheme and host of url.
- `product_token` — Product token used to match robots groups (MoviesPKBot/1.0 (...) → MoviesPKBot).
- `normalized_text_sha256` — SHA-256 of text after NFKC, line-ending unification, per-line trim, whitespace
- `_looks_like_html` — A robots.txt never starts with  · an HTML page (error page, soft 404) does.
- `from_response` — Build from an HTTP status (None = network failure) and body.
- `blocked` — True when robots.txt was unreachable (the run must report blocked).
- `check` — Raise :class:RobotsDisallowedError if url may not be fetched.
- `crawl_delay_ms` — Crawl-delay for our group in milliseconds, if any.
- `effective_delay_ms` — Crawl-delay is honoured when larger than min_delay_ms.

### [`scraper/src/moviespk_scraper/core/throttle.py`](../../../scraper/src/moviespk_scraper/core/throttle.py)

Per-host politeness (plan §10.2).

Definitions include `HostThrottle`.

Referenced by `scraper/src/moviespk_scraper/core/http.py`, `scraper/tests/unit/test_throttle.py`.

### [`scraper/src/moviespk_scraper/db/__init__.py`](../../../scraper/src/moviespk_scraper/db/__init__.py)

Python package boundary for db. MongoDB access (plan P1-10).

### [`scraper/src/moviespk_scraper/db/client.py`](../../../scraper/src/moviespk_scraper/db/client.py)

MongoDB client (plan §9.2-style settings for the scraper, P1-10).

Definitions include `DatabaseUnavailableError`, `DbSettings`, `connect`.

Referenced by `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/db/repositories.py`, `scraper/src/moviespk_scraper/pipeline/canary.py`, `scraper/src/moviespk_scraper/pipeline/maintenance.py`, `scraper/src/moviespk_scraper/pipeline/reconcile.py`, `scraper/src/moviespk_scraper/pipeline/sync_cinemas.py`, `scraper/src/moviespk_scraper/pipeline/upsert.py`, `scraper/src/moviespk_scraper/runner.py`, `scraper/src/moviespk_scraper/services/export.py`, `scraper/src/moviespk_scraper/services/health.py`, `scraper/src/moviespk_scraper/services/images.py`, `scraper/tests/integration/conftest.py`, `scraper/tests/integration/test_blocked_streak.py`, `scraper/tests/integration/test_canary_db.py`, `scraper/tests/integration/test_export_restore.py`, `scraper/tests/integration/test_image_alerts.py`, `scraper/tests/integration/test_maintenance_db.py`, `scraper/tests/integration/test_purge_cinema.py`, `scraper/tests/integration/test_reconcile.py`, `scraper/tests/integration/test_relink.py`, `scraper/tests/integration/test_review_aliases_db.py`, `scraper/tests/integration/test_status_query.py`, `scraper/tests/integration/test_upsert.py`, `scripts/purge_cinema.py`, `scripts/restore_export.py`, `scripts/review_aliases.py`.

### [`scraper/src/moviespk_scraper/db/repositories.py`](../../../scraper/src/moviespk_scraper/db/repositories.py)

Collection access (plan §8.1, §8.4, P1-10).

Definitions include `bulk_upsert`, `cinema_ids`, `disable_cinemas`, `find_movie`, `slug_taken`, `upsert_movie`, `raise_last_showing`, `load_aliases`, `tmdb_refresh_times`, `alias_id`, `alias_op`, `recent_ok_showtime_counts`, `upcoming_showtime_count`, `recent_image_failures`, `status_streak`, `last_success_at`, `storage_bytes`, `new_unresolved_movies`.

Uses `scraper/src/moviespk_scraper/models/vocab.py`, `scraper/src/moviespk_scraper/db/client.py`.

Referenced by `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/pipeline/canary.py`, `scraper/src/moviespk_scraper/pipeline/maintenance.py`, `scraper/src/moviespk_scraper/pipeline/reconcile.py`, `scraper/src/moviespk_scraper/pipeline/sync_cinemas.py`, `scraper/src/moviespk_scraper/pipeline/upsert.py`, `scraper/src/moviespk_scraper/runner.py`, `scraper/src/moviespk_scraper/services/export.py`, `scraper/src/moviespk_scraper/services/health.py`, `scraper/src/moviespk_scraper/services/images.py`, `scraper/tests/integration/test_blocked_streak.py`, `scraper/tests/integration/test_canary_db.py`, `scraper/tests/integration/test_upsert.py`, `scripts/purge_cinema.py`, `scripts/review_aliases.py`.

- `bulk_upsert` — Unordered bulk write · one failing document does not stop the others (§8.4).
- `raise_last_showing` — lastShowingAt only moves forward ($max).
- `tmdb_refresh_times` — tmdbRefreshedAt of every stored movie with a tmdbId (§10.4 step 8).
- `alias_id` — _id is the normalized alias · a cinema-specific alias is aliascinemaId.
- `recent_ok_showtime_counts` — Showtime counts of the cinema's latest ok full runs that listed shows, newest
- `upcoming_showtime_count` — The cinema's active showtimes that have not started yet (the run guards, §8.4).
- `recent_image_failures` — counts.imagesFailed of the cinema's latest full runs, newest first.
- `status_streak` — How many of the cinema's latest job runs in a row have status.
- `last_success_at` — finishedAt of the cinema's latest ok/partial run of job (30-day TTL).
- `storage_bytes` — Data + indexes of the database (what the Atlas free-tier 512 MB limit counts).
- `new_unresolved_movies` — Provisional and unmatched movies created since since, by title.

### [`scraper/src/moviespk_scraper/models/__init__.py`](../../../scraper/src/moviespk_scraper/models/__init__.py)

Python package boundary for models. Pydantic models (shared contract) and vocabularies.

### [`scraper/src/moviespk_scraper/models/contract.py`](../../../scraper/src/moviespk_scraper/models/contract.py)

Pydantic models for the shared contract (shared/schemas/.json).

Definitions include `_utc_string_form`, `_require_utc`, `_text`, `ContractModel`, `LatLng`, `_check_lng_lat`, `GeoPoint`, `CinemaHealth`, `SeatStatus`, `City`, `_CinemaBase`, `Cinema`, `CinemaResponse`, `Poster`, `Backdrop`, `Rating`, `Movie`, `ShowtimeCinema`, `ShowtimeMovie`, `Showtime`, `RunCounts`, `RunError`, `MaintenanceCounts`, `ScrapeRun`, `Meta`, `Envelope`, `ErrorBody`, `ErrorResponse`.

Referenced by `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/services/health.py`, `scraper/tests/contract/test_contract.py`.

### [`scraper/src/moviespk_scraper/models/vocab.py`](../../../scraper/src/moviespk_scraper/models/vocab.py)

Shared vocabularies, written by hand to match shared/constants/.json.

Referenced by `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/db/repositories.py`, `scraper/src/moviespk_scraper/pipeline/ids.py`, `scraper/src/moviespk_scraper/pipeline/maintenance.py`, `scraper/src/moviespk_scraper/pipeline/match.py`, `scraper/src/moviespk_scraper/pipeline/normalize.py`, `scraper/src/moviespk_scraper/pipeline/validate.py`, `scraper/src/moviespk_scraper/runner.py`, `scraper/src/moviespk_scraper/services/health.py`, `scraper/src/moviespk_scraper/services/images.py`, `scraper/tests/unit/test_exit_rule.py`, `scraper/tests/unit/test_images.py`.

### [`scraper/src/moviespk_scraper/pipeline/__init__.py`](../../../scraper/src/moviespk_scraper/pipeline/__init__.py)

Python package boundary for pipeline.

### [`scraper/src/moviespk_scraper/pipeline/availability.py`](../../../scraper/src/moviespk_scraper/pipeline/availability.py)

Private, per-screening evidence.

Definitions include `vista_flags`, `observations`.

Uses `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/offline.py`, `scraper/src/moviespk_scraper/pipeline/normalize.py`.

Referenced by `scraper/src/moviespk_scraper/runner.py`, `scraper/tests/unit/test_availability.py`, `scraper/tests/unit/test_seat_pilot.py`.

- `vista_flags` — Use public movie IDs and the original icon labels on individual show links.

### [`scraper/src/moviespk_scraper/pipeline/canary.py`](../../../scraper/src/moviespk_scraper/pipeline/canary.py)

Canary, every 4 hours (plan §10.5 scrape-canary, §18.1, P2-03).

Definitions include `CanaryReport`, `CanaryContext`, `maintenance_hook`, `_alert`, `evidence_alerts`, `_terms_hash`, `probe_targets`, `ProbeResult`, `probe`, `_latest`, `count_alert`, `stale_alert`, `storage_alert`, `digest_body`, `run_canary`, `_database_checks`.

Uses `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/adapters/registry.py`, `scraper/src/moviespk_scraper/core/circuit_breaker.py`, `scraper/src/moviespk_scraper/core/clock.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/errors.py`, `scraper/src/moviespk_scraper/core/evidence.py`, `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/core/robots.py`, `scraper/src/moviespk_scraper/db/repositories.py`, `scraper/src/moviespk_scraper/db/client.py`, `scraper/src/moviespk_scraper/services/alerts.py`, `scraper/src/moviespk_scraper/pipeline/maintenance.py`.

Referenced by `scraper/src/moviespk_scraper/cli.py`, `scraper/tests/integration/test_canary_db.py`, `scraper/tests/unit/test_canary.py`.

- `maintenance_hook` — P2-10: TMDB purge, R2 usage record, orphan cleanup on UTC day 1.
- `evidence_alerts` — Robots and terms re-check for one cinema: (alerts, notes).
- `probe_targets` — The first enabled cinema of each adapter.
- `probe` — Fetch and parse one adapter's known page.
- `count_alert` — Latest ok count vs the median of the 7 ok runs before it. Needs 8 runs.

### [`scraper/src/moviespk_scraper/pipeline/ids.py`](../../../scraper/src/moviespk_scraper/pipeline/ids.py)

Canonical showtime ID (plan §8.1).

Definitions include `canonical_hall`, `movie_key`, `utc_iso_seconds`, `showtime_id`.

Uses `scraper/src/moviespk_scraper/models/vocab.py`, `scraper/src/moviespk_scraper/pipeline/text.py`.

Referenced by `scraper/src/moviespk_scraper/pipeline/normalize.py`, `scraper/src/moviespk_scraper/pipeline/upsert.py`, `scraper/src/moviespk_scraper/services/seat_report.py`, `scraper/tests/integration/test_relink.py`, `scraper/tests/integration/test_upsert.py`, `scraper/tests/unit/test_ids.py`, `scraper/tests/unit/test_normalize.py`, `scripts/seed_dev.py`.

### [`scraper/src/moviespk_scraper/pipeline/maintenance.py`](../../../scraper/src/moviespk_scraper/pipeline/maintenance.py)

Canary maintenance including movie retention, storage accounting and orphan cleanup.

Definitions include `Bucket`, `MaintenanceCounts`, `variant_keys`, `_stem`, `purge_candidates`, `purge_tmdb`, `usage_alert`, `record_usage`, `orphans`, `referenced_stems`, `cleanup_orphans`, `run_maintenance`.

Uses `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/db/repositories.py`, `scraper/src/moviespk_scraper/db/client.py`, `scraper/src/moviespk_scraper/models/vocab.py`, `scraper/src/moviespk_scraper/services/alerts.py`, `scraper/src/moviespk_scraper/services/images.py`, `scraper/src/moviespk_scraper/services/r2.py`.

Referenced by `scraper/src/moviespk_scraper/pipeline/canary.py`.

- `orphans` — Objects whose stem no movie references and that are older than the grace period.
- `referenced_stems` — Every poster and backdrop stem a movie points to: these objects are never orphans.

### [`scraper/src/moviespk_scraper/pipeline/match.py`](../../../scraper/src/moviespk_scraper/pipeline/match.py)

Movie matching against TMDB (plan §10.4, P1-09).

Definitions include `Alias`, `MatchResult`, `AliasTable`, `fold_accents`, `score_candidate`, `needs_refresh`, `refresh_schedule`, `Matcher`.

Uses `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/logging.py`, `scraper/src/moviespk_scraper/models/vocab.py`, `scraper/src/moviespk_scraper/services/tmdb.py`, `scraper/src/moviespk_scraper/pipeline/normalize.py`.

Referenced by `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/pipeline/upsert.py`, `scraper/src/moviespk_scraper/runner.py`, `scraper/tests/integration/test_reconcile.py`, `scraper/tests/integration/test_relink.py`, `scripts/review_aliases.py`.

- `from_document` — A movie_aliases document (_id = alias or aliascinemaId).
- `poster_path` — For the image step only (P1-23) · never stored.
- `fold_accents` — For comparing titles only: a Turkish dotless-i spelling and belkis,
- `needs_refresh` — Matched, now-showing movies are refreshed from TMDB at least every 7 days.
- `refresh_schedule` — tmdbId → due, from the stored movies' tmdbRefreshedAt by tmdbId. A film no
- `_refresh` — The film's details when its stored TMDB data is due, else None.

### [`scraper/src/moviespk_scraper/pipeline/normalize.py`](../../../scraper/src/moviespk_scraper/pipeline/normalize.py)

Normalizer (plan §10.3 step 2, P1-07): raw adapter rows → clean, typed rows.

Definitions include `ParsedTitle`, `_words`, `_is_marker_group`, `_marker_languages`, `_marker_languages_spoken`, `parse_title`, `title_key`, `to_utc`, `map_format`, `map_language`, `map_genres`, `NormalizedMovie`, `NormalizedShowtime`, `normalize_movie`, `normalize_showtime`.

Uses `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/core/clock.py`, `scraper/src/moviespk_scraper/models/vocab.py`, `scraper/src/moviespk_scraper/pipeline/ids.py`, `scraper/src/moviespk_scraper/pipeline/text.py`.

Referenced by `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/pipeline/availability.py`, `scraper/src/moviespk_scraper/pipeline/match.py`, `scraper/src/moviespk_scraper/pipeline/upsert.py`, `scraper/src/moviespk_scraper/pipeline/validate.py`, `scraper/tests/integration/test_relink.py`, `scraper/tests/unit/test_availability.py`, `scraper/tests/unit/test_match.py`, `scraper/tests/unit/test_seat_pilot.py`, `scraper/tests/unit/test_validate.py`, `scripts/review_aliases.py`.

- `_marker_languages` — Spoken languages named in one marker group, dubbed language first.
- `parse_title` — Split format, language and age markers out of a listed title.
- `title_key` — Matching key (plan §10.4 step 1): lowercase, punctuation removed, spaces collapsed.
- `to_utc` — Naive → PKT · any aware time → UTC, to the second.

### [`scraper/src/moviespk_scraper/pipeline/reconcile.py`](../../../scraper/src/moviespk_scraper/pipeline/reconcile.py)

Reconcile and run guards (plan §8.4, P1-11).

Definitions include `ReconcileCounts`, `guard_reason`, `reconcile`.

Uses `scraper/src/moviespk_scraper/db/repositories.py`, `scraper/src/moviespk_scraper/db/client.py`.

Referenced by `scraper/src/moviespk_scraper/runner.py`, `scraper/tests/unit/test_guards.py`.

- `guard_reason` — Why this run must be failed (zero-result or median guard), or None.
- `reconcile` — Count a miss for every active, unseen show in now, until · cancel at 2 misses.

### [`scraper/src/moviespk_scraper/pipeline/seats.py`](../../../scraper/src/moviespk_scraper/pipeline/seats.py)

A listing count is an observation of inventory, not a booking guarantee.

Definitions include `seat_status`, `seats_field`.

Referenced by `scraper/src/moviespk_scraper/pipeline/upsert.py`, `scraper/tests/unit/test_seats.py`.

### [`scraper/src/moviespk_scraper/pipeline/sync_cinemas.py`](../../../scraper/src/moviespk_scraper/pipeline/sync_cinemas.py)

cinemas.yml → cinemas (plan §8.1, P1-10), at the start of every full run.

Definitions include `SyncResult`, `cinema_update`, `sync_cinemas`.

Uses `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/db/repositories.py`, `scraper/src/moviespk_scraper/db/client.py`.

Referenced by `scraper/src/moviespk_scraper/cli.py`, `scraper/tests/integration/test_relink.py`, `scraper/tests/integration/test_upsert.py`.

### [`scraper/src/moviespk_scraper/pipeline/text.py`](../../../scraper/src/moviespk_scraper/pipeline/text.py)

Text normalization shared by the normalizer and the showtime ID (plan §10.3 step 2).

Definitions include `normalize_text`.

Referenced by `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/pipeline/ids.py`, `scraper/src/moviespk_scraper/pipeline/normalize.py`, `scraper/src/moviespk_scraper/pipeline/validate.py`.

### [`scraper/src/moviespk_scraper/pipeline/upsert.py`](../../../scraper/src/moviespk_scraper/pipeline/upsert.py)

Upsert movies, showtimes and aliases for one cinema (plan §8.1, §8.4, §10.3 step 5).

Definitions include `slugify`, `local_key_for`, `StoredMovie`, `UpsertCounts`, `_cinema_fields`, `_tmdb_fields`, `_unique_slug`, `upsert_movie`, `relink_showtimes`, `_upsert_movie`, `showtime_update`, `_alias_ops`, `upsert_cinema`.

Uses `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/db/repositories.py`, `scraper/src/moviespk_scraper/db/client.py`, `scraper/src/moviespk_scraper/pipeline/ids.py`, `scraper/src/moviespk_scraper/pipeline/match.py`, `scraper/src/moviespk_scraper/pipeline/normalize.py`, `scraper/src/moviespk_scraper/pipeline/seats.py`, `scraper/src/moviespk_scraper/pipeline/validate.py`.

Referenced by `scraper/src/moviespk_scraper/runner.py`, `scraper/tests/integration/test_relink.py`, `scraper/tests/integration/test_upsert.py`.

- `slugify` — ASCII slug · a title with no Latin letters (Urdu) gets movie-hash8.
- `upsert_movie` — The stored movie and the number of showtimes re-linked to it.
- `relink_showtimes` — Move the showtimes of from_movie_id that were keyed by from_key to the id
- `showtime_update` — The showtime's id and its upsert.
- `upsert_cinema` — Write one cinema's validated, matched rows. Idempotent for the same input and now.

### [`scraper/src/moviespk_scraper/pipeline/validate.py`](../../../scraper/src/moviespk_scraper/pipeline/validate.py)

Validator and sanitizer (plan §10.3 step 3, P1-08).

Definitions include `strip_html`, `cap`, `_clean`, `sanitize_movie`, `sanitize_showtime`, `_http_url`, `ShowtimeRow`, `ValidationResult`, `_reason`, `validate`.

Uses `scraper/src/moviespk_scraper/models/vocab.py`, `scraper/src/moviespk_scraper/pipeline/normalize.py`, `scraper/src/moviespk_scraper/pipeline/text.py`.

Referenced by `scraper/src/moviespk_scraper/pipeline/upsert.py`, `scraper/src/moviespk_scraper/runner.py`, `scraper/tests/integration/test_relink.py`, `scraper/tests/integration/test_upsert.py`.

- `strip_html` — Plain text of value: tags removed, entities decoded, whitespace collapsed.
- `cap` — At most limit characters, cut at a word boundary, ending in an ellipsis.
- `failed` — More than max_invalid_rate of the rows are invalid (plan: above 20%).
- `validate` — Sanitize every row, keep the valid showtimes and count the rest.

### [`scraper/src/moviespk_scraper/runner.py`](../../../scraper/src/moviespk_scraper/runner.py)

Job runner (plan §10.3, P1-04): runs one job over the selected cinemas.

Definitions include `CinemaResult`, `RunReport`, `Services`, `_match_all`, `_run_full`, `_run_images`, `run_cinema`, `_report_health`, `run_job`, `upload_cap_alert`, `report_image_failures`.

Uses `scraper/src/moviespk_scraper/adapters/registry.py`, `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/core/circuit_breaker.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/errors.py`, `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/core/logging.py`, `scraper/src/moviespk_scraper/db/repositories.py`, `scraper/src/moviespk_scraper/db/client.py`, `scraper/src/moviespk_scraper/models/vocab.py`, `scraper/src/moviespk_scraper/pipeline/availability.py`, `scraper/src/moviespk_scraper/pipeline/match.py`, `scraper/src/moviespk_scraper/pipeline/reconcile.py`, `scraper/src/moviespk_scraper/pipeline/upsert.py`, `scraper/src/moviespk_scraper/pipeline/validate.py`, `scraper/src/moviespk_scraper/services/alerts.py`, `scraper/src/moviespk_scraper/services/health.py`, `scraper/src/moviespk_scraper/services/images.py`, `scraper/src/moviespk_scraper/services/r2.py`.

Referenced by `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/services/seat_report.py`, `scraper/tests/integration/test_blocked_streak.py`, `scraper/tests/integration/test_image_alerts.py`, `scraper/tests/integration/test_reconcile.py`, `scraper/tests/unit/test_cli.py`, `scraper/tests/unit/test_exit_rule.py`, `scraper/tests/unit/test_seat_pilot.py`.

- `site_down` — Failed or blocked only because the cinema's own site did not answer.
- `warning` — Not ok, but not a reason to fail the job: the site is down, and not for long.
- `exit_code` — 0 = every cinema ok/partial, or down on its own side for fewer than
- `_match_all` — Match every listed movie, plus any showtime title without a movie entry.
- `_run_images` — Posters for matched movies that have none, were refreshed from TMDB this run, or on
- `_report_health` — scrape_runs + cinemas.health (writing runs only), then alerts (§18.1).
- `upload_cap_alert` — alert images: upload-cap: the 200-uploads-per-run cap was hit (§18.1).
- `report_image_failures` — alert images: upload (§18.1): poster uploads failed for a cinema in this run

### [`scraper/src/moviespk_scraper/services/__init__.py`](../../../scraper/src/moviespk_scraper/services/__init__.py)

Python package boundary for services.

### [`scraper/src/moviespk_scraper/services/alerts.py`](../../../scraper/src/moviespk_scraper/services/alerts.py)

GitHub Issues alerts (plan §18.1, P1-12).

Definitions include `Alert`, `run_url`, `_iso`, `render`, `last_marker`, `Alerter`, `PrintAlerter`, `GitHubAlerter`.

Uses `scraper/src/moviespk_scraper/core/logging.py`, `scraper/src/moviespk_scraper/services/health.py`.

Referenced by `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/pipeline/canary.py`, `scraper/src/moviespk_scraper/pipeline/maintenance.py`, `scraper/src/moviespk_scraper/runner.py`, `scraper/tests/integration/test_blocked_streak.py`, `scraper/tests/integration/test_canary_db.py`, `scraper/tests/integration/test_image_alerts.py`, `scraper/tests/unit/test_canary.py`, `scraper/tests/unit/test_healthcheck.py`, `scraper/tests/unit/test_maintenance.py`, `scripts/healthcheck.py`.

- `_open_issues` — Open alert issues by title, fetched once per run.
- `resolve` — Close the open alert cinema_id: type issues for types.
- `post_digest` — Create the digest issue unless one with this title exists, open or closed (the
- `close_digests` — Close open digest issues created before created_before (7-day lifetime).

### [`scraper/src/moviespk_scraper/services/export.py`](../../../scraper/src/moviespk_scraper/services/export.py)

Weekly export and its validation (plan P2-05, §19).

Definitions include `ExportError`, `CollectionExport`, `_iso`, `write_export`, `count_documents`, `load_export`.

Uses `scraper/src/moviespk_scraper/db/repositories.py`, `scraper/src/moviespk_scraper/db/client.py`.

Referenced by `scraper/src/moviespk_scraper/cli.py`, `scraper/tests/integration/test_export_restore.py`, `scripts/restore_export.py`.

- `write_export` — Export the three collections to out_dir · returns the manifest.
- `load_export` — Read and validate every part of an export. Raises :class:ExportError with a clear

### [`scraper/src/moviespk_scraper/services/health.py`](../../../scraper/src/moviespk_scraper/services/health.py)

Run health (plan §8.1 scrape_runs, P1-12).

Definitions include `RunError`, `RunRecord`, `clean_message`, `github_run_id`, `run_document`, `last_success`, `record_run`.

Uses `scraper/src/moviespk_scraper/db/repositories.py`, `scraper/src/moviespk_scraper/db/client.py`, `scraper/src/moviespk_scraper/models/contract.py`, `scraper/src/moviespk_scraper/models/vocab.py`.

Referenced by `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/runner.py`, `scraper/src/moviespk_scraper/services/alerts.py`.

### [`scraper/src/moviespk_scraper/services/images.py`](../../../scraper/src/moviespk_scraper/services/images.py)

Poster image step (plan §10.3 step 5a, §11.3, P1-23).

Definitions include `PosterProcessingError`, `Processed`, `process_poster`, `process_backdrop`, `_process`, `ImageCounts`, `ImageStep`.

Uses `scraper/src/moviespk_scraper/core/logging.py`, `scraper/src/moviespk_scraper/db/repositories.py`, `scraper/src/moviespk_scraper/db/client.py`, `scraper/src/moviespk_scraper/models/vocab.py`, `scraper/src/moviespk_scraper/services/r2.py`, `scraper/src/moviespk_scraper/services/tmdb.py`.

Referenced by `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/pipeline/maintenance.py`, `scraper/src/moviespk_scraper/runner.py`, `scraper/tests/integration/test_image_alerts.py`, `scraper/tests/integration_r2/test_image_step_r2.py`.

- `process_poster` — Decode, strip metadata, resize to the three widths and encode WebP.
- `process_backdrop` — The same for a backdrop: four widths, named and hashed by the w1920 variant.
- `poster_for` — Run steps 1-5 for one movie. Returns (outcome, PUT count). Never raises.
- `local_poster_for` — The same for a film TMDB does not have, from its approved URL. Never raises.
- `backdrop_for` — The backdrop for one movie, at most once per run. details is this run's TMDB
- `_movie_details` — TMDB details, fetched at most once per movie per run (poster and backdrop).

### [`scraper/src/moviespk_scraper/services/r2.py`](../../../scraper/src/moviespk_scraper/services/r2.py)

R2 object storage for posters (plan §10.3 step 5a.4, §7.4.3, P1-23).

Definitions include `R2Error`, `UploadCapReached`, `R2Settings`, `make_client`, `R2Store`, `StoredObject`, `list_objects`, `delete_object`, `R2Bucket`.

Referenced by `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/pipeline/maintenance.py`, `scraper/src/moviespk_scraper/runner.py`, `scraper/src/moviespk_scraper/services/images.py`, `scraper/tests/integration/test_maintenance_db.py`, `scraper/tests/integration_r2/test_image_step_r2.py`, `scraper/tests/integration_r2/test_maintenance_r2.py`, `scraper/tests/unit/test_maintenance.py`.

- `ensure` — Upload key unless it already exists. Returns True when a PUT happened.
- `list_objects` — Every object under prefix (ListObjectsV2, 1,000 keys per call).

### [`scraper/src/moviespk_scraper/services/seat_compare.py`](../../../scraper/src/moviespk_scraper/services/seat_compare.py)

Compare one sanitized local inventory export with the private 48-hour report.

Definitions include `Provider`, `Seat`, `Decoration`, `Screening`, `Sample`, `SeatMap`, `compare`, `compare_export`, `compare_exports`, `main`.

Uses `scraper/src/moviespk_scraper/adapters/vista_inventory.py`, `scraper/src/moviespk_scraper/core/config.py`.

Referenced by `scraper/src/moviespk_scraper/cli.py`, `scraper/tests/unit/test_seat_pilot.py`, `scraper/tests/unit/test_vista_inventory.py`.

- `counts` — Aggregate in memory. Generic unavailable seats have no known sale state.
- `compare` — Never merge a reseller allocation into the cinema's listing count.
- `compare_exports` — Read only explicitly enabled exports after schedule processing is complete.

### [`scraper/src/moviespk_scraper/services/seat_report.py`](../../../scraper/src/moviespk_scraper/services/seat_report.py)

Private evidence and screening gaps.

Definitions include `coverage`.

Uses `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/pipeline/ids.py`, `scraper/src/moviespk_scraper/runner.py`.

Referenced by `scraper/src/moviespk_scraper/cli.py`, `scraper/tests/unit/test_seat_pilot.py`.

### [`scraper/src/moviespk_scraper/services/tmdb.py`](../../../scraper/src/moviespk_scraper/services/tmdb.py)

TMDB client (plan §10.4 step 7, P1-09).

Definitions include `TmdbError`, `PosterDownloadError`, `_Retryable`, `RateLimiter`, `TmdbCandidate`, `TmdbMovie`, `TmdbConfiguration`, `_date`, `_str`, `TmdbClient`.

Uses `scraper/src/moviespk_scraper/core/logging.py`, `scraper/src/moviespk_scraper/core/retry.py`.

Referenced by `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/pipeline/match.py`, `scraper/src/moviespk_scraper/services/images.py`, `scraper/tests/integration/test_upsert.py`, `scraper/tests/unit/test_images.py`, `scraper/tests/unit/test_review_aliases.py`, `scripts/review_aliases.py`.

- `_with_series_art` — The film's own art always wins · its series fills in only what is missing.
- `configuration` — The image base URL: a cached copy younger than 7 days, else at most one fetch
- `download_poster` — The w780 poster bytes (plan §10.3 step 5a.1): TMDB throttle, 10 s timeout,
- `download_backdrop` — The original backdrop bytes, with the same checks as a poster · when the original
- `download_external_poster` — An owner-approved poster from a cinema's site (poster_url in aliases.yml),
