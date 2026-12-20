# Offline fixtures

One directory per cinema and capture date: `<cinema-id>/<YYYY-MM-DD>/`, holding
`manifest.json` (URL → status, headers, body file) and the bodies. Format:
`scraper/src/moviespk_scraper/core/offline.py`. Replay with
`python -m moviespk_scraper run --job full --cinema <id> --dry-run --offline <dir>`.

## Capture or refresh (plan P1-05)

```powershell
$env:SCRAPER_USER_AGENT = "MoviesPKBot/1.0 (+https://github.com/discortx/moviesPK; <contact email>)"
scraper\.venv\Scripts\python scripts\capture_fixture.py --cinema <cinema-id>
```

- It fetches through the real client: robots.txt is enforced and requests are throttled.
- It keeps only `content-type`, `etag` and `last-modified` headers (never cookies),
  replaces credential-like JSON values and hidden HTML form tokens with `REDACTED`, and
  refuses URLs with token-like query parameters. **Review the diff before committing.**
- A refresh adds a new dated directory. Keep older directories that tests still use;
  delete the rest in the same PR.
- The paths captured per adapter are in `CAPTURE_PATHS` in `scripts/capture_fixture.py`
  (override with `--path`).

## Current fixtures

| Cinema | Date | Notes |
|---|---|---|
| `cinepax-packages-mall` | 2026-11-25 | First cinema (P1-06): 8 movies, 19 shows |
| `cinepax-packages-mall` | 2026-12-16 | Both lists (`/api/movies` and `/api/advance-booking`): 10 + 9 movies, 14 + 91 shows (16 Dec – 1 Jan) |
| `cinepax-world-trade-center` | 2026-11-25 | 4 movies, 12 shows |
| `cinepax-ocean-mall` | 2026-11-25 | 9 movies, 33 shows; **after-midnight case**: *Resident Evil* at `2026-11-28T00:15`, `businessDate` 2026-11-27, `calendarDate` 2026-11-28, `lateNight: true` |
| `cinepax-amanah-mall` | 2026-12-05 | Added 2026-12-05: 6 movies, 18 shows (seat counts present) |
| `cinepax-jinnah-park` | 2026-12-05 | Added 2026-12-05: 9 movies, 20 shows (seat counts present) |
| `cinepax-hotelone` | 2026-12-05 | Added 2026-12-05: 6 movies, 8 shows (seat counts present) |
| `cinepax-boulevard-mall` | 2026-12-05 | Added 2026-12-05: 7 movies, 26 shows (seat counts present) |
| `cinepax-mall-of-sialkot` | 2026-12-05 | Added 2026-12-05: 8 movies, 10 shows (seat counts present) |
| `cinepax-nayyar-mall` | 2026-12-05 | Added 2026-12-05: 5 movies, 9 shows (seat counts present) |
| `universal-grand-mall-multan` | 2026-12-05 | Added 2026-12-05: 10 movies, 21 shows |
| `cinestar-xinhua-mall-lahore` | 2026-12-05 | Added 2026-12-05: 8 movies, 16 shows |
| `cinestar-dha-raya-lahore` | 2026-12-05 | Added 2026-12-05: 5 movies, 8 shows |
| `cinestar-xin-mall-sargodha` | 2026-12-05 | Added 2026-12-05: 5 movies, 8 shows |
| `cinepax-kings-mall` | 2026-12-05 | Added 2026-12-05: 6 movies, 9 shows (seat counts present) |
| `arena-bahria-town-islamabad` | 2026-12-05 | Added 2026-12-05 (schedules platform, POST fixtures): 34 shows over 7 days |
| `arena-bahria-orchard-lahore` | 2026-12-05 | Added 2026-12-05 (schedules platform, POST fixtures): 34 shows over 7 days |
| `arena-bahria-town-tower-karachi` | 2026-12-05 | Added 2026-12-05 (schedules platform, POST fixtures): 32 shows over 7 days |
| `cinegold-bahria-town-islamabad` | 2026-12-05 | Added 2026-12-05 (schedules platform, POST fixtures): 68 shows over 7 days |
| `cinegold-bahria-town-lahore` | 2026-12-05 | Added 2026-12-05 (schedules platform, POST fixtures): 79 shows over 7 days |
| `cinegold-bahria-town-karachi` | 2026-12-05 | Added 2026-12-05 (schedules platform, POST fixtures): 102 shows over 7 days |
| `nueplex-dha-karachi` | 2026-12-05 | Added 2026-12-05 (Nueplex: session, homepage dates, POST showtimes): 27 shows over 2 listed days |
| `nueplex-askari-iv-karachi` | 2026-12-05 | Added 2026-12-05 (Nueplex: session, homepage dates, POST showtimes): 62 shows over 2 listed days |
| `chalo-fortress-lahore` | 2026-12-19 | Added 2026-12-19 (Chalo: one GET per day, `/showtimes?branch=1&date=`): 55 shows over 20–24 Dec, then 3 empty days (empty-day stop); robots.txt 404. Cinema disabled |
| `cue-gulberg-lahore` | 2026-12-20 | Added 2026-12-20 (Vista, `/browsing/Cinemas/Details/1001`): 7 movies, 249 shows over 14 days (239 in the 7-day snapshot); date heading only in the first block of each day; robots.txt 404. Cinema disabled |

The Cinepax fixtures dated before 2026-12-16 were captured before the adapter read `/api/advance-booking`. Each was given an empty answer (`[]`, file `003-api-advance-booking-*.json`) on 2026-12-16 so it still replays with its original output; that answer was not captured.

These are copies of public listings, kept only as test input (no posters or images).
