"""Private evidence and screening gaps. No booking links, raw maps or customer data."""

from collections import Counter
from collections.abc import Sequence
from datetime import timedelta
from typing import Any

from ..core.config import CinemaConfig
from ..pipeline.ids import showtime_id
from ..runner import RunReport


def coverage(report: RunReport, cinemas: Sequence[CinemaConfig]) -> dict[str, Any]:
    configs = {c.id: c for c in cinemas}
    entries = []
    failed = []
    totals: Counter[str] = Counter()
    sources: dict[str, Counter[str]] = {}
    start = report.started_at
    end = start + timedelta(hours=48)
    for result in report.results:
        cid = result.cinema_id
        config = configs[cid]
        records = []
        pilot = []
        stats: Counter[str] = Counter(
            showtimes=0, reportedCounts=0, reportedFlags=0, flagsOnly=0, unknown=0, zeroCounts=0
        )
        if not result.ok:
            failed.append(cid)
        elif config.seats_allowed:
            sources.setdefault(config.adapter, Counter(counts=0, flags=0))
            if config.adapter == "vista":
                sources.setdefault("quicktickets", Counter(counts=0, flags=0))
            by_index = {r["listingIndex"]: r for r in result.seat_records}
            for index, show in enumerate(result.normalized_showtimes):
                stats["showtimes"] += 1
                key = result.stored_keys.get(show.title_key)
                sid = showtime_id(cid, key, show.starts_at, show.hall, show.format) if key else None
                row = by_index.get(index)
                count = row["available"] if row else None
                flag = row["vistaSoldOut"] if row else None
                status = row.get("listingStatus") if row else None
                if count is not None:
                    stats["reportedCounts"] += 1
                    stats["zeroCounts"] += int(count == 0)
                    sources[config.adapter]["counts"] += 1
                elif flag is not None or status is not None:
                    stats["flagsOnly"] += 1
                else:
                    stats["unknown"] += 1
                if flag is not None or status is not None:
                    stats["reportedFlags"] += 1
                if status is not None:
                    sources[config.adapter]["flags"] += 1
                if flag is not None:
                    sources["quicktickets"]["flags"] += 1
                if row:
                    records.append(
                        {
                            **row,
                            "showtimeId": sid,
                            "cinemaId": cid,
                            "evidence": "count" if count is not None else "flag",
                            "matchMethod": "listing" if count is not None or status else "session",
                            "asOf": start.isoformat(),
                        }
                    )
                if start <= show.starts_at < end:
                    pilot.append(
                        dict(
                            showtimeId=sid,
                            sessionId=show.external_id,
                            movie=show.movie_title,
                            screen=show.hall or None,
                            startsAt=show.starts_at.isoformat(),
                            language=show.language,
                            format=show.format,
                            available=count,
                            vistaSoldOut=flag,
                            listingStatus=status,
                        )
                    )
            totals.update(stats)
        entries.append(
            dict(
                cinemaId=cid,
                runStatus=result.status,
                errorType=result.error_type,
                seatsAllowed=config.seats_allowed,
                **stats,
                observations=records,
                pilotScreenings=pilot,
            )
        )
    return dict(
        schemaVersion=2,
        runStartedAt=start.isoformat(),
        dryRun=report.dry_run,
        pilotEndsAt=end.isoformat(),
        failedListings=failed,
        totals=totals,
        sources=sources,
        cinemas=entries,
    )
