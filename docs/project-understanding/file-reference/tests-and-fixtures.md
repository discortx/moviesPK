# Test cases, responses and expected results

Development and CI. Removing a test loses the checks below. Fixtures feed offline adapters and snapshots hold expected output. Removing one side breaks comparison. See [suites](../24-testing-and-quality-assurance.md).

[Reading key and cross-reference limits](README.md) · 328 paths

### [`api/test/cities.test.ts`](../../../api/test/cities.test.ts)

Checks the bundled list equals shared/constants/cities.json • every city matches the City contract • returns the envelope with edge cache headers • rejects unknown parameters

Uses `api/src/app.ts`, `api/src/lib/cities.ts`, `api/src/schemas/contract.ts`.

### [`api/test/contract.test.ts`](../../../api/test/contract.test.ts)

Checks every schema type has a Zod schema • every vocabulary file is covered • image constants match

Definitions include `lookup`, `cases`.

Uses `api/src/schemas/contract.ts`, `api/src/schemas/vocab.ts`.

### [`api/test/endpoints.test.ts`](../../../api/test/endpoints.test.ts)

Checks lists enabled cinemas with {lat, lng} and no GeoJSON • filters by city • rejects an unknown city • lists the dates with shows to come in a city, with movie and cinema counts • without a city counts every city · a movie or a cinema narrows it

Definitions include `cinema`, `movie`, `show`.

Uses `api/src/app.ts`, `api/src/routes/movies.ts`, `api/src/db.ts`, `api/src/lib/dates.ts`, `api/src/schemas/contract.ts`.

### [`api/test/global-setup.ts`](../../../api/test/global-setup.ts)

Download the MongoDB binary once, before any test file runs.

Definitions include `setup`.

### [`api/test/health.test.ts`](../../../api/test/health.test.ts)

Checks returns 200 with db ok and no-store when MongoDB answers • returns 503 with db down when the database is not configured • gives up after the 2 s ping timeout when MongoDB is unreachable • applies helmet security headers and a request id • rejects unknown parameters

Definitions include `useDb`.

Uses `api/src/app.ts`, `api/src/db.ts`.

### [`api/test/p3-endpoints.test.ts`](../../../api/test/p3-endpoints.test.ts)

Checks orders enabled cinemas by distance inside the radius • respects radiusKm and limit • returns one enabled cinema • a malformed id never reaches the database • groups the PKT day

Definitions include `cinema`, `show`.

Uses `api/src/app.ts`, `api/src/db.ts`, `api/src/lib/dates.ts`, `api/src/schemas/responses.ts`.

### [`api/test/policies.test.ts`](../../../api/test/policies.test.ts)

Checks the values match the plan • every registered route has a policy • every list route has a cap • a day with 305 shows returns 300 • is stable for the same data although generatedAt changes, and answers 304

Definitions include `expectedCdn`, `rng`, `invalidRequest`.

Uses `api/src/app.ts`, `api/src/db.ts`, `api/src/lib/dates.ts`, `api/src/policies.ts`.

### [`api/test/seats.test.ts`](../../../api/test/seats.test.ts)

Checks masks historical seat data by default • can resume publishing seat data

Uses `api/src/lib/serialize.ts`.

### [`api/test/skeleton.test.ts`](../../../api/test/skeleton.test.ts)

Checks are tuned for serverless • unknown route returns the standard 404 envelope • unexpected errors become a bare 500 without details • ApiError details are kept • logs the path but never the query string

Uses `api/src/app.ts`, `api/src/db.ts`, `api/src/lib/dates.ts`, `api/src/lib/errors.ts`, `api/src/lib/log.ts`, `api/src/middleware/cors.ts`, `api/src/middleware/errorHandler.ts`.

### [`cron-worker/test/index.test.ts`](../../../cron-worker/test/index.test.ts)

Checks /workflows/ • runs scrape-full and healthcheck every hour • adds the canary every 4 hours • adds export on Sundays at 03 UTC only • adds keepalive on the 1st at 05 UTC only

Definitions include `recorder`, `sequence`.

Uses `cron-worker/src/index.ts`.

### [`images-worker/test/env.d.ts`](../../../images-worker/test/env.d.ts)

Worker test binding declarations.

### [`images-worker/test/index.test.ts`](../../../images-worker/test/index.test.ts)

Checks HEAD → 200 with headers and no body • missing object → 404, cacheable for 60 s • HEAD of a missing object → 404 • are resolved by the URL parser first, so they can only reach an allowed key • GET: an R2 exception → 503 no-store

Definitions include `spyEnv`.

Uses `images-worker/src/index.ts`.

### [`scraper/tests/__init__.py`](../../../scraper/tests/__init__.py)

Python package boundary for tests.

### [`scraper/tests/conftest.py`](../../../scraper/tests/conftest.py)

Shared pytest fixtures and setup for this test directory.

Definitions include `_reset_structlog`.

### [`scraper/tests/contract/__init__.py`](../../../scraper/tests/contract/__init__.py)

Python package boundary for contract.

### [`scraper/tests/contract/test_contract.py`](../../../scraper/tests/contract/test_contract.py)

Checks every schema has a model and fixtures • valid fixture passes everywhere • invalid fixture fails everywhere • vocabulary matches shared constants • every vocabulary file is covered

Definitions include `_load`, `_registry`, `_validator`, `_cases`.

Uses `scraper/src/moviespk_scraper/models/contract.py`.

### [`scraper/tests/fixtures/README.md`](../../../scraper/tests/fixtures/README.md)

Offline fixtures

### [`scraper/tests/fixtures/arena-bahria-orchard-lahore/2026-12-05/000-robots-txt.txt`](../../../scraper/tests/fixtures/arena-bahria-orchard-lahore/2026-12-05/000-robots-txt.txt)

Offline replay response for robots txt

### [`scraper/tests/fixtures/arena-bahria-orchard-lahore/2026-12-05/001-api-get-schedules-2-2026-12-05.html`](../../../scraper/tests/fixtures/arena-bahria-orchard-lahore/2026-12-05/001-api-get-schedules-2-2026-12-05.html)

Offline replay response for api get schedules 2 2026 12 05

### [`scraper/tests/fixtures/arena-bahria-orchard-lahore/2026-12-05/002-api-get-schedules-2-2026-12-06.html`](../../../scraper/tests/fixtures/arena-bahria-orchard-lahore/2026-12-05/002-api-get-schedules-2-2026-12-06.html)

Offline replay response for api get schedules 2 2026 12 06

### [`scraper/tests/fixtures/arena-bahria-orchard-lahore/2026-12-05/003-api-get-schedules-2-2026-12-07.html`](../../../scraper/tests/fixtures/arena-bahria-orchard-lahore/2026-12-05/003-api-get-schedules-2-2026-12-07.html)

Offline replay response for api get schedules 2 2026 12 07

### [`scraper/tests/fixtures/arena-bahria-orchard-lahore/2026-12-05/004-api-get-schedules-2-2026-12-08.html`](../../../scraper/tests/fixtures/arena-bahria-orchard-lahore/2026-12-05/004-api-get-schedules-2-2026-12-08.html)

Offline replay response for api get schedules 2 2026 12 08

### [`scraper/tests/fixtures/arena-bahria-orchard-lahore/2026-12-05/005-api-get-schedules-2-2026-12-09.html`](../../../scraper/tests/fixtures/arena-bahria-orchard-lahore/2026-12-05/005-api-get-schedules-2-2026-12-09.html)

Offline replay response for api get schedules 2 2026 12 09

### [`scraper/tests/fixtures/arena-bahria-orchard-lahore/2026-12-05/006-api-get-schedules-2-2026-12-10.html`](../../../scraper/tests/fixtures/arena-bahria-orchard-lahore/2026-12-05/006-api-get-schedules-2-2026-12-10.html)

Offline replay response for api get schedules 2 2026 12 10

### [`scraper/tests/fixtures/arena-bahria-orchard-lahore/2026-12-05/007-api-get-schedules-2-2026-12-11.html`](../../../scraper/tests/fixtures/arena-bahria-orchard-lahore/2026-12-05/007-api-get-schedules-2-2026-12-11.html)

Offline replay response for api get schedules 2 2026 12 11

### [`scraper/tests/fixtures/arena-bahria-orchard-lahore/2026-12-05/manifest.json`](../../../scraper/tests/fixtures/arena-bahria-orchard-lahore/2026-12-05/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/arena-bahria-town-islamabad/2026-12-05/000-robots-txt.txt`](../../../scraper/tests/fixtures/arena-bahria-town-islamabad/2026-12-05/000-robots-txt.txt)

Offline replay response for robots txt

### [`scraper/tests/fixtures/arena-bahria-town-islamabad/2026-12-05/001-api-get-schedules-1-2026-12-05.html`](../../../scraper/tests/fixtures/arena-bahria-town-islamabad/2026-12-05/001-api-get-schedules-1-2026-12-05.html)

Offline replay response for api get schedules 1 2026 12 05

### [`scraper/tests/fixtures/arena-bahria-town-islamabad/2026-12-05/002-api-get-schedules-1-2026-12-06.html`](../../../scraper/tests/fixtures/arena-bahria-town-islamabad/2026-12-05/002-api-get-schedules-1-2026-12-06.html)

Offline replay response for api get schedules 1 2026 12 06

### [`scraper/tests/fixtures/arena-bahria-town-islamabad/2026-12-05/003-api-get-schedules-1-2026-12-07.html`](../../../scraper/tests/fixtures/arena-bahria-town-islamabad/2026-12-05/003-api-get-schedules-1-2026-12-07.html)

Offline replay response for api get schedules 1 2026 12 07

### [`scraper/tests/fixtures/arena-bahria-town-islamabad/2026-12-05/004-api-get-schedules-1-2026-12-08.html`](../../../scraper/tests/fixtures/arena-bahria-town-islamabad/2026-12-05/004-api-get-schedules-1-2026-12-08.html)

Offline replay response for api get schedules 1 2026 12 08

### [`scraper/tests/fixtures/arena-bahria-town-islamabad/2026-12-05/005-api-get-schedules-1-2026-12-09.html`](../../../scraper/tests/fixtures/arena-bahria-town-islamabad/2026-12-05/005-api-get-schedules-1-2026-12-09.html)

Offline replay response for api get schedules 1 2026 12 09

### [`scraper/tests/fixtures/arena-bahria-town-islamabad/2026-12-05/006-api-get-schedules-1-2026-12-10.html`](../../../scraper/tests/fixtures/arena-bahria-town-islamabad/2026-12-05/006-api-get-schedules-1-2026-12-10.html)

Offline replay response for api get schedules 1 2026 12 10

### [`scraper/tests/fixtures/arena-bahria-town-islamabad/2026-12-05/007-api-get-schedules-1-2026-12-11.html`](../../../scraper/tests/fixtures/arena-bahria-town-islamabad/2026-12-05/007-api-get-schedules-1-2026-12-11.html)

Offline replay response for api get schedules 1 2026 12 11

### [`scraper/tests/fixtures/arena-bahria-town-islamabad/2026-12-05/manifest.json`](../../../scraper/tests/fixtures/arena-bahria-town-islamabad/2026-12-05/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/arena-bahria-town-tower-karachi/2026-12-05/000-robots-txt.txt`](../../../scraper/tests/fixtures/arena-bahria-town-tower-karachi/2026-12-05/000-robots-txt.txt)

Offline replay response for robots txt

### [`scraper/tests/fixtures/arena-bahria-town-tower-karachi/2026-12-05/001-api-get-schedules-3-2026-12-05.html`](../../../scraper/tests/fixtures/arena-bahria-town-tower-karachi/2026-12-05/001-api-get-schedules-3-2026-12-05.html)

Offline replay response for api get schedules 3 2026 12 05

### [`scraper/tests/fixtures/arena-bahria-town-tower-karachi/2026-12-05/002-api-get-schedules-3-2026-12-06.html`](../../../scraper/tests/fixtures/arena-bahria-town-tower-karachi/2026-12-05/002-api-get-schedules-3-2026-12-06.html)

Offline replay response for api get schedules 3 2026 12 06

