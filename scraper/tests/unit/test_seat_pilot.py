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


SEAT = dict(section="Upper", row="B", seat="01", state="available")
MAP = {k: v for k, v in ROW.items() if k not in {"held", "blocked", "total", "available"}}
MAP.update(
    complete=True,
    cells=[
        SEAT,
        SEAT,
        {"state": "aisle"},
        {"state": "decoration"},
        SEAT | {"section": "Lower", "state": "held"},
        SEAT | {"row": "A", "state": "sold"},
        SEAT | {"seat": "02", "state": "blocked"},
    ],
)
MAPPED = PROVIDER.model_copy(update={"complete_maps": True})


def test_map(report):
    data = compare(report, "example", MAPPED, [MAP], NOW)
    (row,) = data["observations"]
    assert row["total"] == 4 and row["available"] == 1 and row["unavailable"] == 3
    assert row["sold"] == row["held"] == row["blocked"] == 1
    assert row["evidence"] == "map" and "Upper" not in json.dumps(data)
    unknown = MAP | {"cells": [SEAT | {"state": "unavailable"}]}
    (row,) = compare(report, "example", MAPPED, [unknown], NOW)["observations"]
    assert row["available"] == 0 and row["sold"] is None


@pytest.mark.parametrize(
    ("source", "change", "reason"),
    [
        (PROVIDER, {}, "unverifiedMap"),
        (MAPPED.model_copy(update={"scope": "unknown"}), {}, "unverifiedMap"),
        (MAPPED, {"complete": False}, "partialMap"),
        (MAPPED, {"cells": [{"state": "aisle"}]}, "emptyMap"),
        (MAPPED, {"cells": [SEAT, SEAT | {"state": "sold"}]}, "conflictingSeats"),
        (MAPPED, {"cells": [SEAT | {"name": "private"}]}, "invalidSchema"),
        (MAPPED, {"cells": [SEAT | {"state": "reserved"}]}, "invalidSchema"),
        (MAPPED, {"available": 1}, "invalidSchema"),
    ],
)
def test_bad_maps(report, source, change, reason):
    result = compare(report, "example", source, [MAP | change], NOW)
    assert result["rejected"] == {reason: 1} and not result["observations"]


def test_export_isolation(report, tmp_path):
    from moviespk_scraper.services.seat_compare import compare_exports

    registry = tmp_path / "registry.yml"
    conf = MAPPED.model_dump()
    registry.write_text(
        yaml.safe_dump(
            {
                "missing": conf,
                "broken": conf,
                "valid": conf,
                "paused": {"branches": {}},
                "empty": conf,
            }
        )
    )
    (tmp_path / "valid.json").write_text(json.dumps([MAP]))
    (tmp_path / "broken.json").write_text("sensitive malformed text")
    (tmp_path / "empty.json").write_text("[]")
    snapshot = json.dumps(report)
    results = compare_exports(report, registry, tmp_path, NOW)
    assert {k: r["status"] for k, r in results.items()} == {
        "missing": "missingExport",
        "broken": "invalidExport",
        "valid": "matched",
        "paused": "disabled",
        "empty": "noMatches",
    }
    assert json.dumps(report) == snapshot and "sensitive" not in json.dumps(results)


def test_cinepax_replay(tmp_path, monkeypatch):
    from moviespk_scraper.cli import main
    from moviespk_scraper.core.clock import PKT

    directory = CONFIG_DIR.parent / "tests" / "fixtures" / CID / "2026-12-16"
    output = tmp_path / "report.json"
    monkeypatch.setenv("MOVIESPK_SEATS_ENABLED", "true")
    monkeypatch.setenv("MOVIESPK_SEAT_REPORT", str(output))
    monkeypatch.setenv("MOVIESPK_SEAT_EXPORT_DIR", str(tmp_path))
    assert (
        main(["run", "--job", "full", "--dry-run", "--offline", str(directory), "--cinema", CID])
        == 0
    )
    report = json.loads(output.read_text(encoding="utf8"))
    assert "partners" not in report
    now = datetime.fromisoformat(report["runStartedAt"])
    samples = []
    for file in directory.glob("00[23]*.json"):
        for movie in json.loads(file.read_text(encoding="utf8")):
            for screen in movie["screens"].values():
                for session in screen["sessions"]:
                    start = datetime.fromisoformat(session["showtime"]).replace(tzinfo=PKT)
                    if now <= start < now + timedelta(hours=48):
                        samples.append(
                            dict(
                                branch=movie["cinemaId"],
                                session=session["sessionId"],
                                movie=movie["title"],
                                screen=session["screenName"],
                                starts_at=start,
                                updated_at=now,
                                available=session["seatsAvailable"],
                            )
                        )
    provider = Provider(enabled=True, branches={"0000000014": CID}, shared_ids=True)
    assert compare(report, "replay", provider, samples, now)["rejected"] == {"conflict": 29}
    # Reviewed variants in this capture only. No fuzzy title matching.
    provider.movies = {
        "18+Belkis (Turkish Urdu Dubbed)": "Belkis",
        "18+Inherit (Thai English Subtitles)": "Inherit",
        "18+Inherit (Thai Urdu Dubbed)": "Inherit",
        "18+Victorian Psycho": "Victorian Psycho",
        "Sanjog (Punjabi)": "Sanjog",
        "Spider-Man: Brand New Day (2D Eng)": "Spider-Man: Brand New Day",
        "Avengers: Doomsday (2D English)": "Avengers: Doomsday",
        "Avengers: Doomsday (2D Urdu)": "Avengers: Doomsday",
        "Avengers: Doomsday (3D English)": "Avengers: Doomsday",
        "Dune: Part Three (English)": "Dune: Part Three",
    }
    result = compare(report, "replay", provider, samples, now)
    assert not result["rejected"]
    assert len(result["observations"]) == len(samples) == 34
    assert all(r["available"] == r["listingAvailable"] for r in result["observations"])
