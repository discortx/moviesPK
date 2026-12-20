"""A listing count is an observation of inventory, not a booking guarantee.

Zero can also indicate closed sales. Keep the raw count for auditing, but
only classify a positive, non-boolean integer as available.
"""

from __future__ import annotations

from datetime import datetime
from typing import Literal

SeatStatus = Literal["available", "filling", "sold_out", "unknown"]


def seat_status(available: object) -> SeatStatus:
    """``available`` seats → status. ``bool`` is not a count (it is an ``int`` subclass)."""
    return "available" if type(available) is int and available > 0 else "unknown"


def seats_field(seats_allowed: bool, available: object, now: datetime) -> dict[str, object]:
    """Keep zero as raw evidence without asserting a sale or closure."""
    if not seats_allowed or type(available) is not int or available < 0:
        return {"status": "unknown"}
    return {"status": seat_status(available), "available": available, "asOf": now}