### [`scraper/tests/fixtures/arena-bahria-town-tower-karachi/2026-12-05/003-api-get-schedules-3-2026-12-07.html`](../../../scraper/tests/fixtures/arena-bahria-town-tower-karachi/2026-12-05/003-api-get-schedules-3-2026-12-07.html)

Offline replay response for api get schedules 3 2026 12 07

### [`scraper/tests/fixtures/arena-bahria-town-tower-karachi/2026-12-05/004-api-get-schedules-3-2026-12-08.html`](../../../scraper/tests/fixtures/arena-bahria-town-tower-karachi/2026-12-05/004-api-get-schedules-3-2026-12-08.html)

Offline replay response for api get schedules 3 2026 12 08

### [`scraper/tests/fixtures/arena-bahria-town-tower-karachi/2026-12-05/005-api-get-schedules-3-2026-12-09.html`](../../../scraper/tests/fixtures/arena-bahria-town-tower-karachi/2026-12-05/005-api-get-schedules-3-2026-12-09.html)

Offline replay response for api get schedules 3 2026 12 09

### [`scraper/tests/fixtures/arena-bahria-town-tower-karachi/2026-12-05/006-api-get-schedules-3-2026-12-10.html`](../../../scraper/tests/fixtures/arena-bahria-town-tower-karachi/2026-12-05/006-api-get-schedules-3-2026-12-10.html)

Offline replay response for api get schedules 3 2026 12 10

### [`scraper/tests/fixtures/arena-bahria-town-tower-karachi/2026-12-05/007-api-get-schedules-3-2026-12-11.html`](../../../scraper/tests/fixtures/arena-bahria-town-tower-karachi/2026-12-05/007-api-get-schedules-3-2026-12-11.html)

Offline replay response for api get schedules 3 2026 12 11

### [`scraper/tests/fixtures/arena-bahria-town-tower-karachi/2026-12-05/manifest.json`](../../../scraper/tests/fixtures/arena-bahria-town-tower-karachi/2026-12-05/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/000-robots-txt.html`](../../../scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/001-showtimes-branch-1-date-2026-12-20.html`](../../../scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/001-showtimes-branch-1-date-2026-12-20.html)

Offline replay response for showtimes branch 1 date 2026 12 20

### [`scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/002-showtimes-branch-1-date-2026-12-21.html`](../../../scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/002-showtimes-branch-1-date-2026-12-21.html)

Offline replay response for showtimes branch 1 date 2026 12 21

### [`scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/003-showtimes-branch-1-date-2026-12-22.html`](../../../scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/003-showtimes-branch-1-date-2026-12-22.html)

Offline replay response for showtimes branch 1 date 2026 12 22

### [`scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/004-showtimes-branch-1-date-2026-12-23.html`](../../../scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/004-showtimes-branch-1-date-2026-12-23.html)

Offline replay response for showtimes branch 1 date 2026 12 23

### [`scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/005-showtimes-branch-1-date-2026-12-24.html`](../../../scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/005-showtimes-branch-1-date-2026-12-24.html)

Offline replay response for showtimes branch 1 date 2026 12 24

### [`scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/006-showtimes-branch-1-date-2026-12-25.html`](../../../scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/006-showtimes-branch-1-date-2026-12-25.html)

Offline replay response for showtimes branch 1 date 2026 12 25

### [`scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/007-showtimes-branch-1-date-2026-12-26.html`](../../../scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/007-showtimes-branch-1-date-2026-12-26.html)

Offline replay response for showtimes branch 1 date 2026 12 26

### [`scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/008-showtimes-branch-1-date-2026-12-27.html`](../../../scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/008-showtimes-branch-1-date-2026-12-27.html)

Offline replay response for showtimes branch 1 date 2026 12 27

### [`scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/manifest.json`](../../../scraper/tests/fixtures/chalo-fortress-lahore/2026-12-19/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/000-robots-txt.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/001-api-get-schedules-2-2026-12-05-3.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/001-api-get-schedules-2-2026-12-05-3.html)

Offline replay response for api get schedules 2 2026 12 05 3

### [`scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/002-api-get-schedules-2-2026-12-05-4.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/002-api-get-schedules-2-2026-12-05-4.html)

Offline replay response for api get schedules 2 2026 12 05 4

### [`scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/003-api-get-schedules-2-2026-12-06-3.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/003-api-get-schedules-2-2026-12-06-3.html)

Offline replay response for api get schedules 2 2026 12 06 3

### [`scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/004-api-get-schedules-2-2026-12-06-4.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/004-api-get-schedules-2-2026-12-06-4.html)

Offline replay response for api get schedules 2 2026 12 06 4

### [`scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/005-api-get-schedules-2-2026-12-07-3.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/005-api-get-schedules-2-2026-12-07-3.html)

Offline replay response for api get schedules 2 2026 12 07 3

### [`scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/006-api-get-schedules-2-2026-12-07-4.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/006-api-get-schedules-2-2026-12-07-4.html)

Offline replay response for api get schedules 2 2026 12 07 4

### [`scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/007-api-get-schedules-2-2026-12-08-3.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/007-api-get-schedules-2-2026-12-08-3.html)

Offline replay response for api get schedules 2 2026 12 08 3

### [`scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/008-api-get-schedules-2-2026-12-08-4.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/008-api-get-schedules-2-2026-12-08-4.html)

Offline replay response for api get schedules 2 2026 12 08 4

### [`scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/009-api-get-schedules-2-2026-12-09-3.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/009-api-get-schedules-2-2026-12-09-3.html)

Offline replay response for api get schedules 2 2026 12 09 3

### [`scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/010-api-get-schedules-2-2026-12-09-4.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/010-api-get-schedules-2-2026-12-09-4.html)

Offline replay response for api get schedules 2 2026 12 09 4

### [`scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/011-api-get-schedules-2-2026-12-10-3.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/011-api-get-schedules-2-2026-12-10-3.html)

Offline replay response for api get schedules 2 2026 12 10 3

### [`scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/012-api-get-schedules-2-2026-12-10-4.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/012-api-get-schedules-2-2026-12-10-4.html)

Offline replay response for api get schedules 2 2026 12 10 4

### [`scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/013-api-get-schedules-2-2026-12-11-3.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/013-api-get-schedules-2-2026-12-11-3.html)

Offline replay response for api get schedules 2 2026 12 11 3

### [`scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/014-api-get-schedules-2-2026-12-11-4.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/014-api-get-schedules-2-2026-12-11-4.html)

Offline replay response for api get schedules 2 2026 12 11 4

### [`scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/manifest.json`](../../../scraper/tests/fixtures/cinegold-bahria-town-islamabad/2026-12-05/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/000-robots-txt.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/001-api-get-schedules-3-2026-12-05-6.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/001-api-get-schedules-3-2026-12-05-6.html)

Offline replay response for api get schedules 3 2026 12 05 6

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/002-api-get-schedules-3-2026-12-05-7.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/002-api-get-schedules-3-2026-12-05-7.html)

Offline replay response for api get schedules 3 2026 12 05 7

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/003-api-get-schedules-3-2026-12-05-8.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/003-api-get-schedules-3-2026-12-05-8.html)

Offline replay response for api get schedules 3 2026 12 05 8

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/004-api-get-schedules-3-2026-12-06-6.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/004-api-get-schedules-3-2026-12-06-6.html)

Offline replay response for api get schedules 3 2026 12 06 6

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/005-api-get-schedules-3-2026-12-06-7.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/005-api-get-schedules-3-2026-12-06-7.html)

Offline replay response for api get schedules 3 2026 12 06 7

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/006-api-get-schedules-3-2026-12-06-8.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/006-api-get-schedules-3-2026-12-06-8.html)

Offline replay response for api get schedules 3 2026 12 06 8

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/007-api-get-schedules-3-2026-12-07-6.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/007-api-get-schedules-3-2026-12-07-6.html)

Offline replay response for api get schedules 3 2026 12 07 6

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/008-api-get-schedules-3-2026-12-07-7.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/008-api-get-schedules-3-2026-12-07-7.html)

Offline replay response for api get schedules 3 2026 12 07 7

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/009-api-get-schedules-3-2026-12-07-8.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/009-api-get-schedules-3-2026-12-07-8.html)

Offline replay response for api get schedules 3 2026 12 07 8

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/010-api-get-schedules-3-2026-12-08-6.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/010-api-get-schedules-3-2026-12-08-6.html)

Offline replay response for api get schedules 3 2026 12 08 6

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/011-api-get-schedules-3-2026-12-08-7.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/011-api-get-schedules-3-2026-12-08-7.html)

Offline replay response for api get schedules 3 2026 12 08 7

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/012-api-get-schedules-3-2026-12-08-8.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/012-api-get-schedules-3-2026-12-08-8.html)

Offline replay response for api get schedules 3 2026 12 08 8

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/013-api-get-schedules-3-2026-12-09-6.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/013-api-get-schedules-3-2026-12-09-6.html)

Offline replay response for api get schedules 3 2026 12 09 6

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/014-api-get-schedules-3-2026-12-09-7.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/014-api-get-schedules-3-2026-12-09-7.html)

Offline replay response for api get schedules 3 2026 12 09 7

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/015-api-get-schedules-3-2026-12-09-8.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/015-api-get-schedules-3-2026-12-09-8.html)

Offline replay response for api get schedules 3 2026 12 09 8

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/016-api-get-schedules-3-2026-12-10-6.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/016-api-get-schedules-3-2026-12-10-6.html)

Offline replay response for api get schedules 3 2026 12 10 6

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/017-api-get-schedules-3-2026-12-10-7.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/017-api-get-schedules-3-2026-12-10-7.html)

Offline replay response for api get schedules 3 2026 12 10 7

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/018-api-get-schedules-3-2026-12-10-8.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/018-api-get-schedules-3-2026-12-10-8.html)

Offline replay response for api get schedules 3 2026 12 10 8

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/019-api-get-schedules-3-2026-12-11-6.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/019-api-get-schedules-3-2026-12-11-6.html)

Offline replay response for api get schedules 3 2026 12 11 6

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/020-api-get-schedules-3-2026-12-11-7.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/020-api-get-schedules-3-2026-12-11-7.html)

Offline replay response for api get schedules 3 2026 12 11 7

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/021-api-get-schedules-3-2026-12-11-8.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/021-api-get-schedules-3-2026-12-11-8.html)

Offline replay response for api get schedules 3 2026 12 11 8

### [`scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/manifest.json`](../../../scraper/tests/fixtures/cinegold-bahria-town-karachi/2026-12-05/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/000-robots-txt.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/001-api-get-schedules-1-2026-12-05-1.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/001-api-get-schedules-1-2026-12-05-1.html)

Offline replay response for api get schedules 1 2026 12 05 1

### [`scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/002-api-get-schedules-1-2026-12-05-2.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/002-api-get-schedules-1-2026-12-05-2.html)

Offline replay response for api get schedules 1 2026 12 05 2

### [`scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/003-api-get-schedules-1-2026-12-06-1.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/003-api-get-schedules-1-2026-12-06-1.html)

Offline replay response for api get schedules 1 2026 12 06 1

### [`scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/004-api-get-schedules-1-2026-12-06-2.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/004-api-get-schedules-1-2026-12-06-2.html)

Offline replay response for api get schedules 1 2026 12 06 2

### [`scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/005-api-get-schedules-1-2026-12-07-1.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/005-api-get-schedules-1-2026-12-07-1.html)

Offline replay response for api get schedules 1 2026 12 07 1

### [`scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/006-api-get-schedules-1-2026-12-07-2.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/006-api-get-schedules-1-2026-12-07-2.html)

Offline replay response for api get schedules 1 2026 12 07 2

### [`scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/007-api-get-schedules-1-2026-12-08-1.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/007-api-get-schedules-1-2026-12-08-1.html)

Offline replay response for api get schedules 1 2026 12 08 1

### [`scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/008-api-get-schedules-1-2026-12-08-2.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/008-api-get-schedules-1-2026-12-08-2.html)

Offline replay response for api get schedules 1 2026 12 08 2

### [`scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/009-api-get-schedules-1-2026-12-09-1.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/009-api-get-schedules-1-2026-12-09-1.html)

