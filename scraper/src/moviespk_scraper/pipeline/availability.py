"""Private, per-screening evidence. A Vista flag is never a numeric count."""

from __future__ import annotations

import re
from collections import Counter
from typing import Any

import httpx

from ..adapters.base import RunContext
from ..core.config import CinemaConfig
from ..core.errors import (
    BlockedError,
    BudgetExceededError,
    CircuitOpenError,
    HttpError,
    RobotsDisallowedError,
)
from ..core.offline import FixtureMissingError
from .normalize import NormalizedShowtime

BASE = "/Browsing/QuickTickets/"
MAX_CALLS = 40


def vista_flags(
    ctx: RunContext, cinema: CinemaConfig, shows: list[NormalizedShowtime]
) -> dict[str, bool]:
    """Use public movie IDs and the original icon labels on individual show links."""
    allowed = {e.path for e in cinema.evidence.endpoints if e.allowed}
    if not cinema.seats_allowed or not cinema.branch or cinema.adapter != "vista":
        return {}
    if not all(BASE + action in allowed for action in ("Movies", "Sessions")):
        return {}
    counts = Counter(s.external_id for s in shows)
    listing = {
        (s.movie_local_key, s.external_id, int(s.starts_at.timestamp() * 1000))
        for s in shows
        if s.external_id and counts[s.external_id] == 1
    }
    labels = ctx.extra.get("vista.labels")
    if not isinstance(labels, dict):
        return {}
    by_movie: dict[str, set[str]] = {}
    for key, listed_id, _ in listing:
        if key and labels.get((key, listed_id)):
            by_movie.setdefault(key, set()).update(labels[(key, listed_id)])
    if not by_movie:
        return {}
    observed: dict[str, set[bool]] = {}
    calls = 0

    def rows(action: str, **params: str) -> list[dict[str, Any]]:
        nonlocal calls
        if calls >= MAX_CALLS or ctx.budget.remaining_s < 45:
            raise BudgetExceededError("optional seat sweep limit")
        calls += 1
        response = ctx.post_form(
            cinema,
            cinema.base_url.rstrip("/") + BASE + action,
            {"Cinemas": str(cinema.branch), **params},
        )
        if response.status_code != 200:
            raise ValueError("QuickTickets unavailable")
        data = response.json()
        if not isinstance(data, list):
            raise ValueError("Unexpected QuickTickets response")
        return [row for row in data if isinstance(row, dict)]

    def movie_ids() -> list[str]:
        return sorted(
            {v for row in rows("Movies") if isinstance(v := row.get("Id"), str) and v.strip()}
        )

    try:
        for movie in movie_ids():
            key = movie.removeprefix("h-")
            if key not in by_movie:
                continue
            for label in sorted(by_movie[key]):
                for row in rows("Sessions", Movies=movie, ShowTypes=label):
                    sid = row.get("Id")
                    flag = row.get("SoldOut")
                    stamp = re.fullmatch(r"/Date\(([0-9]{13})\)/", str(row.get("Time")))
                    if not isinstance(sid, str) or not isinstance(flag, bool) or not stamp:
                        continue
                    if (key, sid, int(stamp[1])) in listing and label in labels[(key, sid)]:
                        observed.setdefault(sid, set()).add(flag)
    except (
        ValueError,
        httpx.HTTPError,
        HttpError,
        BlockedError,
        BudgetExceededError,
        CircuitOpenError,
        RobotsDisallowedError,
        FixtureMissingError,
    ) as exc:
        ctx.log.warning("seats.partial", calls=calls, error=type(exc).__name__)
    return {sid: next(iter(values)) for sid, values in observed.items() if len(values) == 1}


def observations(
    ctx: RunContext, cinema: CinemaConfig, shows: list[NormalizedShowtime]
) -> list[dict[str, object]]:
    if not cinema.seats_allowed:
        return []
    flags = vista_flags(ctx, cinema, shows) if cinema.adapter == "vista" else {}
    records: list[dict[str, object]] = []
    for index, show in enumerate(shows):
        flag = flags.get(show.external_id or "")
        status = show.listing_status
        if (status == "sold_out" and flag is False) or (
            status in ("limited", "selling_fast") and flag is True
        ):
            flag = None
            status = None
        if (show.seats_available or 0) > 0 and (status == "sold_out" or flag is True):
            flag = None
            status = None
        if show.seats_available is None and flag is None and status is None:
            continue
        records.append(
            {
                "listingIndex": index,
                "source": cinema.adapter
                if show.seats_available is not None or status
                else "quicktickets",
                "listingStatus": status,
                "flagSource": "quicktickets"
                if flag is not None
                else cinema.adapter
                if status
                else None,
                "scope": "unknown",
                "total": show.seats_total,
                "sold": None,
                "held": None,
                "blocked": None,
                "unavailable": None,
                "providerUpdatedAt": None,
                "movie": show.movie_title,
                "screen": show.hall or None,
                "sessionId": show.external_id,
                "startsAt": show.starts_at.isoformat(),
                "available": show.seats_available,
                "vistaSoldOut": flag,
            }
        )
    ctx.log.info(
        "seats.coverage",
        source=cinema.adapter,
        listed=len(shows),
        counts=sum(r["available"] is not None for r in records),
        flags=sum(r["flagSource"] is not None for r in records),
        unknown=len(shows) - len(records),
    )
    return records
