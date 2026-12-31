"""Reconcile and run guards (plan §8.4, P1-11).

Guards (checked before anything is written for the cinema):
* **zero result** — 0 valid showtimes → ``failed``, unless the database holds no upcoming
  show for the cinema either and it has had an ``ok`` run before: nothing is listed and
  nothing would be lost (late on the night before a new week, when today's shows are over
  and the next programme is not out yet). Such a run is ``ok`` and writes nothing, but it is
  not a success that proves the scraper works: it is left out of the median history and of
  ``lastSuccessAt`` (so the canary's ``stale`` alert still sees the gap), it closes no
  alert, and once the last run that listed shows is more than 24 h old it is ``failed``
  again (a site that stopped listing anything is broken, not between weeks). The exception
  to that limit: the site itself said it has nothing (the adapter set
  ``RunContext.listing_confirmed_empty``, as Chalo does when every day it fetched shows
  "No movies found for this date"). Such a run stays ``ok`` and still proves nothing, so
  the canary's ``stale`` alert still tells the owner after 18 h;
* **median** — fewer than 50% of the median showtime count of the cinema's last 7 ``ok``
  ``full`` runs → ``failed``; active only after a warm-up of 3 such runs. Those runs may
  have been hours earlier, with a whole day still to come, so the guard also needs the run
  to have fewer than 50% of the cinema's upcoming shows in the database: a count that only
  fell because shows started is not a failure;
* the **invalid-rate** guard (> 20%) lives in ``pipeline/validate.py``.
A failed cinema writes nothing (its ``scrape_runs`` document comes with P1-12).

Reconcile (only for a cinema whose ``full`` run is ``ok``, after the upsert):
* window: active showtimes of the cinema starting from *now* up to the latest start seen
  in this run. Shows beyond what the cinema published this time are not judged, and past
  shows are left to the TTL index (``expireAt``);
* a show in the window that was not seen gets ``missCount += 1``; at 2 it becomes
  ``cancelled``. A show seen again is reset by the upsert (``active``, ``missCount: 0``);
* a replaced show does not wait for a second miss. The start time, hall and format are part
  of the showtime id, so a session the cinema moved comes back under a new id. When its
  booking link names one session (``session_urls``) and this run saw that link under another
  id, the old row is ``cancelled`` at once, also after the latest start seen. Otherwise the
  site would list the show at both times until the next run.
"""

from __future__ import annotations

import statistics
from collections.abc import Collection, Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta

from ..db import repositories as repo
from ..db.client import DB

MEDIAN_RUNS = 7
WARM_UP_RUNS = 3
MEDIAN_FLOOR = 0.5
CANCEL_AFTER_MISSES = 2
#: How long "nothing listed, nothing upcoming" is ``ok`` after the last run that listed shows.
NOTHING_LISTED_LIMIT = timedelta(hours=24)


@dataclass(frozen=True)
class ReconcileCounts:
    missed: int
    cancelled: int


def guard_reason(
    valid_showtimes: int,
    recent_counts: Sequence[int],
    upcoming: int | None = None,
    listed_ago: timedelta | None = None,
    confirmed_empty: bool = False,
) -> str | None:
    """Why this run must be ``failed`` (zero-result or median guard), or ``None``.

    ``recent_counts``: showtime counts of the cinema's latest ``ok`` ``full`` runs that listed
    shows, newest first. ``upcoming``: the cinema's active showtimes in the database that have
    not started yet (``None`` without a database: the guards then judge by the run history
    alone). ``listed_ago``: time since the last ``ok`` ``full`` run that listed shows.
    ``confirmed_empty``: the site itself said it lists nothing; it lifts only the 24 h limit,
    never a zero result while shows are still upcoming."""
    if valid_showtimes == 0:
        if upcoming == 0 and recent_counts:
            if not confirmed_empty and listed_ago is not None and listed_ago > NOTHING_LISTED_LIMIT:
                hours = int(listed_ago.total_seconds() // 3600)
                return (
                    f"zero result: nothing listed and nothing upcoming, and the last run "
                    f"that listed shows was {hours} h ago"
                )
            return None
        return "zero result: no valid showtimes"
    if len(recent_counts) >= WARM_UP_RUNS:
        median = statistics.median(recent_counts[:MEDIAN_RUNS])
        losing = upcoming is None or valid_showtimes < MEDIAN_FLOOR * upcoming
        if valid_showtimes < MEDIAN_FLOOR * median and losing:
            return (
                f"zero-result guard: {valid_showtimes} showtimes is below 50% of the "
                f"median of the last {min(len(recent_counts), MEDIAN_RUNS)} ok runs ({median:g})"
            )
    return None


def reconcile(
    db: DB,
    cinema_id: str,
    seen_ids: Collection[str],
    *,
    now: datetime,
    until: datetime,
    session_urls: Collection[str] = (),
) -> ReconcileCounts:
    """Count a miss for every active, unseen show in ``[now, until]``; cancel at 2 misses.

    ``session_urls``: the booking links this run saw, only for a cinema whose links name one
    session each. An unseen upcoming show with one of them was replaced: cancel it now. Never
    pass links that several shows share, or good shows would be cancelled."""
    replaced = 0
    if session_urls:
        replaced = (
            db[repo.SHOWTIMES]
            .update_many(
                {
                    "cinemaId": cinema_id,
                    "status": "active",
                    "startsAt": {"$gte": now},
                    "_id": {"$nin": list(seen_ids)},
                    "bookingUrl": {"$in": list(session_urls)},
                },
                {"$set": {"status": "cancelled", "updatedAt": now}},
            )
            .modified_count
        )
    window = {
        "cinemaId": cinema_id,
        "status": "active",
        "startsAt": {"$gte": now, "$lte": until},
    }
    missed = db[repo.SHOWTIMES].update_many(
        {**window, "_id": {"$nin": list(seen_ids)}},
        {"$inc": {"missCount": 1}, "$set": {"updatedAt": now}},
    )
    cancelled = db[repo.SHOWTIMES].update_many(
        {**window, "missCount": {"$gte": CANCEL_AFTER_MISSES}},
        {"$set": {"status": "cancelled", "updatedAt": now}},
    )
    return ReconcileCounts(
        missed=int(missed.modified_count),
        cancelled=int(cancelled.modified_count) + int(replaced),
    )
