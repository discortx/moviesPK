"""Seat status from published counts (plan §10.6, P2-02).

Cinepax publishes ``seatsAvailable`` per show inside the listing that the ``full`` run
already fetches, so seat status is taken from that run: no extra request, never older than
the last hourly run. No screen capacity is published, and the owner chose two states
(2026-12-04): seats left → ``available``; none left → ``sold_out``. ``filling`` is not
produced. Anything that is not a trustworthy count → ``unknown``, which the site never shows
or treats as sold out.

Only cinemas with ``seats_allowed: true`` get a status; every other show is ``unknown``, so
turning seats off clears them on the next run.
"""

from __future__ import annotations

from datetime import datetime
from typing import Literal

SeatStatus = Literal["available", "filling", "sold_out", "unknown"]


def seat_status(available: object) -> SeatStatus:
    """``available`` seats → status. ``bool`` is not a count (it is an ``int`` subclass)."""
    if isinstance(available, bool) or not isinstance(available, int) or available < 0:
        return "unknown"
    return "sold_out" if available == 0 else "available"


def seats_field(seats_allowed: bool, available: object, now: datetime) -> dict[str, object]:
    """The showtime's ``seats`` sub-document for one run."""
    if not seats_allowed:
        return {"status": "unknown"}
    status = seat_status(available)
    if status == "unknown":
        return {"status": "unknown"}
    return {"status": status, "asOf": now}
