"""Compare one sanitized local inventory export with the private 48-hour report."""

import argparse
import json
from collections import Counter
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Annotated, Any, Literal

import yaml
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, ValidationError

from ..core.config import CONFIG_DIR

Count = Annotated[int, Field(strict=True, ge=0)]
Identifier = Annotated[str, Field(strict=True, min_length=1, pattern=r"^\S(?:.*\S)?$")]


class Provider(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    enabled: bool = False
    reason: str = ""
    branches: dict[Identifier, Identifier]
    shared_ids: bool = False
    movies: dict[Identifier, Identifier] = Field(default_factory=dict)
    scope: Literal["whole_screen", "allocation", "unknown"] = "unknown"
    refresh_minutes: Annotated[int, Field(gt=0)] = 60


class Sample(BaseModel):
    model_config = ConfigDict(extra="forbid")
    branch: Identifier
    session: Identifier
    movie: Identifier
    starts_at: AwareDatetime
    updated_at: AwareDatetime
    screen: Identifier | None = None
    language: Identifier | None = None
    format: Identifier | None = None
    available: Count
    total: Count | None = None
    held: Count | None = None
    blocked: Count | None = None
    sold: Count | None = None


def compare(
    report: dict[str, Any], name: str, provider: Provider, rows: list[Any], now: datetime
) -> dict[str, Any]:
    """Never merge a reseller allocation into the cinema's listing count."""
    if not provider.enabled:
        raise ValueError("Provider disabled")
    started = datetime.fromisoformat(report["runStartedAt"])
    if not timedelta() <= now - started < timedelta(hours=2):
        raise ValueError("Listing report outside freshness window")
    listings = {
        c["cinemaId"]: c["pilotScreenings"]
        for c in report["cinemas"]
        if c["seatsAllowed"] and c["runStatus"] in ("ok", "partial")
    }
    errors: Counter[str] = Counter()
    pending = []
    sessions: Counter[tuple[str, str]] = Counter()
    for raw in rows:
        try:
            item = Sample.model_validate(raw)
        except ValidationError:
            errors["invalidSchema"] += 1
            continue
        pending.append(item)
        sessions[item.branch, item.session] += 1
    matched: dict[tuple[str, int], list[dict[str, Any]]] = {}
    for item in pending:
        cid = provider.branches.get(item.branch)
        if not cid or cid not in listings:
            errors["unverifiedBranch"] += 1
            continue
        if sessions[item.branch, item.session] != 1:
            errors["duplicateSession"] += 1
            continue
        age = now - item.updated_at
        if age < timedelta() or age >= timedelta(minutes=2 * provider.refresh_minutes):
            errors["future" if age < timedelta() else "stale"] += 1
            continue
        if not now <= item.starts_at < now + timedelta(hours=48):
            errors["outsideWindow"] += 1
            continue
        occupied = sum(x or 0 for x in (item.sold, item.held, item.blocked))
        if item.total is not None and item.available + occupied > item.total:
            errors["invalidTotal"] += 1
            continue
        choices = list(enumerate(listings[cid]))
        if provider.shared_ids:
            choices = [(i, s) for i, s in choices if s["sessionId"] == item.session]
            if len(choices) != 1:
                errors["missingOrAmbiguousId"] += 1
                continue
        elif not item.screen or item.movie not in provider.movies:
            errors["missingAliasOrScreen"] += 1
            continue
        title = provider.movies.get(item.movie, item.movie)
        candidates = [
            (i, s)
            for i, s in choices
            if s["movie"] == title
            and datetime.fromisoformat(s["startsAt"]) == item.starts_at
            and (not item.screen or s["screen"] == item.screen)
            and (not item.language or s["language"] == item.language)
            and (not item.format or s["format"] == item.format)
        ]
        if len(candidates) != 1:
            errors["ambiguous" if candidates else "conflict"] += 1
            continue
        index, show = candidates[0]
        matched.setdefault((cid, index), []).append(
            dict(
                cinemaId=cid,
                showtimeId=show["showtimeId"],
                source=name,
                sessionId=item.session,
                movie=title,
                screen=show["screen"],
                startsAt=item.starts_at.astimezone(UTC).isoformat(),
                providerUpdatedAt=item.updated_at.astimezone(UTC).isoformat(),
                scope=provider.scope,
                evidence="count",
                matchMethod="session" if provider.shared_ids else "alias",
                available=item.available,
                total=item.total,
                sold=item.sold,
                held=item.held,
                blocked=item.blocked,
                unavailable=None if item.total is None else item.total - item.available,
                listingAvailable=show["available"],
            )
        )
    unique = []
    for group in matched.values():
        if len(group) == 1:
            unique.append(group[0])
        else:
            errors["duplicateListing"] += len(group)
    return dict(
        source=name,
        listingAsOf=started.isoformat(),
        checkedAt=now.isoformat(),
        rejected=errors,
        observations=unique,
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("report", type=Path)
    parser.add_argument("provider")
    parser.add_argument("sample", type=Path)
    parser.add_argument("--registry", type=Path, default=CONFIG_DIR / "seat-providers.yml")
    args = parser.parse_args()
    try:
        registry = yaml.safe_load(args.registry.read_text(encoding="utf-8"))
        provider = Provider.model_validate(registry[args.provider])
        if not provider.enabled:
            parser.error("Provider disabled")
        report = json.loads(args.report.read_text(encoding="utf-8"))
        rows = json.loads(args.sample.read_text(encoding="utf-8"))
        if report["schemaVersion"] != 2 or not isinstance(rows, list):
            parser.error("Expected v2 seat report and JSON array")
        print(json.dumps(compare(report, args.provider, provider, rows, datetime.now(UTC))))
    except (OSError, ValueError, KeyError, TypeError, yaml.YAMLError):
        parser.error("Check registry, report and export format")


if __name__ == "__main__":
    main()