Offline replay response for api get schedules 1 2026 12 09 1

### [`scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/010-api-get-schedules-1-2026-12-09-2.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/010-api-get-schedules-1-2026-12-09-2.html)

Offline replay response for api get schedules 1 2026 12 09 2

### [`scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/011-api-get-schedules-1-2026-12-10-1.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/011-api-get-schedules-1-2026-12-10-1.html)

Offline replay response for api get schedules 1 2026 12 10 1

### [`scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/012-api-get-schedules-1-2026-12-10-2.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/012-api-get-schedules-1-2026-12-10-2.html)

Offline replay response for api get schedules 1 2026 12 10 2

### [`scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/013-api-get-schedules-1-2026-12-11-1.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/013-api-get-schedules-1-2026-12-11-1.html)

Offline replay response for api get schedules 1 2026 12 11 1

### [`scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/014-api-get-schedules-1-2026-12-11-2.html`](../../../scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/014-api-get-schedules-1-2026-12-11-2.html)

Offline replay response for api get schedules 1 2026 12 11 2

### [`scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/manifest.json`](../../../scraper/tests/fixtures/cinegold-bahria-town-lahore/2026-12-05/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/cinepax-amanah-mall/2026-12-05/000-robots-txt.html`](../../../scraper/tests/fixtures/cinepax-amanah-mall/2026-12-05/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/cinepax-amanah-mall/2026-12-05/001-api-cinemas.json`](../../../scraper/tests/fixtures/cinepax-amanah-mall/2026-12-05/001-api-cinemas.json)

Offline replay response for api cinemas

### [`scraper/tests/fixtures/cinepax-amanah-mall/2026-12-05/002-api-movies-cinemaid-0000000012.json`](../../../scraper/tests/fixtures/cinepax-amanah-mall/2026-12-05/002-api-movies-cinemaid-0000000012.json)

Offline replay response for api movies cinemaid 0000000012

### [`scraper/tests/fixtures/cinepax-amanah-mall/2026-12-05/003-api-advance-booking-cinemaid-0000000012.json`](../../../scraper/tests/fixtures/cinepax-amanah-mall/2026-12-05/003-api-advance-booking-cinemaid-0000000012.json)

Offline replay response for api advance booking cinemaid 0000000012

### [`scraper/tests/fixtures/cinepax-amanah-mall/2026-12-05/manifest.json`](../../../scraper/tests/fixtures/cinepax-amanah-mall/2026-12-05/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/cinepax-boulevard-mall/2026-12-05/000-robots-txt.html`](../../../scraper/tests/fixtures/cinepax-boulevard-mall/2026-12-05/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/cinepax-boulevard-mall/2026-12-05/001-api-cinemas.json`](../../../scraper/tests/fixtures/cinepax-boulevard-mall/2026-12-05/001-api-cinemas.json)

Offline replay response for api cinemas

### [`scraper/tests/fixtures/cinepax-boulevard-mall/2026-12-05/002-api-movies-cinemaid-0000000010.json`](../../../scraper/tests/fixtures/cinepax-boulevard-mall/2026-12-05/002-api-movies-cinemaid-0000000010.json)

Offline replay response for api movies cinemaid 0000000010

### [`scraper/tests/fixtures/cinepax-boulevard-mall/2026-12-05/003-api-advance-booking-cinemaid-0000000010.json`](../../../scraper/tests/fixtures/cinepax-boulevard-mall/2026-12-05/003-api-advance-booking-cinemaid-0000000010.json)

Offline replay response for api advance booking cinemaid 0000000010

### [`scraper/tests/fixtures/cinepax-boulevard-mall/2026-12-05/manifest.json`](../../../scraper/tests/fixtures/cinepax-boulevard-mall/2026-12-05/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/cinepax-hotelone/2026-12-05/000-robots-txt.html`](../../../scraper/tests/fixtures/cinepax-hotelone/2026-12-05/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/cinepax-hotelone/2026-12-05/001-api-cinemas.json`](../../../scraper/tests/fixtures/cinepax-hotelone/2026-12-05/001-api-cinemas.json)

Offline replay response for api cinemas

### [`scraper/tests/fixtures/cinepax-hotelone/2026-12-05/002-api-movies-cinemaid-0000000004.json`](../../../scraper/tests/fixtures/cinepax-hotelone/2026-12-05/002-api-movies-cinemaid-0000000004.json)

Offline replay response for api movies cinemaid 0000000004

### [`scraper/tests/fixtures/cinepax-hotelone/2026-12-05/003-api-advance-booking-cinemaid-0000000004.json`](../../../scraper/tests/fixtures/cinepax-hotelone/2026-12-05/003-api-advance-booking-cinemaid-0000000004.json)

Offline replay response for api advance booking cinemaid 0000000004

### [`scraper/tests/fixtures/cinepax-hotelone/2026-12-05/manifest.json`](../../../scraper/tests/fixtures/cinepax-hotelone/2026-12-05/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/cinepax-jinnah-park/2026-12-05/000-robots-txt.html`](../../../scraper/tests/fixtures/cinepax-jinnah-park/2026-12-05/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/cinepax-jinnah-park/2026-12-05/001-api-cinemas.json`](../../../scraper/tests/fixtures/cinepax-jinnah-park/2026-12-05/001-api-cinemas.json)

Offline replay response for api cinemas

### [`scraper/tests/fixtures/cinepax-jinnah-park/2026-12-05/002-api-movies-cinemaid-0000000003.json`](../../../scraper/tests/fixtures/cinepax-jinnah-park/2026-12-05/002-api-movies-cinemaid-0000000003.json)

Offline replay response for api movies cinemaid 0000000003

### [`scraper/tests/fixtures/cinepax-jinnah-park/2026-12-05/003-api-advance-booking-cinemaid-0000000003.json`](../../../scraper/tests/fixtures/cinepax-jinnah-park/2026-12-05/003-api-advance-booking-cinemaid-0000000003.json)

Offline replay response for api advance booking cinemaid 0000000003

### [`scraper/tests/fixtures/cinepax-jinnah-park/2026-12-05/manifest.json`](../../../scraper/tests/fixtures/cinepax-jinnah-park/2026-12-05/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/cinepax-kings-mall/2026-12-05/000-robots-txt.html`](../../../scraper/tests/fixtures/cinepax-kings-mall/2026-12-05/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/cinepax-kings-mall/2026-12-05/001-api-cinemas.json`](../../../scraper/tests/fixtures/cinepax-kings-mall/2026-12-05/001-api-cinemas.json)

Offline replay response for api cinemas

### [`scraper/tests/fixtures/cinepax-kings-mall/2026-12-05/002-api-movies-cinemaid-0000000006.json`](../../../scraper/tests/fixtures/cinepax-kings-mall/2026-12-05/002-api-movies-cinemaid-0000000006.json)

Offline replay response for api movies cinemaid 0000000006

### [`scraper/tests/fixtures/cinepax-kings-mall/2026-12-05/003-api-advance-booking-cinemaid-0000000006.json`](../../../scraper/tests/fixtures/cinepax-kings-mall/2026-12-05/003-api-advance-booking-cinemaid-0000000006.json)

Offline replay response for api advance booking cinemaid 0000000006

### [`scraper/tests/fixtures/cinepax-kings-mall/2026-12-05/manifest.json`](../../../scraper/tests/fixtures/cinepax-kings-mall/2026-12-05/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/cinepax-mall-of-sialkot/2026-12-05/000-robots-txt.html`](../../../scraper/tests/fixtures/cinepax-mall-of-sialkot/2026-12-05/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/cinepax-mall-of-sialkot/2026-12-05/001-api-cinemas.json`](../../../scraper/tests/fixtures/cinepax-mall-of-sialkot/2026-12-05/001-api-cinemas.json)

Offline replay response for api cinemas

### [`scraper/tests/fixtures/cinepax-mall-of-sialkot/2026-12-05/002-api-movies-cinemaid-0000000013.json`](../../../scraper/tests/fixtures/cinepax-mall-of-sialkot/2026-12-05/002-api-movies-cinemaid-0000000013.json)

Offline replay response for api movies cinemaid 0000000013

### [`scraper/tests/fixtures/cinepax-mall-of-sialkot/2026-12-05/003-api-advance-booking-cinemaid-0000000013.json`](../../../scraper/tests/fixtures/cinepax-mall-of-sialkot/2026-12-05/003-api-advance-booking-cinemaid-0000000013.json)

Offline replay response for api advance booking cinemaid 0000000013

### [`scraper/tests/fixtures/cinepax-mall-of-sialkot/2026-12-05/manifest.json`](../../../scraper/tests/fixtures/cinepax-mall-of-sialkot/2026-12-05/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/cinepax-nayyar-mall/2026-12-05/000-robots-txt.html`](../../../scraper/tests/fixtures/cinepax-nayyar-mall/2026-12-05/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/cinepax-nayyar-mall/2026-12-05/001-api-cinemas.json`](../../../scraper/tests/fixtures/cinepax-nayyar-mall/2026-12-05/001-api-cinemas.json)

Offline replay response for api cinemas

### [`scraper/tests/fixtures/cinepax-nayyar-mall/2026-12-05/002-api-movies-cinemaid-0000000009.json`](../../../scraper/tests/fixtures/cinepax-nayyar-mall/2026-12-05/002-api-movies-cinemaid-0000000009.json)

Offline replay response for api movies cinemaid 0000000009

### [`scraper/tests/fixtures/cinepax-nayyar-mall/2026-12-05/003-api-advance-booking-cinemaid-0000000009.json`](../../../scraper/tests/fixtures/cinepax-nayyar-mall/2026-12-05/003-api-advance-booking-cinemaid-0000000009.json)

Offline replay response for api advance booking cinemaid 0000000009

### [`scraper/tests/fixtures/cinepax-nayyar-mall/2026-12-05/manifest.json`](../../../scraper/tests/fixtures/cinepax-nayyar-mall/2026-12-05/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/cinepax-ocean-mall/2026-11-25/000-robots-txt.html`](../../../scraper/tests/fixtures/cinepax-ocean-mall/2026-11-25/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/cinepax-ocean-mall/2026-11-25/001-api-cinemas.json`](../../../scraper/tests/fixtures/cinepax-ocean-mall/2026-11-25/001-api-cinemas.json)

Offline replay response for api cinemas

### [`scraper/tests/fixtures/cinepax-ocean-mall/2026-11-25/002-api-movies-cinemaid-0000000002.json`](../../../scraper/tests/fixtures/cinepax-ocean-mall/2026-11-25/002-api-movies-cinemaid-0000000002.json)

Offline replay response for api movies cinemaid 0000000002

### [`scraper/tests/fixtures/cinepax-ocean-mall/2026-11-25/003-api-advance-booking-cinemaid-0000000002.json`](../../../scraper/tests/fixtures/cinepax-ocean-mall/2026-11-25/003-api-advance-booking-cinemaid-0000000002.json)

Offline replay response for api advance booking cinemaid 0000000002

### [`scraper/tests/fixtures/cinepax-ocean-mall/2026-11-25/manifest.json`](../../../scraper/tests/fixtures/cinepax-ocean-mall/2026-11-25/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/cinepax-packages-mall/2026-11-25/000-robots-txt.html`](../../../scraper/tests/fixtures/cinepax-packages-mall/2026-11-25/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/cinepax-packages-mall/2026-11-25/001-api-cinemas.json`](../../../scraper/tests/fixtures/cinepax-packages-mall/2026-11-25/001-api-cinemas.json)

Offline replay response for api cinemas

### [`scraper/tests/fixtures/cinepax-packages-mall/2026-11-25/002-api-movies-cinemaid-0000000014.json`](../../../scraper/tests/fixtures/cinepax-packages-mall/2026-11-25/002-api-movies-cinemaid-0000000014.json)

Offline replay response for api movies cinemaid 0000000014

### [`scraper/tests/fixtures/cinepax-packages-mall/2026-11-25/003-api-advance-booking-cinemaid-0000000014.json`](../../../scraper/tests/fixtures/cinepax-packages-mall/2026-11-25/003-api-advance-booking-cinemaid-0000000014.json)

