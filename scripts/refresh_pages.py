#!/usr/bin/env python3
"""Have the site rebuild its city pages after a scrape (design.md M32). Run by scrape-full.yml.

Next keeps a built page and rebuilds it only when somebody asks for it after 5 minutes, so on a
quiet city page the first reader, often a search engine, gets the copy built for the last one:
hours old, or yesterday's. This asks for each page once; the answer is the old copy, and the
request makes the site build the new one.

Only every 4th hour, 19:00 UTC (midnight PKT) among them, and only the three cities that list
their cinemas' times: each rebuild is about 30 of the 200,000 ISR write units a month that
Vercel Hobby includes (plan 7.2), so 3 pages 6 times a day are about 16,000 with their data.
The home page needs no help: the hourly health check asks for it.

    python scripts/refresh_pages.py --hour 19      # the UTC hour the scrape started

A page that fails is reported and does not fail the scrape: exit 0. Standard library only.
"""

from __future__ import annotations

import argparse
import http.client
import sys
import urllib.request
from collections.abc import Callable

SITE = "https://cinema.wadi.pk"
PAGES = ("/lahore", "/karachi", "/islamabad")
EVERY_HOURS = 4
MIDNIGHT_PKT = 19  # UTC
TIMEOUT = 30.0


def is_due(hour: int) -> bool:
    return hour % EVERY_HOURS == MIDNIGHT_PKT % EVERY_HOURS


def fetch(url: str) -> str:
    """The status and what the edge cache did, e.g. ``200 STALE``."""
    request = urllib.request.Request(url, headers={"User-Agent": "moviespk-refresh"})  # noqa: S310
    with urllib.request.urlopen(request, timeout=TIMEOUT) as response:  # noqa: S310
        response.read()
        return f"{response.status} {response.headers.get('x-vercel-cache', '-')}"


def refresh(site: str, get: Callable[[str], str] = fetch) -> list[str]:
    lines = []
    for page in PAGES:
        try:
            result = get(site.rstrip("/") + page)
        # URLError, HTTPError and timeouts; an answer cut short
        except (OSError, http.client.HTTPException) as exc:
            result = f"failed ({type(exc).__name__})"
        lines.append(f"{page}: {result}")
    return lines


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0] if __doc__ else None)
    parser.add_argument("--hour", type=int, required=True, help="UTC hour the scrape started")
    parser.add_argument("--site", default=SITE)
    args = parser.parse_args(argv)
    if not is_due(args.hour):
        print(f"hour {args.hour}: not due")
        return 0
    print("\n".join(refresh(args.site)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
