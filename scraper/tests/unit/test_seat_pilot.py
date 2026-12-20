"""Private inventory pilot, including midnight in Pakistan and zero availability."""

import json
from datetime import UTC, datetime, timedelta
from unittest.mock import Mock

import pytest
import yaml

from moviespk_scraper.adapters.base import RawShowtime
from moviespk_scraper.core.config import CONFIG_DIR, load_config
from moviespk_scraper.pipeline.availability import observations
from moviespk_scraper.pipeline.normalize import normalize_showtime
from moviespk_scraper.runner import CinemaResult, RunReport
from moviespk_scraper.services.seat_compare import Provider, compare
from moviespk_scraper.services.seat_report import coverage

NOW = datetime(2026, 12, 20, 18, 30, tzinfo=UTC)
CID = "cinepax-packages-mall"
PROVIDER = Provider(branches={"01": CID}, enabled=True, shared_ids=True, scope="allocation")
ROW = dict(
    branch="01",
    session="0002",
    movie="Movie",
    screen="Hall",
    starts_at="2026-12-21T00:30:00+05:00",
    updated_at=NOW.isoformat(),
    available=0,
    total=10,
    held=2,
    blocked=1,
)


@pytest.fixture
def report():
    cfg = load_config()
    cinema = cfg.cinema(CID)
    second = cfg.cinema("cinepax-ocean-mall")
    shows = [
        normalize_showtime(
            RawShowtime(
                movie_title="Movie",
                external_id=sid,
                hall="Hall",
                starts_at=NOW + timedelta(hours=h),
                seats_available=count,
                booking_url="https://example.org/private",
            )
        )
        for sid, h, count in [("0002", 1, 11), ("3", 2, 0), ("4", 3, None), ("5", 48, None)]
    ]
    result = CinemaResult(
        CID, "ok", normalized_showtimes=shows, seat_records=observations(Mock(), cinema, shows)
    )
    failed = CinemaResult(second.id, "failed", error_type="ReadTimeout")
    return coverage(RunReport("full", True, NOW, [result, failed]), [cinema, second])


def test_coverage(report):
    assert report["failedListings"] == ["cinepax-ocean-mall"]
    assert report["totals"] == dict(
        showtimes=4, reportedCounts=2, reportedFlags=0, flagsOnly=0, zeroCounts=1, unknown=2
    )
    assert len(report["cinemas"][0]["pilotScreenings"]) == 3
    assert "example.org" not in json.dumps(report)


def test_local_export(report):
    result = compare(report, "sample", PROVIDER, [ROW], NOW)
    (row,) = result["observations"]
    assert row["available"] == 0 and row["listingAvailable"] == 11
    assert row["scope"] == "allocation" and row["unavailable"] == 10
    assert row["sold"] is None and row["sessionId"] == "0002"
    assert row["startsAt"] == "2026-12-20T19:30:00+00:00"


@pytest.mark.parametrize(
    ("changes", "reason"),
    [
        ({"session": "2"}, "missingOrAmbiguousId"),
        ({"branch": "1"}, "unverifiedBranch"),
        ({"available": True}, "invalidSchema"),
        ({"available": -1}, "invalidSchema"),
        ({"customer": "private"}, "invalidSchema"),
        ({"sold": 8}, "invalidTotal"),
        ({"starts_at": "2026-12-21T00:30:00"}, "invalidSchema"),
        ({"starts_at": "2026-12-21T01:30:00+05:00"}, "conflict"),
        ({"movie": "Other"}, "conflict"),
        ({"screen": "Different"}, "conflict"),
        ({"updated_at": (NOW - timedelta(hours=2)).isoformat()}, "stale"),
        ({"updated_at": (NOW + timedelta(seconds=1)).isoformat()}, "future"),
    ],
)
def test_reject(report, changes, reason):
    result = compare(report, "sample", PROVIDER, [ROW | changes], NOW)
    assert result["observations"] == [] and result["rejected"] == {reason: 1}


def test_ambiguity(report):
    assert compare(report, "sample", PROVIDER, [ROW, ROW], NOW)["rejected"] == {
        "duplicateSession": 2
    }
    alias = Provider(enabled=True, branches={"01": CID}, movies={"Movie": "Movie"})
    assert compare(report, "sample", alias, [ROW], NOW)["observations"][0]["matchMethod"] == "alias"
    duplicate = [ROW, ROW | {"session": "other"}]
    assert compare(report, "sample", alias, duplicate, NOW)["rejected"] == {"duplicateListing": 2}
    shows = report["cinemas"][0]["pilotScreenings"]
    shows.append(shows[0])
    assert compare(report, "sample", alias, [ROW], NOW)["rejected"] == {"ambiguous": 1}


def test_disabled(report):
    registry = yaml.safe_load((CONFIG_DIR / "seat-providers.yml").read_text())
    for conf in registry.values():
        with pytest.raises(ValueError, match="disabled"):
            compare(report, "sample", Provider.model_validate(conf), [ROW], NOW)
    with pytest.raises(ValueError, match="freshness"):
        compare(report, "sample", PROVIDER, [ROW], NOW + timedelta(hours=2))