Offline replay response for api advance booking cinemaid 0000000014

### [`scraper/tests/fixtures/cinepax-packages-mall/2026-11-25/manifest.json`](../../../scraper/tests/fixtures/cinepax-packages-mall/2026-11-25/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/cinepax-packages-mall/2026-12-16/000-robots-txt.html`](../../../scraper/tests/fixtures/cinepax-packages-mall/2026-12-16/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/cinepax-packages-mall/2026-12-16/001-api-cinemas.json`](../../../scraper/tests/fixtures/cinepax-packages-mall/2026-12-16/001-api-cinemas.json)

Offline replay response for api cinemas

### [`scraper/tests/fixtures/cinepax-packages-mall/2026-12-16/002-api-movies-cinemaid-0000000014.json`](../../../scraper/tests/fixtures/cinepax-packages-mall/2026-12-16/002-api-movies-cinemaid-0000000014.json)

Offline replay response for api movies cinemaid 0000000014

### [`scraper/tests/fixtures/cinepax-packages-mall/2026-12-16/003-api-advance-booking-cinemaid-0000000014.json`](../../../scraper/tests/fixtures/cinepax-packages-mall/2026-12-16/003-api-advance-booking-cinemaid-0000000014.json)

Offline replay response for api advance booking cinemaid 0000000014

### [`scraper/tests/fixtures/cinepax-packages-mall/2026-12-16/manifest.json`](../../../scraper/tests/fixtures/cinepax-packages-mall/2026-12-16/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/cinepax-world-trade-center/2026-11-25/000-robots-txt.html`](../../../scraper/tests/fixtures/cinepax-world-trade-center/2026-11-25/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/cinepax-world-trade-center/2026-11-25/001-api-cinemas.json`](../../../scraper/tests/fixtures/cinepax-world-trade-center/2026-11-25/001-api-cinemas.json)

Offline replay response for api cinemas

### [`scraper/tests/fixtures/cinepax-world-trade-center/2026-11-25/002-api-movies-cinemaid-0000000011.json`](../../../scraper/tests/fixtures/cinepax-world-trade-center/2026-11-25/002-api-movies-cinemaid-0000000011.json)

Offline replay response for api movies cinemaid 0000000011

### [`scraper/tests/fixtures/cinepax-world-trade-center/2026-11-25/003-api-advance-booking-cinemaid-0000000011.json`](../../../scraper/tests/fixtures/cinepax-world-trade-center/2026-11-25/003-api-advance-booking-cinemaid-0000000011.json)

Offline replay response for api advance booking cinemaid 0000000011

### [`scraper/tests/fixtures/cinepax-world-trade-center/2026-11-25/manifest.json`](../../../scraper/tests/fixtures/cinepax-world-trade-center/2026-11-25/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/cinestar-dha-raya-lahore/2026-12-05/000-robots-txt.html`](../../../scraper/tests/fixtures/cinestar-dha-raya-lahore/2026-12-05/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/cinestar-dha-raya-lahore/2026-12-05/001-browsing-robots-txt.html`](../../../scraper/tests/fixtures/cinestar-dha-raya-lahore/2026-12-05/001-browsing-robots-txt.html)

Offline replay response for browsing robots txt

### [`scraper/tests/fixtures/cinestar-dha-raya-lahore/2026-12-05/002-browsing-general-error.html`](../../../scraper/tests/fixtures/cinestar-dha-raya-lahore/2026-12-05/002-browsing-general-error.html)

Offline replay response for browsing general error

### [`scraper/tests/fixtures/cinestar-dha-raya-lahore/2026-12-05/003-browsing-cinemas-details-0002.html`](../../../scraper/tests/fixtures/cinestar-dha-raya-lahore/2026-12-05/003-browsing-cinemas-details-0002.html)

Offline replay response for browsing cinemas details 0002

### [`scraper/tests/fixtures/cinestar-dha-raya-lahore/2026-12-05/manifest.json`](../../../scraper/tests/fixtures/cinestar-dha-raya-lahore/2026-12-05/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/cinestar-township-lahore/2026-11-28/000-robots-txt.html`](../../../scraper/tests/fixtures/cinestar-township-lahore/2026-11-28/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/cinestar-township-lahore/2026-11-28/001-browsing-robots-txt.html`](../../../scraper/tests/fixtures/cinestar-township-lahore/2026-11-28/001-browsing-robots-txt.html)

Offline replay response for browsing robots txt

### [`scraper/tests/fixtures/cinestar-township-lahore/2026-11-28/002-browsing-general-error.html`](../../../scraper/tests/fixtures/cinestar-township-lahore/2026-11-28/002-browsing-general-error.html)

Offline replay response for browsing general error

### [`scraper/tests/fixtures/cinestar-township-lahore/2026-11-28/003-browsing-cinemas-details-0005.html`](../../../scraper/tests/fixtures/cinestar-township-lahore/2026-11-28/003-browsing-cinemas-details-0005.html)

Offline replay response for browsing cinemas details 0005

### [`scraper/tests/fixtures/cinestar-township-lahore/2026-11-28/manifest.json`](../../../scraper/tests/fixtures/cinestar-township-lahore/2026-11-28/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/cinestar-xin-mall-sargodha/2026-12-05/000-robots-txt.html`](../../../scraper/tests/fixtures/cinestar-xin-mall-sargodha/2026-12-05/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/cinestar-xin-mall-sargodha/2026-12-05/001-browsing-robots-txt.html`](../../../scraper/tests/fixtures/cinestar-xin-mall-sargodha/2026-12-05/001-browsing-robots-txt.html)

Offline replay response for browsing robots txt

### [`scraper/tests/fixtures/cinestar-xin-mall-sargodha/2026-12-05/002-browsing-general-error.html`](../../../scraper/tests/fixtures/cinestar-xin-mall-sargodha/2026-12-05/002-browsing-general-error.html)

Offline replay response for browsing general error

### [`scraper/tests/fixtures/cinestar-xin-mall-sargodha/2026-12-05/003-browsing-cinemas-details-0000000006.html`](../../../scraper/tests/fixtures/cinestar-xin-mall-sargodha/2026-12-05/003-browsing-cinemas-details-0000000006.html)

Offline replay response for browsing cinemas details 0000000006

### [`scraper/tests/fixtures/cinestar-xin-mall-sargodha/2026-12-05/manifest.json`](../../../scraper/tests/fixtures/cinestar-xin-mall-sargodha/2026-12-05/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/cinestar-xinhua-mall-lahore/2026-12-05/000-robots-txt.html`](../../../scraper/tests/fixtures/cinestar-xinhua-mall-lahore/2026-12-05/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/cinestar-xinhua-mall-lahore/2026-12-05/001-browsing-robots-txt.html`](../../../scraper/tests/fixtures/cinestar-xinhua-mall-lahore/2026-12-05/001-browsing-robots-txt.html)

Offline replay response for browsing robots txt

### [`scraper/tests/fixtures/cinestar-xinhua-mall-lahore/2026-12-05/002-browsing-general-error.html`](../../../scraper/tests/fixtures/cinestar-xinhua-mall-lahore/2026-12-05/002-browsing-general-error.html)

Offline replay response for browsing general error

### [`scraper/tests/fixtures/cinestar-xinhua-mall-lahore/2026-12-05/003-browsing-cinemas-details-0001.html`](../../../scraper/tests/fixtures/cinestar-xinhua-mall-lahore/2026-12-05/003-browsing-cinemas-details-0001.html)

Offline replay response for browsing cinemas details 0001

### [`scraper/tests/fixtures/cinestar-xinhua-mall-lahore/2026-12-05/manifest.json`](../../../scraper/tests/fixtures/cinestar-xinhua-mall-lahore/2026-12-05/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/cue-gulberg-lahore/2026-12-20/000-robots-txt.html`](../../../scraper/tests/fixtures/cue-gulberg-lahore/2026-12-20/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/cue-gulberg-lahore/2026-12-20/001-browsing-cinemas-details-1001.html`](../../../scraper/tests/fixtures/cue-gulberg-lahore/2026-12-20/001-browsing-cinemas-details-1001.html)

Offline replay response for browsing cinemas details 1001

### [`scraper/tests/fixtures/cue-gulberg-lahore/2026-12-20/manifest.json`](../../../scraper/tests/fixtures/cue-gulberg-lahore/2026-12-20/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/nueplex-askari-iv-karachi/2026-12-05/000-robots-txt.html`](../../../scraper/tests/fixtures/nueplex-askari-iv-karachi/2026-12-05/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/nueplex-askari-iv-karachi/2026-12-05/001-branch-2.html`](../../../scraper/tests/fixtures/nueplex-askari-iv-karachi/2026-12-05/001-branch-2.html)

Offline replay response for branch 2

### [`scraper/tests/fixtures/nueplex-askari-iv-karachi/2026-12-05/002-root.html`](../../../scraper/tests/fixtures/nueplex-askari-iv-karachi/2026-12-05/002-root.html)

Offline replay response for root

### [`scraper/tests/fixtures/nueplex-askari-iv-karachi/2026-12-05/003-showtime-html-2026-dec-05-all-all.html`](../../../scraper/tests/fixtures/nueplex-askari-iv-karachi/2026-12-05/003-showtime-html-2026-dec-05-all-all.html)

Offline replay response for showtime html 2026 dec 05 all all

### [`scraper/tests/fixtures/nueplex-askari-iv-karachi/2026-12-05/004-showtime-html-2026-dec-06-all-all.html`](../../../scraper/tests/fixtures/nueplex-askari-iv-karachi/2026-12-05/004-showtime-html-2026-dec-06-all-all.html)

Offline replay response for showtime html 2026 dec 06 all all

### [`scraper/tests/fixtures/nueplex-askari-iv-karachi/2026-12-05/manifest.json`](../../../scraper/tests/fixtures/nueplex-askari-iv-karachi/2026-12-05/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/nueplex-dha-karachi/2026-12-05/000-robots-txt.html`](../../../scraper/tests/fixtures/nueplex-dha-karachi/2026-12-05/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/nueplex-dha-karachi/2026-12-05/001-branch-1.html`](../../../scraper/tests/fixtures/nueplex-dha-karachi/2026-12-05/001-branch-1.html)

Offline replay response for branch 1

### [`scraper/tests/fixtures/nueplex-dha-karachi/2026-12-05/002-root.html`](../../../scraper/tests/fixtures/nueplex-dha-karachi/2026-12-05/002-root.html)

Offline replay response for root

### [`scraper/tests/fixtures/nueplex-dha-karachi/2026-12-05/003-showtime-html-2026-dec-05-all-all.html`](../../../scraper/tests/fixtures/nueplex-dha-karachi/2026-12-05/003-showtime-html-2026-dec-05-all-all.html)

Offline replay response for showtime html 2026 dec 05 all all

### [`scraper/tests/fixtures/nueplex-dha-karachi/2026-12-05/004-showtime-html-2026-dec-06-all-all.html`](../../../scraper/tests/fixtures/nueplex-dha-karachi/2026-12-05/004-showtime-html-2026-dec-06-all-all.html)

Offline replay response for showtime html 2026 dec 06 all all

### [`scraper/tests/fixtures/nueplex-dha-karachi/2026-12-05/manifest.json`](../../../scraper/tests/fixtures/nueplex-dha-karachi/2026-12-05/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/universal-emporium-mall-lahore/2026-11-28/000-robots-txt.html`](../../../scraper/tests/fixtures/universal-emporium-mall-lahore/2026-11-28/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/universal-emporium-mall-lahore/2026-11-28/001-browsing-robots-txt.html`](../../../scraper/tests/fixtures/universal-emporium-mall-lahore/2026-11-28/001-browsing-robots-txt.html)

Offline replay response for browsing robots txt

### [`scraper/tests/fixtures/universal-emporium-mall-lahore/2026-11-28/002-browsing-general-error.html`](../../../scraper/tests/fixtures/universal-emporium-mall-lahore/2026-11-28/002-browsing-general-error.html)

Offline replay response for browsing general error

### [`scraper/tests/fixtures/universal-emporium-mall-lahore/2026-11-28/003-browsing-cinemas-details-8888.html`](../../../scraper/tests/fixtures/universal-emporium-mall-lahore/2026-11-28/003-browsing-cinemas-details-8888.html)

