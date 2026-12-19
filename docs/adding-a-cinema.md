# Adding a cinema

The procedure of plan §18.5. Target: about one day for a new chain, half a day for a new
branch of a chain we already scrape (Cinepax, Universal or CineStar). Every step happens on
a branch and lands by pull request; nothing is scraped from a path robots.txt disallows,
and nothing is routed around a refusal (ADR-0001, D17).

**Before you start:** the repo checked out, the scraper's virtual environment
(`scraper\.venv`, see `docs/dev-setup.md`), and the scraper user agent in your shell:

```powershell
$env:SCRAPER_USER_AGENT = "MoviesPKBot/1.0 (+https://github.com/discortx/moviesPK; kalime5891@gmail.com)"
```

Which path?

| Case | Steps |
|---|---|
| **New branch of an existing chain** (same website, another branch id) | 1 → 2 → 3 (one entry, `adapter:` as for its chain) → 4 → 6 (only add the new fixture to the chain's existing test) → 7 → 8 → 9 |
| **New chain** (a website we have no adapter for) | all steps, 1 to 9 |

---

## 1. Investigate (stop if unclear)

Record everything in `docs/cinema-investigation/<chain>.md` (copy the layout of
`cinepax.md` or `vista.md`) and add a row to the status table in
`docs/cinema-investigation/README.md`.

1. **Official source:** the cinema's own website or app API that lists showtimes. Not an
   aggregator, not a social-media page.
2. **What is needed:** the exact paths the adapter would fetch (for example
   `/api/movies?cinemaId=…`), and the cinema's branch id if the site has several.
3. **robots.txt and terms evidence:**
   ```powershell
   scraper\.venv\Scripts\python scripts\snapshot_evidence.py --cinema <new-id> --base-url https://<site> --terms-url https://<site>/<terms page> --paths /<path1> /<path2>
   ```
   It prints Allowed/Disallowed for each path and an `evidence:` block for
   `cinemas.yml`. It fetches only robots.txt and the terms page.
4. **Read the terms.** Anything that forbids automated access or reuse of the data →
   **stop**.
5. **Coordinates:** open the cinema on a map (OpenStreetMap or Google Maps), copy the
   latitude and longitude by hand. They go into the config as `[longitude, latitude]`.

**Stop here** if any path you need is Disallowed, robots.txt cannot be read, or the terms
are unclear. Record the reason in the investigation document (Scope: Dropped).

## 2. New city? (only if the cinema's city is not listed)

Cities are fixed at build time. Check `scraper/config/cities.yml`; if the city is missing:

1. Add it (`slug`, `name`, `center: [lng, lat]`, `default_radius_km`: 5, 10, 25 or 50; the
   slug must not be a reserved web path).
2. `scraper\.venv\Scripts\python scripts\gen_constants.py` and commit the regenerated
   `shared/constants/cities.json`. CI fails if you forget (`--check`).
3. This change redeploys both Vercel projects when merged; the city page appears then.

## 3. Configuration entry (disabled)

Add the cinema to `scraper/config/cinemas.yml` with **`enabled: false`**. Copy an existing
entry of the same chain and change `id`, `branch`, `name`, `address`, `city` and
`location`; paste the `evidence:` block from step 1 (a branch on the same website may reuse
the chain's anchor, for example `evidence: *cinepax_evidence`).

- `id`: lowercase words with hyphens, unique (`<chain>-<place>`).
- Keep `robots_policy: respect`, `min_delay_ms: 1500`, `max_concurrency: 1`,
  `seats_allowed: false` (seats are decided separately, plan §10.6).
- New chain: `adapter:` is the new adapter's id. **Declare that id first** in
  `scraper/src/moviespk_scraper/adapters/registry.py` (an `AdapterSpec` with its fetch mode
  and no factory yet); an unknown adapter id makes the whole config fail to load. A
  declared but unbuilt adapter is accepted while the cinema stays `enabled: false`.
- **Not open to the public** (a club, a cantonment cinema): add `access_note:` with who may
  enter, at most 60 characters, e.g. `access_note: Members and their guests only`. The site
  shows it on the cinema's card, at the top of its showtimes (in place of the booking
  reminder) and on movie pages. Leave out `booking_url_template`: config validation refuses
  both together, because a booking link would suggest that anyone can buy tickets. Get the
  venue's permission to list it first, and keep its reply with the investigation notes.

## 4. Capture fixtures

```powershell
scraper\.venv\Scripts\python scripts\capture_fixture.py --cinema <new-id> --path /<path1> --path /<path2>
```

(For an existing chain, leave out `--path`: `CAPTURE_PATHS` in the script already knows its
paths.) For the schedules platform (The Arena, CineGold Plex) and Nueplex the script runs
the adapter itself and records its requests, POSTs included (`CAPTURE_BY_RUNNING`). It writes `scraper/tests/fixtures/<new-id>/<YYYY-MM-DD>/`, honours robots.txt,
throttles, and strips cookies and tokens. **Read the diff** before committing: no cookies,
tokens, personal data or images. Add a line to `scraper/tests/fixtures/README.md`.

## 5. Adapter (new chain only)

1. `scraper/src/moviespk_scraper/adapters/<chain>.py`, modelled on `cinepax.py` (JSON) or
   `vista.py` (HTML). It turns the fetched pages into the scraper's raw showtime records and
   raises **drift** when the shape is not what it expects (never guesses).
2. Give its `AdapterSpec` in `adapters/registry.py` the factory (it was declared without one
   in step 3).
3. Showtimes are Pakistan time (PKT, UTC+5); a show after midnight belongs to the next
   calendar day. Copy how the existing adapters handle it.
4. Add the capture paths to `CAPTURE_PATHS` in `scripts/capture_fixture.py`.

## 6. Tests (new chain; a new branch needs only its fixture in the existing test)

`scraper/tests/unit/test_adapter_<chain>.py`, like `test_adapter_cinepax.py`:

- **fixture → snapshot:** parse the captured fixture and compare with a reviewed snapshot
  (`UPDATE_SNAPSHOTS=1 pytest tests/unit/test_adapter_<chain>.py` writes it; read it);
- **drift:** a changed or broken payload raises drift;
- **PKT case:** a show after midnight lands on the right date.

Run everything from `scraper\` with the local Mongo up (`npm run mongo:dev` in `api\`):
`.venv\Scripts\python -m pytest`. Then the other CI checks, from `scraper\` with the
virtual environment active: `ruff check . ../scripts`, `ruff format --check . ../scripts`,
`mypy`.

## 7. Dry runs

1. **Offline**, against the fixture:
   ```powershell
   cd scraper
   .venv\Scripts\python -m moviespk_scraper run --job full --cinema <new-id> --dry-run --offline tests\fixtures\<new-id>\<date>
   ```
2. **Local database** (optional, recommended for a new chain): with `npm run mongo:dev`
   running, `$env:MONGODB_URI_SCRAPER = "mongodb://localhost:27017"`,
   `$env:MONGODB_DB = "moviespk_dev"`, then the same command **without** `--offline` and
   without `--dry-run`. Check the counts it prints; nothing reaches production.

Open the pull request (config with `enabled: false`, fixtures, adapter, tests). CI must be
green; merge.

## 8. Reachability from GitHub (the real network test)

Sites sometimes block cloud servers while allowing a home connection. After the merge:
Actions → **scrape-full** → Run workflow, branch `main`, `cinema: <new-id>`, **`dry_run`
ticked**. A disabled cinema may be dry-run; nothing is written and no issue is opened.

- Summary line `ok` with plausible counts → continue.
- `blocked`, 403/429 or a challenge page → the site refuses GitHub's runners. **Stop**:
  no proxy, VPS or IP rotation. Record it (Scope: Dropped, "runner blocked") and leave it
  disabled.
- `drift` or parse errors → fix the adapter (back to step 5).

## 9. Enable and watch

1. A small PR: `enabled: true` (with a dated comment); update the investigation README row
   (Scope: Enabled, date). Merge.
2. The next hourly run scrapes it; the cinema appears on its city page within about
   5 minutes after that, its own page at `/cinemas/<new-id>`, and in `/near-me`. Posters
   come with the movies.
3. **Watch for 3 days.** Alerts for this cinema open as GitHub issues
   (`[alert] <new-id>: …`; see the runbook index). The first runs are a warm-up: the
   collapse guard needs 3 earlier runs before it judges a drop in counts, and the canary's
   `low-results` alert needs 8 `ok` runs, so an alert in the first day is checked by hand
   rather than trusted.
4. Note the outcome in the investigation document. The canary keeps re-checking its
   robots.txt and terms every 4 hours from now on.
