"""Read a single-site Vista OCAPI export and its operator-supplied screening crosswalk."""

from collections import Counter
from datetime import UTC
from typing import Annotated, Any

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, StrictBool

Key = Annotated[str, Field(strict=True, min_length=1, pattern=r"^\S(?:.*\S)?$")]
Count = Annotated[int, Field(strict=True, ge=0, le=2147483647)]


class _Record(BaseModel):
    model_config = ConfigDict(extra="forbid")


class _Screening(_Record):
    siteId: Key
    showtimeId: Key
    sessionId: Key
    movie: Key
    screen: Key
    startsAt: AwareDatetime
    language: Key | None = None
    format: Key | None = None


class _Summary(_Record):
    totalCount: Count
    availableCount: Count
    areaCategoryId: Key | None = None


class _Availability(_Record):
    showtimeId: Key
    isSoldOut: StrictBool
    seatSummary: _Summary
    areaCategorySeatSummaries: list[_Summary]


class _Response(_Record):
    showtimeAvailabilities: list[_Availability]


class _Export(_Record):
    siteId: Key
    observedAt: AwareDatetime
    screenings: list[_Screening]
    availability: _Response


def vista_rows(
    payload: Any, branches: dict[str, str]
) -> tuple[list[dict[str, Any]], dict[str, tuple[str, bool]], Counter[str]]:
    """Never assume the public session ID equals the OCAPI showtime ID."""
    batch = _Export.model_validate(payload)
    if batch.siteId not in branches or any(s.siteId != batch.siteId for s in batch.screenings):
        raise ValueError("Unverified or mixed Vista sites")
    ids = Counter(s.showtimeId for s in batch.screenings)
    sessions = Counter(s.sessionId for s in batch.screenings)
    by_id = {s.showtimeId: s for s in batch.screenings}
    items = batch.availability.showtimeAvailabilities
    counts = Counter(a.showtimeId for a in items)
    rows = []
    evidence: dict[str, tuple[str, bool]] = {}
    errors: Counter[str] = Counter()
    for item in items:
        show = by_id.get(item.showtimeId)
        summary = item.seatSummary
        if show is None:
            errors["missingCrosswalk"] += 1
        elif (
            ids[show.showtimeId] != 1
            or sessions[show.sessionId] != 1
            or counts[show.showtimeId] != 1
        ):
            errors["ambiguousCrosswalk"] += 1
        elif summary.areaCategoryId is not None:
            errors["categoryOnly"] += 1
        elif summary.totalCount == 0 or summary.availableCount > summary.totalCount:
            errors["invalidTotal"] += 1
        elif item.isSoldOut and summary.availableCount:
            errors["conflictingAvailability"] += 1
        else:
            evidence[show.sessionId] = (show.showtimeId, item.isSoldOut)
            rows.append(
                dict(
                    branch=batch.siteId,
                    session=show.sessionId,
                    movie=show.movie,
                    screen=show.screen,
                    starts_at=show.startsAt.astimezone(UTC),
                    language=show.language,
                    format=show.format,
                    updated_at=batch.observedAt.astimezone(UTC),
                    available=summary.availableCount,
                    total=summary.totalCount,
                )
            )
    return rows, evidence, errors