Offline replay response for browsing cinemas details 8888

### [`scraper/tests/fixtures/universal-emporium-mall-lahore/2026-11-28/manifest.json`](../../../scraper/tests/fixtures/universal-emporium-mall-lahore/2026-11-28/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/fixtures/universal-grand-mall-multan/2026-12-05/000-robots-txt.html`](../../../scraper/tests/fixtures/universal-grand-mall-multan/2026-12-05/000-robots-txt.html)

Offline replay response for robots txt

### [`scraper/tests/fixtures/universal-grand-mall-multan/2026-12-05/001-browsing-robots-txt.html`](../../../scraper/tests/fixtures/universal-grand-mall-multan/2026-12-05/001-browsing-robots-txt.html)

Offline replay response for browsing robots txt

### [`scraper/tests/fixtures/universal-grand-mall-multan/2026-12-05/002-browsing-general-error.html`](../../../scraper/tests/fixtures/universal-grand-mall-multan/2026-12-05/002-browsing-general-error.html)

Offline replay response for browsing general error

### [`scraper/tests/fixtures/universal-grand-mall-multan/2026-12-05/003-browsing-cinemas-details-9999.html`](../../../scraper/tests/fixtures/universal-grand-mall-multan/2026-12-05/003-browsing-cinemas-details-9999.html)

Offline replay response for browsing cinemas details 9999

### [`scraper/tests/fixtures/universal-grand-mall-multan/2026-12-05/manifest.json`](../../../scraper/tests/fixtures/universal-grand-mall-multan/2026-12-05/manifest.json)

Maps requests to captured responses for this dated offline replay.

### [`scraper/tests/integration/__init__.py`](../../../scraper/tests/integration/__init__.py)

Python package boundary for integration.

### [`scraper/tests/integration/conftest.py`](../../../scraper/tests/integration/conftest.py)

Shared pytest fixtures and setup for this test directory.

Definitions include `mongo_uri`, `db_name`, `db`.

Uses `scraper/src/moviespk_scraper/db/client.py`.

### [`scraper/tests/integration/test_blocked_streak.py`](../../../scraper/tests/integration/test_blocked_streak.py)

Checks third blocked run says drop • streak restarts after a good run • unreachable robots streak does not say drop

Definitions include `Recorder`, `report`.

Uses `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/logging.py`, `scraper/src/moviespk_scraper/db/repositories.py`, `scraper/src/moviespk_scraper/db/client.py`, `scraper/src/moviespk_scraper/runner.py`, `scraper/src/moviespk_scraper/services/alerts.py`.

### [`scraper/tests/integration/test_canary_db.py`](../../../scraper/tests/integration/test_canary_db.py)

Checks fresh and steady cinema raises nothing • low latest run after warm up and staleness • seven runs are still warm up • last success reads only successful runs of the job • digest lists new unresolved titles only

Definitions include `db`, `add_run`, `Collector`, `run_checks`, `types_for`, `seated_checks`.

Uses `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/db/repositories.py`, `scraper/src/moviespk_scraper/db/client.py`, `scraper/src/moviespk_scraper/pipeline/canary.py`, `scraper/src/moviespk_scraper/services/alerts.py`.

### [`scraper/tests/integration/test_export_restore.py`](../../../scraper/tests/integration/test_export_restore.py)

Checks restore reproduces the export • restore then one full run gives working data • export is deterministic • cli export job • damaged export is rejected with zero writes

Definitions include `restore`, `source`, `target`, `snapshot`, `sentinels_only`, `_rewrite`, `_manifest`, `truncated_gzip`, `missing_file`, `count_mismatch`, `missing_manifest`, `bad_json`, `checksum_mismatch`, `unknown_schema`, `collection_not_listed`.

Uses `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/db/client.py`, `scraper/src/moviespk_scraper/services/export.py`, `scraper/tests/integration/test_upsert.py`.

### [`scraper/tests/integration/test_image_alerts.py`](../../../scraper/tests/integration/test_image_alerts.py)

Checks two failing runs in a row alert then a clean run closes • nothing judged without the image step • upload cap alert becomes one issue

Definitions include `Recorder`, `record`, `services`.

Uses `scraper/src/moviespk_scraper/db/client.py`, `scraper/src/moviespk_scraper/runner.py`, `scraper/src/moviespk_scraper/services/alerts.py`, `scraper/src/moviespk_scraper/services/images.py`, `scraper/tests/unit/test_alerts.py`.

### [`scraper/tests/integration/test_maintenance_db.py`](../../../scraper/tests/integration/test_maintenance_db.py)

Checks 91 days is purged 89 days untouched • dry run and missing r2 change nothing • orphans only on day one • purge deletes the backdrop and forgets it • backdrop only movie is still purged

Definitions include `MemoryBucket`, `movie`.

Uses `scraper/src/moviespk_scraper/db/client.py`, `scraper/src/moviespk_scraper/services/r2.py`.

### [`scraper/tests/integration/test_purge_cinema.py`](../../../scraper/tests/integration/test_purge_cinema.py)

Checks dry run deletes nothing • showtimes removes only that cinemas showtimes • all removes cinema runs and non manual aliases movies stay • unknown or malformed id exits 2 with no writes • wrong confirmation aborts with no writes

Definitions include `tool`, `seeded`, `disabled_config`, `counts`, `run`.

Uses `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/db/client.py`, `scraper/tests/integration/test_upsert.py`.

### [`scraper/tests/integration/test_reconcile.py`](../../../scraper/tests/integration/test_reconcile.py)

Checks one miss keeps active two misses cancel and a return reactivates • failed run changes no showtime • zero result run changes no showtime • median guard after warm up • shows that started do not trip the median guard

Definitions include `db`, `run`, `first_session`, `drop_first_session`, `the_dropped_show`, `showtimes`, `RecordingAlerter`.

Uses `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/core/offline.py`, `scraper/src/moviespk_scraper/db/client.py`, `scraper/src/moviespk_scraper/pipeline/match.py`, `scraper/src/moviespk_scraper/runner.py`.

### [`scraper/tests/integration/test_relink.py`](../../../scraper/tests/integration/test_relink.py)

Checks tmdb alias relinks a local movie without duplicates • local key alias merges one cinemas showtimes into the other movie • matched movie is never merged away

Definitions include `run`, `showtimes_of`.

Uses `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/adapters/registry.py`, `scraper/src/moviespk_scraper/core/circuit_breaker.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/core/logging.py`, `scraper/src/moviespk_scraper/core/offline.py`, `scraper/src/moviespk_scraper/db/client.py`, `scraper/src/moviespk_scraper/pipeline/ids.py`, `scraper/src/moviespk_scraper/pipeline/match.py`, `scraper/src/moviespk_scraper/pipeline/normalize.py`, `scraper/src/moviespk_scraper/pipeline/sync_cinemas.py`, `scraper/src/moviespk_scraper/pipeline/upsert.py`, `scraper/src/moviespk_scraper/pipeline/validate.py`, `scraper/tests/integration/test_upsert.py`.

### [`scraper/tests/integration/test_review_aliases_db.py`](../../../scraper/tests/integration/test_review_aliases_db.py)

Checks lists pending suggestions and unmatched titles with upcoming shows

Definitions include `load_tool`, `movie`, `show`.

Uses `scraper/src/moviespk_scraper/db/client.py`.

### [`scraper/tests/integration/test_scripts.py`](../../../scraper/tests/integration/test_scripts.py)

Checks index script is idempotent • seed is idempotent • seed refuses non dev database

Definitions include `_env`, `_run`, `_snapshot`.

### [`scraper/tests/integration/test_status_query.py`](../../../scraper/tests/integration/test_status_query.py)

Checks last runs per cinema use the index • cinema health is one document by id

Definitions include `stages`.

Uses `scraper/src/moviespk_scraper/db/client.py`.

### [`scraper/tests/integration/test_upsert.py`](../../../scraper/tests/integration/test_upsert.py)

Checks running the fixture pipeline twice is identical • vista fixture pipeline is idempotent • recreated movie with same tmdb id keeps showtime ids • hall missing and blank are stored once without hall • documents have the planned shape

Definitions include `rows`, `run_pipeline`, `snapshot`, `FakeTmdb`, `rerun`.

Uses `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/adapters/registry.py`, `scraper/src/moviespk_scraper/core/circuit_breaker.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/core/logging.py`, `scraper/src/moviespk_scraper/core/offline.py`, `scraper/src/moviespk_scraper/db/repositories.py`, `scraper/src/moviespk_scraper/db/client.py`, `scraper/src/moviespk_scraper/pipeline/ids.py`, `scraper/src/moviespk_scraper/pipeline/sync_cinemas.py`, `scraper/src/moviespk_scraper/pipeline/upsert.py`, `scraper/src/moviespk_scraper/pipeline/validate.py`, `scraper/src/moviespk_scraper/services/tmdb.py`.

Referenced by `scraper/tests/integration/test_export_restore.py`, `scraper/tests/integration/test_purge_cinema.py`, `scraper/tests/integration/test_relink.py`.

### [`scraper/tests/integration_r2/__init__.py`](../../../scraper/tests/integration_r2/__init__.py)

Python package boundary for integration_r2.

### [`scraper/tests/integration_r2/test_image_step_r2.py`](../../../scraper/tests/integration_r2/test_image_step_r2.py)

Checks second run creates no objects and changes get new keys

Definitions include `poster`, `FakeTmdb`, `s3`, `keys`, `run`.

Uses `scraper/src/moviespk_scraper/services/images.py`, `scraper/src/moviespk_scraper/services/r2.py`.

### [`scraper/tests/integration_r2/test_maintenance_r2.py`](../../../scraper/tests/integration_r2/test_maintenance_r2.py)

Checks purge 91 days deletes objects 89 days untouched • orphans older than 7 days go referenced and new stay

Definitions include `stem`, `bucket`, `keys`, `seed_movie`.

Uses `scraper/src/moviespk_scraper/services/r2.py`.

### [`scraper/tests/snapshots/chalo/chalo-fortress-lahore.json`](../../../scraper/tests/snapshots/chalo/chalo-fortress-lahore.json)

Expected parsed schedule for chalo-fortress-lahore. A changed result flags adapter drift.

### [`scraper/tests/snapshots/cinepax/cinepax-amanah-mall.json`](../../../scraper/tests/snapshots/cinepax/cinepax-amanah-mall.json)

Expected parsed schedule for cinepax-amanah-mall. A changed result flags adapter drift.

### [`scraper/tests/snapshots/cinepax/cinepax-boulevard-mall.json`](../../../scraper/tests/snapshots/cinepax/cinepax-boulevard-mall.json)

Expected parsed schedule for cinepax-boulevard-mall. A changed result flags adapter drift.

### [`scraper/tests/snapshots/cinepax/cinepax-hotelone.json`](../../../scraper/tests/snapshots/cinepax/cinepax-hotelone.json)

Expected parsed schedule for cinepax-hotelone. A changed result flags adapter drift.

### [`scraper/tests/snapshots/cinepax/cinepax-jinnah-park.json`](../../../scraper/tests/snapshots/cinepax/cinepax-jinnah-park.json)

Expected parsed schedule for cinepax-jinnah-park. A changed result flags adapter drift.

### [`scraper/tests/snapshots/cinepax/cinepax-kings-mall.json`](../../../scraper/tests/snapshots/cinepax/cinepax-kings-mall.json)

Expected parsed schedule for cinepax-kings-mall. A changed result flags adapter drift.

### [`scraper/tests/snapshots/cinepax/cinepax-mall-of-sialkot.json`](../../../scraper/tests/snapshots/cinepax/cinepax-mall-of-sialkot.json)

Expected parsed schedule for cinepax-mall-of-sialkot. A changed result flags adapter drift.

### [`scraper/tests/snapshots/cinepax/cinepax-nayyar-mall.json`](../../../scraper/tests/snapshots/cinepax/cinepax-nayyar-mall.json)

Expected parsed schedule for cinepax-nayyar-mall. A changed result flags adapter drift.

### [`scraper/tests/snapshots/cinepax/cinepax-ocean-mall.json`](../../../scraper/tests/snapshots/cinepax/cinepax-ocean-mall.json)

