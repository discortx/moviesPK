#!/usr/bin/env python3
"""Have the site rebuild its list pages after a scrape (design.md M32). Run by scrape-full.yml.

Next keeps a built page and rebuilds it only when somebody asks for it after 5 minutes (the
sitemap: an hour), so on a quiet page the first reader, often a search engine, gets the copy
built for the last one: hours old, or yesterday's. This asks for each page once; the answer is
the old copy, and the request makes the site build the new one.

Every 4th hour: the three cities that list their cinemas' times, the Urdu home page and those
cities in Urdu, and the sitemap. At 19:00 UTC (midnight PKT) also every other list page, so none
starts the day with yesterday's movies. Each rebuild is about 30 of the 200,000 ISR write units a
month that Vercel Hobby includes (plan 7.2): 64 pages a day are about 58,000, and the sitemap
under 10,000. All 29 pages every 4th hour would be about 157,000, too many.
The English home page needs no help: the hourly health check asks for it.

    python scripts/refresh_pages.py --hour 19      # the UTC hour the scrape started

A page that fails is reported and does not fail the scrape: exit 0. Standard library only.
"""

from __future__ import annotations

import argparse
import http.client
import json
import sys
import urllib.request
from collections.abc import Callable, Iterator, Sequence
from pathlib import Path

SITE = "https://cinema.wadi.pk"
CITIES_FILE = Path(__file__).resolve().parents[1] / "shared" / "constants" / "cities.json"
# The cities whose pages list their cinemas' times (those with several cinemas).
CITY_PAGES = ("/lahore", "/karachi", "/islamabad")
PAGES = (*CITY_PAGES, "/ur", *(f"/ur{page}" for page in CITY_PAGES), "/sitemap.xml")
EVERY_HOURS = 4
MIDNIGHT_PKT = 19  # UTC
TIMEOUT = 30.0


def is_due(hour: int) -> bool:
    return hour % EVERY_HOURS == MIDNIGHT_PKT % EVERY_HOURS


def pages_for(hour: int) -> list[str]:
    """What the run that started in this UTC hour asks for."""
    if not is_due(hour):
        return []
    if hour != MIDNIGHT_PKT:
        return list(PAGES)
    cities = [f"/{city['slug']}" for city in json.loads(CITIES_FILE.read_text(encoding="utf-8"))]
    lists = [*cities, "/movies", "/coming-soon", "/cinemas"]
    every = [*lists, *(f"/ur{page}" for page in lists)]
    return [*PAGES, *(page for page in every if page not in PAGES)]


def fetch(url: str) -> str:
    """The status and what the edge cache did, e.g. ``200 STALE``."""
    request = urllib.request.Request(url, headers={"User-Agent": "moviespk-refresh"})  # noqa: S310
    with urllib.request.urlopen(request, timeout=TIMEOUT) as response:  # noqa: S310
        response.read()
        return f"{response.status} {response.headers.get('x-vercel-cache', '-')}"


def refresh(site: str, pages: Sequence[str], get: Callable[[str], str] = fetch) -> Iterator[str]:
    """Ask for each page in turn; one line of result each."""
    for page in pages:
        try:
            result = get(site.rstrip("/") + page)
        # URLError, HTTPError and timeouts; an answer cut short
        except (OSError, http.client.HTTPException) as exc:
            result = f"failed ({type(exc).__name__})"
        yield f"{page}: {result}"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0] if __doc__ else None)
    parser.add_argument("--hour", type=int, required=True, help="UTC hour the scrape started")
    parser.add_argument("--site", default=SITE)
    args = parser.parse_args(argv)
    pages = pages_for(args.hour)
    if not pages:
        print(f"hour {args.hour}: not due")
        return 0
    # One by one, so the log keeps them when the step's time limit ends a slow run.
    for line in refresh(args.site, pages):
        print(line, flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
