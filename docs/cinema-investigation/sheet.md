# Cinema-managed schedule sheet (adapter `sheet`)

For cinemas that are open but publish no schedule we can read. The cinema's own staff keep
their programme in a Google Sheet they own and publish it to the web. We only read it.
Design: `research/schedule-feed-proposal.md`. Code: `scraper/src/moviespk_scraper/adapters/sheet.py`.

No cinema uses it yet.

## What the cinema keeps

A Google Sheet with two tabs.

**`Schedule`**: the first row is exactly the header in `sheet-template.csv`, then one row per show.

| Column | Required | Format | Notes |
|---|---|---|---|
| `cinema_id` | yes | our id, filled in by us | One sheet may serve several of the operator's cinemas. The grey `EXAMPLE` row is ignored. |
| `date` | yes | `YYYY-MM-DD` | The date the show **starts**: a 00:30 show goes on the next date. Format the column as plain text or `yyyy-mm-dd`, because the CSV export uses the displayed value. |
| `time` | yes | 24 h `HH:MM` | Format as plain text or `HH:mm`. |
| `movie_title` | yes | text | As on the poster. Matched with TMDB like every source. |
| `hall` | no | text | |
| `format` | no | `2D`, `3D`, `IMAX`, `4DX` | |
| `language` | no | `Urdu`, `Punjabi`, `Pashto`, `English`, `Hindi`, `Sindhi`, `Other` | |
| `ticket_price_pkr` | no | number | Not used today. |
| `booking_url` | no | `https://…` | Only the cinema's own booking page. |
| `status` | no | empty / `on` / `cancelled` | `cancelled` takes the show down. |

**`About`**: two columns, `key,value`, with one row `last_updated` set to `YYYY-MM-DD HH:MM` (Pakistan time) after each edit. Do not use `=NOW()`.

**Publish:** File → Share → Publish to the web → each tab → Comma-separated values. The links look like `https://docs.google.com/spreadsheets/d/e/<key>/pub?gid=<gid>&single=true&output=csv`.

## Config

```yaml
- id: <cinema-id>
  chain: <chain>
  adapter: sheet
  branch: "<key>:<Schedule gid>:<About gid>"
  fetch_mode: json
  base_url: https://docs.google.com
  booking_url_template: <the cinema's own page or null>
  # name, address, city, location, phone as for every cinema
  min_delay_ms: 1500
  max_concurrency: 1
  enabled: false
  seats_allowed: false
  robots_policy: permission_granted # required for adapter sheet (config validation)
  permission_ref: docs/permissions/<cinema>-<YYYY-MM-DD>.md
```

The written consent names the sheet link and what we may show. The link is public in this repository, and the consent should say so.

## Rules (each one has a test in `tests/unit/test_adapter_sheet.py`)

| Situation | Result |
|---|---|
| Header differs from the template | drift: nothing published this run, the last good shows stay |
| A row with a bad date or time, no title, an unknown status, or a non-https link | skipped; counted |
| More than 20% of the cinema's rows bad | drift |
| The same (date, time, hall, title) twice | kept once |
| Two titles in one hall at one time | both dropped |
| Show more than 2 h in the past, or beyond the run's day range | not listed |
| `last_updated` missing, unreadable, in the future, or more than 8 days old | run `failed` (`StaleSheetError`) and an alert: nothing is written, and existing shows only run out as their dates pass |
| Sheet unpublished (401/403/404) | `blocked`: disable the cinema; never look for another copy |
| HTML instead of CSV | drift |

**Requests:** 2 per run (the About tab, then the Schedule tab), 48 a day per sheet.

**Show ids:** `<date>T<time>|<hall>|<title slug>`. These are stable while the row is unchanged. Editing a row's time or title replaces that show.

## Before enabling a cinema

1. The cinema's written consent is stored under `docs/permissions/`.
2. Add the config with `enabled: false`. Run `scrape-full` with `dry_run` on GitHub.
3. Watch for one week: the sheet stays current (`last_updated` within 8 days) with no drift.
4. The owner approves `enabled: true`.