Expected parsed schedule for cinepax-ocean-mall. A changed result flags adapter drift.

### [`scraper/tests/snapshots/cinepax/cinepax-packages-mall-advance.json`](../../../scraper/tests/snapshots/cinepax/cinepax-packages-mall-advance.json)

Expected parsed schedule for cinepax-packages-mall-advance. A changed result flags adapter drift.

### [`scraper/tests/snapshots/cinepax/cinepax-packages-mall.json`](../../../scraper/tests/snapshots/cinepax/cinepax-packages-mall.json)

Expected parsed schedule for cinepax-packages-mall. A changed result flags adapter drift.

### [`scraper/tests/snapshots/cinepax/cinepax-world-trade-center.json`](../../../scraper/tests/snapshots/cinepax/cinepax-world-trade-center.json)

Expected parsed schedule for cinepax-world-trade-center. A changed result flags adapter drift.

### [`scraper/tests/snapshots/nueplex/nueplex-askari-iv-karachi.json`](../../../scraper/tests/snapshots/nueplex/nueplex-askari-iv-karachi.json)

Expected parsed schedule for nueplex-askari-iv-karachi. A changed result flags adapter drift.

### [`scraper/tests/snapshots/nueplex/nueplex-dha-karachi.json`](../../../scraper/tests/snapshots/nueplex/nueplex-dha-karachi.json)

Expected parsed schedule for nueplex-dha-karachi. A changed result flags adapter drift.

### [`scraper/tests/snapshots/schedules/arena-bahria-orchard-lahore.json`](../../../scraper/tests/snapshots/schedules/arena-bahria-orchard-lahore.json)

Expected parsed schedule for arena-bahria-orchard-lahore. A changed result flags adapter drift.

### [`scraper/tests/snapshots/schedules/arena-bahria-town-islamabad.json`](../../../scraper/tests/snapshots/schedules/arena-bahria-town-islamabad.json)

Expected parsed schedule for arena-bahria-town-islamabad. A changed result flags adapter drift.

### [`scraper/tests/snapshots/schedules/arena-bahria-town-tower-karachi.json`](../../../scraper/tests/snapshots/schedules/arena-bahria-town-tower-karachi.json)

Expected parsed schedule for arena-bahria-town-tower-karachi. A changed result flags adapter drift.

### [`scraper/tests/snapshots/schedules/cinegold-bahria-town-islamabad.json`](../../../scraper/tests/snapshots/schedules/cinegold-bahria-town-islamabad.json)

Expected parsed schedule for cinegold-bahria-town-islamabad. A changed result flags adapter drift.

### [`scraper/tests/snapshots/schedules/cinegold-bahria-town-karachi.json`](../../../scraper/tests/snapshots/schedules/cinegold-bahria-town-karachi.json)

Expected parsed schedule for cinegold-bahria-town-karachi. A changed result flags adapter drift.

### [`scraper/tests/snapshots/schedules/cinegold-bahria-town-lahore.json`](../../../scraper/tests/snapshots/schedules/cinegold-bahria-town-lahore.json)

Expected parsed schedule for cinegold-bahria-town-lahore. A changed result flags adapter drift.

### [`scraper/tests/snapshots/vista/cinestar-dha-raya-lahore.json`](../../../scraper/tests/snapshots/vista/cinestar-dha-raya-lahore.json)

Expected parsed schedule for cinestar-dha-raya-lahore. A changed result flags adapter drift.

### [`scraper/tests/snapshots/vista/cinestar-township-lahore.json`](../../../scraper/tests/snapshots/vista/cinestar-township-lahore.json)

Expected parsed schedule for cinestar-township-lahore. A changed result flags adapter drift.

### [`scraper/tests/snapshots/vista/cinestar-xin-mall-sargodha.json`](../../../scraper/tests/snapshots/vista/cinestar-xin-mall-sargodha.json)

Expected parsed schedule for cinestar-xin-mall-sargodha. A changed result flags adapter drift.

### [`scraper/tests/snapshots/vista/cinestar-xinhua-mall-lahore.json`](../../../scraper/tests/snapshots/vista/cinestar-xinhua-mall-lahore.json)

Expected parsed schedule for cinestar-xinhua-mall-lahore. A changed result flags adapter drift.

### [`scraper/tests/snapshots/vista/cue-gulberg-lahore.json`](../../../scraper/tests/snapshots/vista/cue-gulberg-lahore.json)

Expected parsed schedule for cue-gulberg-lahore. A changed result flags adapter drift.

### [`scraper/tests/snapshots/vista/universal-emporium-mall-lahore.json`](../../../scraper/tests/snapshots/vista/universal-emporium-mall-lahore.json)

Expected parsed schedule for universal-emporium-mall-lahore. A changed result flags adapter drift.

### [`scraper/tests/snapshots/vista/universal-grand-mall-multan.json`](../../../scraper/tests/snapshots/vista/universal-grand-mall-multan.json)

Expected parsed schedule for universal-grand-mall-multan. A changed result flags adapter drift.

### [`scraper/tests/unit/__init__.py`](../../../scraper/tests/unit/__init__.py)

Python package boundary for unit.

### [`scraper/tests/unit/test_adapter_chalo.py`](../../../scraper/tests/unit/test_adapter_chalo.py)

Checks a day parses titles times ids and format • the no films message is an empty day • a date beyond the pill strip has no active pill • an apostrophe in a title is unescaped • unknown format label gives no format

Definitions include `page`, `card`, `run_fixture`, `_run_against`, `_run_with_context`, `dec`.

Uses `scraper/src/moviespk_scraper/adapters/registry.py`, `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/adapters/chalo.py`, `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/core/circuit_breaker.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/errors.py`, `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/core/logging.py`, `scraper/src/moviespk_scraper/core/offline.py`.

### [`scraper/tests/unit/test_adapter_cinepax.py`](../../../scraper/tests/unit/test_adapter_cinepax.py)

Checks fixture output equals snapshot • paused seats keep all showtimes • first cinema has movies and showtimes • late night show maps to next calendar date • drift fixture raises schema drift

Definitions include `cinema_config`, `make_ctx`, `_jsonable`, `_snapshot`, `_drift_fixture`, `_drop`, `_drop_session_key`, `_skew_calendar_date`, `_advance_ctx`, `_film`, `_advance_drift`.

Uses `scraper/src/moviespk_scraper/adapters/registry.py`, `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/adapters/cinepax.py`, `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/core/circuit_breaker.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/errors.py`, `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/core/logging.py`, `scraper/src/moviespk_scraper/core/offline.py`.

### [`scraper/tests/unit/test_adapter_nueplex.py`](../../../scraper/tests/unit/test_adapter_nueplex.py)

Checks showtimes layout • unlabelled late show is the next day • empty day • halls and dates • anything unexpected is drift

Definitions include `show`, `hall`, `page`, `FakeNueplex`.

Uses `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/core/circuit_breaker.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/errors.py`, `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/core/logging.py`, `scraper/src/moviespk_scraper/core/offline.py`.

### [`scraper/tests/unit/test_adapter_schedules.py`](../../../scraper/tests/unit/test_adapter_schedules.py)

Checks arena layout • arena booking buttons • arena button without a time is drift • cinegold layout with lounge as hall • no schedule is an empty day

Definitions include `answer`, `arena_button`, `arena_buttons`, `_run_against`, `dec`.

Uses `scraper/src/moviespk_scraper/adapters/schedules.py`, `scraper/src/moviespk_scraper/core/errors.py`, `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/core/offline.py`, `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/core/circuit_breaker.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/logging.py`.

### [`scraper/tests/unit/test_adapter_vista.py`](../../../scraper/tests/unit/test_adapter_vista.py)

Checks fixture output equals snapshot • counts and shape • films without sessions are skipped • after midnight show uses the datetime not the heading • icon alts split into hall format and language

Definitions include `cinema_config`, `make_ctx`, `_jsonable`, `_snapshot`, `_drift_fixture`.

Uses `scraper/src/moviespk_scraper/adapters/registry.py`, `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/adapters/vista.py`, `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/core/circuit_breaker.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/errors.py`, `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/core/logging.py`, `scraper/src/moviespk_scraper/core/offline.py`.

### [`scraper/tests/unit/test_adapter_vista_headings.py`](../../../scraper/tests/unit/test_adapter_vista_headings.py)

Checks blocks without a heading inherit the previous date • repeated explicit headings still work • each day starts a new inheritance • midnight show in an inherited block keeps its calendar date • an inherited date is still checked against each show

Definitions include `cinema`, `link`, `block`, `film`, `page`, `starts`.

Uses `scraper/src/moviespk_scraper/adapters/vista.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/errors.py`.

### [`scraper/tests/unit/test_alerts.py`](../../../scraper/tests/unit/test_alerts.py)

Checks /issues/ • forced failure creates exactly one issue • repeat within 24h adds no comment • recovery closes the issue • comment after 24h

Definitions include `FakeGitHub`, `github`, `alert`, `run`.

Referenced by `scraper/tests/integration/test_image_alerts.py`, `scraper/tests/unit/test_canary.py`, `scraper/tests/unit/test_maintenance.py`.

### [`scraper/tests/unit/test_availability.py`](../../../scraper/tests/unit/test_availability.py)

Checks flag is not a count • mismatches are unknown • ambiguous keys and contradictions are unknown • optional lookup failure preserves schedule • screening counts only

Definitions include `cinema`, `widget`.

Uses `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/adapters/listing_seats.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/pipeline/availability.py`, `scraper/src/moviespk_scraper/pipeline/normalize.py`.

### [`scraper/tests/unit/test_canary.py`](../../../scraper/tests/unit/test_canary.py)

Checks unchanged evidence raises nothing • newly disallowed path alerts robots • robots hash change without verdict change is logged only • unreachable robots is a note not an alert • changed terms alert

Definitions include `cinema`, `site`, `make_http`, `RecordingAlerter`, `check`, `github`.

Uses `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/evidence.py`, `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/core/logging.py`, `scraper/src/moviespk_scraper/pipeline/canary.py`, `scraper/src/moviespk_scraper/services/alerts.py`, `scraper/tests/unit/test_alerts.py`.

### [`scraper/tests/unit/test_capture_fixture.py`](../../../scraper/tests/unit/test_capture_fixture.py)

Checks json secrets are redacted but ids survive • hidden form tokens are redacted • urls with secret query parameters are refused • written fixture has no cookies and replays • keys embedded in pages are redacted

Definitions include `_load`.

Uses `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/core/offline.py`, `scraper/src/moviespk_scraper/core/redact.py`.

### [`scraper/tests/unit/test_circuit_breaker.py`](../../../scraper/tests/unit/test_circuit_breaker.py)

Checks opens after five consecutive failures • success resets the streak • neutral 4xx neither counts nor resets • 403 429 pattern maps to blocked • hosts are independent

Definitions include `FakeClock`, `clock`, `client`, `router`.

Uses `scraper/src/moviespk_scraper/core/circuit_breaker.py`, `scraper/src/moviespk_scraper/core/http.py`.

### [`scraper/tests/unit/test_cli.py`](../../../scraper/tests/unit/test_cli.py)

Checks offline dry run exits 0 • samples are capped at five • 21 percent invalid fixture fails the cinema • drift exits 1 • robots disallow in fixtures blocks

Definitions include `FakeAdapter`, `fake_adapter`, `no_user_agent`, `config_dir`, `fixtures`, `run`, `SlowAdapter`.

Uses `scraper/src/moviespk_scraper/adapters/registry.py`, `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/core/errors.py`, `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/runner.py`.

### [`scraper/tests/unit/test_config.py`](../../../scraper/tests/unit/test_config.py)

Checks repository config is valid • valid minimal config loads • robots ignore cites adr 0001 • permission granted requires ref • coordinates outside bounding box fail

Definitions include `write`, `cinema`, `problems`, `planned_adapter`.

Uses `scraper/src/moviespk_scraper/adapters/registry.py`, `scraper/src/moviespk_scraper/core/config.py`.

### [`scraper/tests/unit/test_excalibur.py`](../../../scraper/tests/unit/test_excalibur.py)

