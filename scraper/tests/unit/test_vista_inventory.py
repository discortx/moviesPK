"""Synthetic Vista summaries and a separate, reviewed session mapping."""

import json
from copy import deepcopy
from datetime import UTC, datetime

import pytest

from moviespk_scraper.services.seat_compare import Provider, compare_export, compare_exports

NOW = datetime(2026, 12, 20, 19, tzinfo=UTC)
CID = "universal-emporium-mall-lahore"
PROVIDER = Provider(
    enabled=True,
    export_format="vista_ocapi",
    shared_ids=True,
    branches={"site": CID},
    scope="whole_screen",
)
SHOW = dict(
    sessionId="0001", movie="Example", screen="Screen 1", startsAt="2026-12-21T01:30:00+05:00"
)
REPORT = dict(
    runStartedAt=NOW.isoformat(),
    cinemas=[
        dict(
            cinemaId=CID,
            seatsAllowed=True,
            runStatus="ok",
            pilotScreenings=[dict(**SHOW, showtimeId="internal", available=None)],
        )
    ],
)


@pytest.fixture
def batch():
    return dict(
        siteId="site",
        observedAt=NOW.isoformat(),
        screenings=[dict(**SHOW, siteId="site", showtimeId="external")],
        availability=dict(
            showtimeAvailabilities=[
                dict(
                    showtimeId="external",
                    isSoldOut=False,
                    seatSummary=dict(totalCount=100, availableCount=30),
                    areaCategorySeatSummaries=[
                        dict(areaCategoryId="01", totalCount=100, availableCount=30)
                    ],
                )
            ]
        ),
    )


def check(batch):
    return compare_export(REPORT, "vista", PROVIDER, batch, NOW)


def test_separate_ids_and_scope(batch):
    snapshot = deepcopy(REPORT)
    (row,) = check(batch)["observations"]
    assert (row["showtimeId"], row["sessionId"], row["sourceShowtimeId"]) == (
        "internal",
        "0001",
        "external",
    )
    assert (row["available"], row["total"], row["unavailable"]) == (30, 100, 70)
    assert row["sold"] is None and row["isSoldOut"] is False
    assert row["providerUpdatedAt"] is None and row["observedAt"] == NOW.isoformat()
    assert snapshot == REPORT


@pytest.mark.parametrize("flag", [True, False])
def test_zero_is_independent_of_sold_out(batch, flag):
    item = batch["availability"]["showtimeAvailabilities"][0]
    item["seatSummary"]["availableCount"] = 0
    item["areaCategorySeatSummaries"] = []
    item["isSoldOut"] = flag
    (row,) = check(batch)["observations"]
    assert row["isSoldOut"] is flag and row["available"] == 0 and row["sold"] is None


@pytest.mark.parametrize(
    ("change", "reason"),
    [
        (dict(areaCategoryId="01"), "categoryOnly"),
        (dict(totalCount=0, availableCount=0), "invalidTotal"),
        (dict(availableCount=101), "invalidTotal"),
    ],
)
def test_rejected_summary(batch, change, reason):
    batch["availability"]["showtimeAvailabilities"][0]["seatSummary"].update(change)
    assert check(batch)["rejected"] == {reason: 1}


def test_no_guessing(batch):
    items = batch["availability"]["showtimeAvailabilities"]
    items[0]["isSoldOut"] = True
    assert check(batch)["rejected"] == {"conflictingAvailability": 1}
    items.append(deepcopy(items[0]))
    assert check(batch)["rejected"] == {"ambiguousCrosswalk": 2}
    items.pop()
    batch["screenings"] *= 2
    assert check(batch)["rejected"] == {"ambiguousCrosswalk": 1}
    batch["screenings"] = []
    assert check(batch)["rejected"] == {"missingCrosswalk": 1}


@pytest.mark.parametrize(
    ("key", "value", "reason"),
    [
        ("movie", "Other", "conflict"),
        ("screen", "Other", "conflict"),
        ("startsAt", "2026-12-21T02:30:00+05:00", "conflict"),
        ("sessionId", "1", "missingOrAmbiguousId"),
    ],
)
def test_mismatch(batch, key, value, reason):
    batch["screenings"][0][key] = value
    assert check(batch)["rejected"] == {reason: 1}


def test_stale(batch):
    batch["observedAt"] = "2026-12-20T17:00:00Z"
    assert check(batch)["rejected"] == {"stale": 1}


def test_guardrails(batch):
    for edit in [{"enabled": False}, {"shared_ids": False}, {"scope": "unknown"}, {"branches": {}}]:
        with pytest.raises(ValueError):
            compare_export(REPORT, "vista", PROVIDER.model_copy(update=edit), batch, NOW)
    batch["screenings"][0]["siteId"] = "other"
    with pytest.raises(ValueError):
        check(batch)


def test_private_file(batch, tmp_path):
    registry = tmp_path / "registry.yml"
    registry.write_text(json.dumps({"vista": PROVIDER.model_dump()}))
    path = tmp_path / "vista.json"
    path.write_text(json.dumps(batch))
    assert compare_exports(REPORT, registry, tmp_path, NOW)["vista"]["status"] == "matched"
    batch["availability"]["showtimeAvailabilities"][0]["seatSummary"]["availableCount"] = True
    path.write_text(json.dumps(batch))
    assert compare_exports(REPORT, registry, tmp_path, NOW)["vista"] == {"status": "invalidExport"}