Checks feed and validators • redirect rechecks robots • only public feeds • engine failure does not resend directly • html listings

Definitions include `engine`, `reply`, `worker`.

Uses `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/core/excalibur.py`, `scraper/src/moviespk_scraper/core/errors.py`, `scraper/src/moviespk_scraper/core/http.py`.

### [`scraper/tests/unit/test_exit_rule.py`](../../../scraper/tests/unit/test_exit_rule.py)

Checks all ok passes • site down for a short while is a warning • open circuit counts as down only when not a refusal • site down too many runs in a row fails • anything else fails at once

Definitions include `_report`, `_down`.

Uses `scraper/src/moviespk_scraper/cli.py`, `scraper/src/moviespk_scraper/models/vocab.py`, `scraper/src/moviespk_scraper/runner.py`.

### [`scraper/tests/unit/test_gen_constants.py`](../../../scraper/tests/unit/test_gen_constants.py)

Checks builds latlng shape • rejects bad city • rejects duplicates • committed cities json is current • check fails when stale

Definitions include `_load`, `_city`.

### [`scraper/tests/unit/test_guards.py`](../../../scraper/tests/unit/test_guards.py)

Checks guard • guard with upcoming • nothing listed is ok for 24 hours only • a site that says it has nothing stays ok past 24 hours • a confirmed empty site lifts only the 24 hour limit

Uses `scraper/src/moviespk_scraper/pipeline/reconcile.py`.

### [`scraper/tests/unit/test_health.py`](../../../scraper/tests/unit/test_health.py)

Checks document matches the contract and expires in 30 days • errors are capped and cleaned • invalid document is rejected • clean message

Definitions include `record`.

### [`scraper/tests/unit/test_healthcheck.py`](../../../scraper/tests/unit/test_healthcheck.py)

Checks healthy closes every issue • site at a missing path opens site down • image base at a missing path opens images down • one failure then success is not an alert • workers daily limit is named

Definitions include `hc`, `healthy`, `status`, `Recorder`, `run`, `data_result`.

Uses `scraper/src/moviespk_scraper/services/alerts.py`.

### [`scraper/tests/unit/test_http_client.py`](../../../scraper/tests/unit/test_http_client.py)

Checks 503 twice then 200 succeeds after backoff • retryable status gives up after three attempts • timeouts and connection errors are retried • no retry on other statuses • 429 honours retry after

Definitions include `FakeClock`, `clock`, `client`, `router`, `_robots`.

Uses `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/core/retry.py`.

### [`scraper/tests/unit/test_http_logging.py`](../../../scraper/tests/unit/test_http_logging.py)

Checks url path drops query and host • request log fields without query • configure logging emits json

Uses `scraper/src/moviespk_scraper/core/http.py`, `scraper/src/moviespk_scraper/core/logging.py`.

### [`scraper/tests/unit/test_ids.py`](../../../scraper/tests/unit/test_ids.py)

Checks missing hall variants give one id • empty hall keeps its slot • five components with hall • timezone is normalized to utc seconds • naive datetime rejected

Uses `scraper/src/moviespk_scraper/pipeline/ids.py`.

### [`scraper/tests/unit/test_images.py`](../../../scraper/tests/unit/test_images.py)

Checks three webp widths keep the aspect ratio • never upscales • metadata is stripped and alpha dropped • hash is deterministic and content addressed • backdrop four webp widths named by kind

Definitions include `wide`, `jpeg`, `tmdb`, `s3`, `missing`, `put`, `FakeTmdb`, `db`, `step`, `RecordingImages`, `run_images`, `stored`.

Uses `scraper/src/moviespk_scraper/models/vocab.py`, `scraper/src/moviespk_scraper/services/tmdb.py`.

### [`scraper/tests/unit/test_keepalive.py`](../../../scraper/tests/unit/test_keepalive.py)

Checks finds every scheduled workflow • ignores workflows without a schedule • dispatch enables every scheduled workflow and opens the issue • second run in the month comments instead • a refused enable fails the run but still reports

Definitions include `keepalive`, `FakeGitHub`, `env`.

### [`scraper/tests/unit/test_lock.py`](../../../scraper/tests/unit/test_lock.py)

Checks every runtime dependency is pinned within its range • every pin is exact and hashed • the production jobs install only the lock

Definitions include `lock`, `direct`.

### [`scraper/tests/unit/test_maintenance.py`](../../../scraper/tests/unit/test_maintenance.py)

Checks purge window limits • purge after 113 fails config validation • export workflow keeps the retention the rule assumes • orphan selection • variant keys follow the kind

Definitions include `fake_github`, `obj`, `ListOnly`, `UploadClient`.

Uses `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/services/alerts.py`, `scraper/src/moviespk_scraper/services/r2.py`, `scraper/tests/unit/test_alerts.py`.

### [`scraper/tests/unit/test_match.py`](../../../scraper/tests/unit/test_match.py)

Checks score 90 or more matches with poster path • score around 75 is provisional with pending alias • no results is unmatched • low score is unmatched without details call • alias hit makes zero tmdb calls

Definitions include `FakeClock`, `clock`, `tmdb`, `router`, `movie`, `search`, `details`, `_aliased`.

Uses `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/pipeline/normalize.py`.

### [`scraper/tests/unit/test_normalize.py`](../../../scraper/tests/unit/test_normalize.py)

Checks dune imax urdu • pkt to utc • aware times are converted not reinterpreted • nfkc and urdu titles • hall

Uses `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/core/clock.py`, `scraper/src/moviespk_scraper/core/logging.py`, `scraper/src/moviespk_scraper/pipeline/ids.py`.

### [`scraper/tests/unit/test_ops_report.py`](../../../scraper/tests/unit/test_ops_report.py)

Checks /actions/workflows/ • longest gap counts the open ends • report lists failures freshness and issues

Definitions include `ops`, `run`, `fake`.

### [`scraper/tests/unit/test_review_aliases.py`](../../../scraper/tests/unit/test_review_aliases.py)

Checks append keeps comments and existing entries • append to an empty list • quotes and long notes are safe • invalid entries leave the file untouched • add command

Definitions include `tool`, `config_dir`, `item`, `run_review`.

Uses `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/services/tmdb.py`.

### [`scraper/tests/unit/test_robots.py`](../../../scraper/tests/unit/test_robots.py)

Checks robots url • product token • specific group verdicts • wildcard group for other agent • disallowed raises before request

Definitions include `_policy`.

### [`scraper/tests/unit/test_seat_pilot.py`](../../../scraper/tests/unit/test_seat_pilot.py)

Checks coverage • local export • reject • ambiguity • disabled

Definitions include `report`.

Uses `scraper/src/moviespk_scraper/adapters/base.py`, `scraper/src/moviespk_scraper/core/config.py`, `scraper/src/moviespk_scraper/pipeline/availability.py`, `scraper/src/moviespk_scraper/pipeline/normalize.py`, `scraper/src/moviespk_scraper/runner.py`, `scraper/src/moviespk_scraper/services/seat_compare.py`, `scraper/src/moviespk_scraper/services/seat_report.py`.

### [`scraper/tests/unit/test_seats.py`](../../../scraper/tests/unit/test_seats.py)

Checks mapping table • filling is never produced • not allowed is always unknown never sold out • allowed carries the run time • allowed without a count is unknown without as of

Uses `scraper/src/moviespk_scraper/pipeline/seats.py`.

### [`scraper/tests/unit/test_smoke.py`](../../../scraper/tests/unit/test_smoke.py)

Checks version • help prints usage • unknown job rejected

Uses `scraper/src/moviespk_scraper/cli.py`.

### [`scraper/tests/unit/test_snapshot_evidence.py`](../../../scraper/tests/unit/test_snapshot_evidence.py)

Checks build evidence verdicts • html text drops scripts • two runs on unchanged pages give same output • disallowed terms page is not fetched • robots 5xx reports unreachable

Definitions include `_load`.

Uses `scraper/src/moviespk_scraper/core/robots.py`.

### [`scraper/tests/unit/test_throttle.py`](../../../scraper/tests/unit/test_throttle.py)

Checks one request in flight per host across threads • different hosts run in parallel

Uses `scraper/src/moviespk_scraper/core/throttle.py`.

### [`scraper/tests/unit/test_validate.py`](../../../scraper/tests/unit/test_validate.py)

Checks invalid rows are counted by reason • invalid rate threshold • threshold is configurable • html in synopsis is stripped • lengths are capped

Definitions include `show`, `movie`.

Uses `scraper/src/moviespk_scraper/pipeline/normalize.py`.

### [`scraper/tests/unit/test_vista_inventory.py`](../../../scraper/tests/unit/test_vista_inventory.py)

Checks separate ids and scope • zero is independent of sold out • rejected summary • no guessing • mismatch

Definitions include `batch`, `check`.

Uses `scraper/src/moviespk_scraper/services/seat_compare.py`.

### [`web/e2e/csp.spec.ts`](../../../web/e2e/csp.spec.ts)

Checks without JavaScript • no CSP violation, and the menus that need scripting are hidden (audit F-017) • hydrated and interactive under the CSP: a filter changes the URL • security headers on every route

Definitions include `recordViolations`.

### [`web/e2e/entrances.spec.ts`](../../../web/e2e/entrances.spec.ts)

Checks the hero, title and pills have their entrances • posters below the screen wait, then rise in as they scroll into view • reduced motion: no entrances and nothing waits • after the first move to another page the entrances are quicker

### [`web/e2e/fixtures/poster.webp`](../../../web/e2e/fixtures/poster.webp)

Browser image test input.

Referenced by `web/e2e/mock-api.mjs`.

### [`web/e2e/flows.spec.ts`](../../../web/e2e/flows.spec.ts)

Checks flow 1: /near-me → grant geolocation → nearest cinemas → showtimes • cinemas: no focus move on a plain visit, a saved location is used, counts follow the day • flow 2: deny → pick a city → open a movie → its showtimes • flow 3: filters update the URL and the results;…

Definitions include `watch`, `expectNoCoordinates`, `expectPosterBudget`, `countLocationRequests`.

### [`web/e2e/foundation.spec.ts`](../../../web/e2e/foundation.spec.ts)

Checks type: Manrope from this origin, and no visible text under 12px • one theme: light whatever the system setting, with no theme state • an unknown route returns HTTP 404 with the custom page and no images • a forced render error shows the error page · Try again and Home…

Definitions include `imageRequests`.

Uses `web/src/components/wadi/mark.generated.ts`.

### [`web/e2e/images.spec.ts`](../../../web/e2e/images.spec.ts)

Checks /cinemas/id: every movie of a long programme shows its poster, fetched as it is scrolled to • /movies/slug: its own poster and sharp backdrop · the backdrop has fetchpriority=high • /lahore (phone): the featured movie • /lahore (desktop): the phone copy is never asked…

Definitions include `watch`, `scrollToBottom`, `rowIsLazy`, `imgSrcOrigins`.

### [`web/e2e/intro.spec.ts`](../../../web/e2e/intro.spec.ts)

Checks plays on the first visit, ignores taps and keys, then reveals the page • plays on a tab • without sessionStorage it plays on every load rather than never • never plays with reduced motion • never plays for automated browsers, so other specs don

### [`web/e2e/language.spec.ts`](../../../web/e2e/language.spec.ts)

Checks the city, day, filters and search words come along • Back goes to the page before, not to the same page in the other language • one language fades into the other · no other page load does • a headline on screen is simply there in the other language • a reader who starts…

### [`web/e2e/locale.spec.ts`](../../../web/e2e/locale.spec.ts)

Checks each page • an unknown address is a whole 404 page in its language, scripts or not • the internal /en address is never public • moving around in Urdu: city, search, a movie and Back • Home opens without a full page load, in both languages

Definitions include `parts`.

Uses `web/src/messages/en.ts`, `web/src/messages/pages.en.ts`, `web/src/messages/pages.ur.ts`, `web/src/messages/ur.ts`.

### [`web/e2e/midnight.spec.ts`](../../../web/e2e/midnight.spec.ts)

Checks a page built today, opened at 00:05 PKT tomorrow, shows tomorrow • the same day: the server

### [`web/e2e/mock-api.mjs`](../../../web/e2e/mock-api.mjs)

Mock MoviesPK API for the E2E specs (plan §13, P3-12).

Definitions include `shows`, `route`.

Uses `shared/constants/cities.json`, `web/e2e/fixtures/poster.webp`.

### [`web/e2e/nav-top.spec.ts`](../../../web/e2e/nav-top.spec.ts)

Checks Search opens in the floating bar too, and Escape gives the bar back

### [`web/e2e/nav.spec.ts`](../../../web/e2e/nav.spec.ts)

Checks wide: tabs, Search and city · the beam is on the current tab and follows the pointer • a page with no tab has no beam, until a tab is pointed at • wide: Search opens in its place and pushes the rest aside · Escape puts everything back • another window size closes Search…

### [`web/e2e/projector.spec.ts`](../../../web/e2e/projector.spec.ts)

Checks wide: the projector comes on after the page, with no CSP violation • a phone never loads it • reduced motion: the still picture, and no worker

### [`web/e2e/routes.spec.ts`](../../../web/e2e/routes.spec.ts)

Checks /near-me is a permanent redirect to /cinemas?near=1 (design.md §0.6) • /lahore renders the city page • /movies lists every movie with the toolbar · ?city= narrows it and the nav follows • the city page • every bundled city has a page

Definitions include `apiShows`, `checkChips`, `openFirstBooking`.

### [`web/e2e/scroll.spec.ts`](../../../web/e2e/scroll.spec.ts)

Checks a cinema opens at its top although the wheel is still turning when it commits • a cinema opens at its top although the page froze as it committed (a slow phone or laptop) • a cinema opens at its top when nothing is scrolling, and then scrolls as usual • the same page…

Definitions include `wheel`, `turnWheel`, `openWhileScrolling`, `openList`.

### [`web/e2e/serve.mjs`](../../../web/e2e/serve.mjs)

Playwright's and Lighthouse's web server (P3-12, P3-13, P3-14): start the mock API, wait until it answers, then build and start Next against it.

Definitions include `waitFor`, `build`, `start`.

### [`web/e2e/urdu-layout.spec.ts`](../../../web/e2e/urdu-layout.spec.ts)

Checks only Urdu pages download the Urdu typefaces • Urdu starts at the right: the name, the tabs and the first poster

### [`web/e2e/view-transitions.spec.ts`](../../../web/e2e/view-transitions.spec.ts)

Checks opening a movie and going Back both morph, and Back keeps the scroll • a movie with cards in two places flies from, and back to, the card that was clicked • the cinema page: the poster flies from the card clicked and back to it, which has focus • the cinema page:…

Definitions include `countTransitions`, `trackFlights`, `cinemaFlight`.

### [`web/test/__snapshots__/seo.test.tsx.snap`](../../../web/test/__snapshots__/seo.test.tsx.snap)

Vitest Snapshot v1, (host)

### [`web/test/cinema-morph.test.tsx`](../../../web/test/cinema-morph.test.tsx)

Checks each card is a tracked place · one poster per card, not the dialog

Uses `web/src/components/CinemaProgramme.tsx`, `web/src/lib/types.ts`.

### [`web/test/cinema.test.tsx`](../../../web/test/cinema.test.tsx)

Checks Google Maps directions to the cinema by name and address, not the stored pin • loads the smallest decorative still only where a movie has one and hides failed artwork • every movie of a long programme has its poster (w185 and w342), loaded lazily • the head: title,…

Definitions include `FakeNavMenu`, `listAt`, `directory`, `movie`, `cinema`, `providers`, `stubApi`.

Uses `web/src/lib/cities.ts`, `web/src/lib/maps.ts`, `web/src/lib/time.ts`, `web/src/features/location/LocationProvider.tsx`, `web/src/features/location/storage.ts`, `web/src/components/CinemaProgramme.tsx`, `web/src/components/CinemaShowtimes.tsx`, `web/src/messages/en.ts`, `web/src/components/CinemasDirectory.tsx`, `web/src/features/location/PageScope.tsx`, `web/src/features/location/useLocation.ts`, `web/src/lib/types.ts`, `web/src/app/[locale]/cinemas/[id]/page.tsx`, `web/src/app/[locale]/cinemas/page.tsx`, `web/src/components/cardMorph.ts`, `web/src/lib/chainLogos.ts`.

### [`web/test/city.test.tsx`](../../../web/test/city.test.tsx)

Checks the bundled list equals shared/constants/cities.json • /city is static for exactly those slugs · others are a 404 • options come from the payload · unknown URL values are ignored • most cinemas first by default, newest with unknown dates last, A–Z · ties A–Z • the movie…

Definitions include `movie`.

Uses `web/src/messages/en.ts`, `web/src/lib/cities.ts`, `web/src/components/CityView.tsx`, `web/src/components/LocationBar.tsx`, `web/src/features/location/LocationProvider.tsx`, `web/src/features/movies/filters.ts`, `web/src/components/CityMovies.tsx`, `web/src/components/Hero.tsx`, `web/src/features/movies/hero.ts`, `web/src/lib/time.ts`, `web/src/app/[locale]/[city]/page.tsx`, `web/src/lib/types.ts`, `web/src/components/StaleNote.tsx`, `web/src/components/MoviesBrowser.tsx`, `web/src/app/[locale]/movies/page.tsx`, `web/src/features/movies/rows.ts`.

### [`web/test/foundation.test.tsx`](../../../web/test/foundation.test.tsx)

Checks builds base/key-ww.webp • srcset per use: list 185+342, small 185, hero 342+780 (w780 only on the hero) • kill switch, missing base or a bad key: no URL at all • w780, w1280 and w1920 in the srcset, w1280 as src • no w1920 for a backdrop stored before it existed,…

Definitions include `images`.

Uses `web/src/messages/en.ts`, `web/src/app/[locale]/not-found.tsx`, `web/src/components/BackdropPicture.tsx`, `web/src/components/Poster.tsx`, `web/src/components/SiteFooter.tsx`, `web/src/lib/api.ts`, `web/src/lib/images.ts`, `web/src/lib/time.ts`.

### [`web/test/glide.test.tsx`](../../../web/test/glide.test.tsx)

Checks places the fill on the chosen pill, then moves it to the next one picked • a group not laid out (a closed dialog): the chosen pill keeps its own fill

Definitions include `Group`.

Uses `web/src/components/useGlide.ts`.

### [`web/test/headers.test.ts`](../../../web/test/headers.test.ts)

Checks the image host is the only external origin, and only in img-src • is same-origin everywhere else, with no framing, plugins or foreign forms • the kill switch or a missing base leaves no external origin at all • every route gets the CSP, Referrer-Policy, nosniff, DENY…

Definitions include `directives`, `externalOrigins`.

Uses `web/next.config.ts`.

### [`web/test/info-pages.test.tsx`](../../../web/test/info-pages.test.tsx)

Checks states sources, robots, booking check, seats, TMDB, contact • ends with More from Wadi: the other launched sites by name, never this one (GR-UI-8) • API down → the page still renders, without the coverage list • names the site once in its title (the layout template…

Uses `web/src/app/[locale]/about/page.tsx`, `web/src/app/[locale]/privacy/page.tsx`, `web/src/app/[locale]/status/page.tsx`, `web/src/app/[locale]/terms/page.tsx`, `web/src/lib/site.ts`.

### [`web/test/locale.test.tsx`](../../../web/test/locale.test.tsx)

Checks Urdu is the plain address after /ur · English has no prefix • other sites, anchors, mail and phone links are left alone • splits an address · a name that only starts with ur or en is not a language • every page folder has a rewrite, in both languages • the home address…

Uses `web/src/messages/ur.ts`, `web/next.config.ts`, `web/src/components/LocaleLink.tsx`, `web/src/features/locale/LocaleProvider.tsx`, `web/src/features/locale/navigation.ts`, `web/src/lib/cities.ts`, `web/src/lib/locale.ts`.

### [`web/test/location.test.tsx`](../../../web/test/location.test.tsx)

Checks haversine matches known distances • nearest city • sorts cinemas for known coordinates (same order as the API • formats distances • starts on All cities and does not ask for the location on load

Definitions include `geolocation`, `Probe`, `Controls`, `renderLocation`.

Uses `web/src/messages/en.ts`, `web/src/features/location/distance.ts`, `web/src/features/location/LocationProvider.tsx`, `web/src/features/location/storage.ts`, `web/src/features/location/useLocation.ts`, `web/src/lib/types.ts`.

### [`web/test/messages.test.ts`](../../../web/test/messages.test.ts)

Checks are the same set in both languages • have the same slots • are written in Urdu script, apart from names • use Urdu letters and punctuation, not Arabic or Latin look-alikes • cover every city and genre

Definitions include `flat`.

Uses `shared/constants/genres.json`, `web/src/lib/cities.ts`, `web/src/lib/time.ts`, `web/src/messages/en.ts`, `web/src/messages/format.ts`, `web/src/messages/pages.en.ts`, `web/src/messages/pages.ur.ts`, `web/src/messages/ur.ts`.

### [`web/test/movie-row.test.tsx`](../../../web/test/movie-row.test.tsx)

A row 1000px wide holding 2500px of cards.

Definitions include `row`.

Uses `web/src/components/MovieRow.tsx`.

### [`web/test/movie.test.tsx`](../../../web/test/movie.test.tsx)

Checks PKT time and a booking link in a new tab • no booking URL: plain text, no link, no ↗ · a blank hall is left out • unknown seats: no badge, never  • sold out: the words on the chip, and it is still a booking link • available: a dot on the chip and the status in its…

Definitions include `cinema`, `show`.

Uses `web/src/lib/cities.ts`, `web/src/features/location/LocationProvider.tsx`, `web/src/features/location/storage.ts`, `web/src/components/ShowtimeChip.tsx`, `web/src/components/SeatLine.tsx`, `web/src/components/StaleNote.tsx`, `web/src/components/ShowtimeGroups.tsx`, `web/src/components/CinemaShowtimeList.tsx`, `web/src/components/MovieShowtimes.tsx`, `web/src/features/location/PageScope.tsx`, `web/src/messages/en.ts`, `web/src/lib/time.ts`, `web/src/app/[locale]/movies/[slug]/page.tsx`, `web/src/lib/types.ts`.

### [`web/test/nav.test.tsx`](../../../web/test/nav.test.tsx)

Checks everything is there at load, with no request and no pull-tab • Movies and Cinema follow the page • marks Cinema on /cinemas and a cinema page, Search on /search, Movies on /movies and a movie page • has no More menu and no Near me tab: those live in the footer and…

Definitions include `setup`.

Uses `web/src/lib/cities.ts`, `web/src/features/location/LocationProvider.tsx`, `web/src/components/SiteNav.tsx`, `web/src/features/location/PageScope.tsx`, `web/src/features/location/useLocation.ts`, `web/src/lib/time.ts`.

### [`web/test/search.test.tsx`](../../../web/test/search.test.tsx)

Checks normalizes and matches word prefixes • with no query: the heading and one plain form · nothing is requested • a query under 2 characters never calls the API: the plain form shows • /search?q=… runs that search for the city: one heading naming it, every result • the…

Definitions include `renderSearch`.

Uses `web/src/lib/cities.ts`, `web/src/features/location/LocationProvider.tsx`, `web/src/features/location/storage.ts`, `web/src/features/search/match.ts`, `web/src/components/SearchPage.tsx`, `web/src/lib/types.ts`.

### [`web/test/seo.test.tsx`](../../../web/test/seo.test.tsx)

Checks Movie, MovieTheater and ScreeningEvent match the snapshot • is escaped: no data can close the script element • durations and absolute URLs • caps the number of ScreeningEvents • the movie page carries the Movie JSON-LD

Uses `web/src/lib/seo.ts`, `web/src/lib/cities.ts`, `web/src/app/sitemap.ts`, `web/src/app/robots.ts`, `web/src/lib/types.ts`, `web/src/app/[locale]/movies/[slug]/page.tsx`, `web/src/features/location/LocationProvider.tsx`.

### [`web/test/setup.ts`](../../../web/test/setup.ts)

Components rendered without a LocaleProvider read English (src/messages/fallback.ts).

Uses `web/src/messages/en.ts`.
