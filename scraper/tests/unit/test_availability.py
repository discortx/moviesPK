"""Only public screening-level evidence may enter the seat report."""

import json
from dataclasses import replace
from datetime import datetime
from unittest.mock import Mock

import httpx
import pytest
from selectolax.lexbor import LexborHTMLParser

from moviespk_scraper.adapters.base import RawShowtime
from moviespk_scraper.adapters.listing_seats import listing_count
from moviespk_scraper.core.config import load_config
from moviespk_scraper.pipeline.availability import observations, vista_flags
from moviespk_scraper.pipeline.normalize import normalize_showtime

SHOW = normalize_showtime(
    RawShowtime(
        movie_title="Movie",
        movie_local_key="HO123",
        external_id="987",
        starts_at=datetime(2027, 1, 1, 19),
        hall="Screen 1",
    )
)
ROW = {"Id": "987", "Time": "/Date(1798812000000)/", "SoldOut": False}


@pytest.fixture
def cinema():
    return load_config().cinema("cinestar-township-lahore")


def widget(*batches):
    ctx = Mock()
    ctx.budget.remaining_s = 400
    ctx.extra = {
        "vista.labels": {("HO123", "987"): tuple(f"Screen {i + 1}" for i in range(len(batches)))}
    }
    ctx.post_form.side_effect = [
        httpx.Response(200, json=[{"Id": "h-HO123"}, {"Id": "h-OTHER"}]),
        *[b if isinstance(b, Exception) else httpx.Response(200, json=b) for b in batches],
    ]
    return ctx


def test_flag_is_not_a_count(cinema):
    ctx = widget([ROW], [ROW])
    records = observations(ctx, cinema, [SHOW])
    assert len(records) == 1
    assert records[0]["vistaSoldOut"] is False
    assert records[0]["available"] is None
    assert ctx.post_form.call_count == 3
    assert ctx.post_form.call_args_list[1].args[2] == {
        "Cinemas": "0005",
        "Movies": "h-HO123",
        "ShowTypes": "Screen 1",
    }
    assert "cookie" not in json.dumps(records).lower()


@pytest.mark.parametrize(
    "change",
    [
        {"Id": "999"},
        {"Time": "/Date(1798812060000)/"},
        {"Time": "bad"},
        {"SoldOut": "false"},
        {"SoldOut": None},
        {"SoldOut": 1},
    ],
)
def test_mismatches_are_unknown(cinema, change):
    assert vista_flags(widget([{**ROW, **change}]), cinema, [SHOW]) == {}


def test_ambiguous_keys_and_contradictions_are_unknown(cinema):
    positive = {**ROW, "SoldOut": True}
    assert vista_flags(widget([positive]), cinema, [SHOW]) == {"987": True}
    assert vista_flags(widget([ROW], [positive]), cinema, [SHOW]) == {}
    assert vista_flags(widget([ROW]), cinema, [SHOW, SHOW]) == {}
    assert vista_flags(widget([ROW]), cinema, [replace(SHOW, movie_local_key="different")]) == {}


def test_optional_lookup_failure_preserves_schedule(cinema):
    assert observations(widget(httpx.ReadTimeout("timeout")), cinema, [SHOW]) == []
    assert vista_flags(widget({"MinDate": 1}), cinema, [SHOW]) == {}
    ctx = widget([ROW])
    ctx.budget.remaining_s = 0
    assert vista_flags(ctx, cinema, [SHOW]) == {}
    ctx.post_form.assert_not_called()
    paused = cinema.model_copy(update={"seats_allowed": False})
    assert observations(ctx, paused, [SHOW]) == []
    ctx.post_form.assert_not_called()


@pytest.mark.parametrize(
    ("attrs", "count"),
    [
        ('data-seats-available="14"', 14),
        ('aria-label="1 seat left"', 1),
        ('data-remaining-seats="0"', 0),
        ('data-seats-available="10" title="3 seats left"', None),
        ('title="Screen 5" data-capacity="500"', None),
        ('data-seats-available="-2"', None),
        ('title="Book now"', None),
    ],
)
def test_screening_counts_only(attrs, count):
    node = LexborHTMLParser(f"<a {attrs}>7:00 PM</a>").css_first("a")
    assert listing_count(node) == count


def test_offline_private_report(tmp_path, monkeypatch):
    from pathlib import Path

    from moviespk_scraper.cli import main

    report = tmp_path / "coverage.json"
    monkeypatch.setenv("MOVIESPK_SEATS_ENABLED", "true")
    monkeypatch.setenv("MOVIESPK_SEAT_REPORT", str(report))
    cinema_id = "cinepax-ocean-mall"
    fixture = Path(__file__).parents[1] / "fixtures" / cinema_id / "2026-11-25"
    assert (
        main(
            ["run", "--job", "full", "--cinema", cinema_id, "--dry-run", "--offline", str(fixture)]
        )
        == 0
    )
    (entry,) = json.loads(report.read_text())["cinemas"]
    assert entry["cinemaId"] == cinema_id
    assert entry["reportedCounts"] == entry["showtimes"] > 0
    assert entry["reportedFlags"] == entry["unknown"] == 0
    assert all(row["available"] > 0 for row in entry["observations"])
    assert "bookingUrl" not in report.read_text()


@pytest.mark.parametrize(
    ("html", "expected"),
    [
        ('<a title="Limited seats available">6</a>', "limited"),
        ('<a aria-label="Selling fast">6</a>', "selling_fast"),
        ('<a data-seat-status="Sales closed">6</a>', "sales_closed"),
        ('<li><span class="seat-status">House Full</span></li>', "sold_out"),
        ("<li><!-- sold out logo --><script>sold out</script></li>", None),
        ('<a class="disabled sold-out">6</a>', None),
        ('<a><span hidden><img alt="Sold out"></span></a>', None),
        ('<a title="sold out" aria-label="limited seats">6</a>', None),
    ],
)
def test_explicit_listing_status(html, expected):
    from moviespk_scraper.adapters.listing_seats import listing_status

    assert listing_status(LexborHTMLParser(html).body.child) == expected


def test_private_status_is_not_a_number(cinema):
    from moviespk_scraper.runner import CinemaResult, RunReport
    from moviespk_scraper.services.seat_report import coverage

    show = replace(SHOW, listing_status="sold_out")
    assert observations(widget([ROW]), cinema, [show]) == []
    records = observations(widget([]), cinema, [show])
    result = CinemaResult(cinema.id, "ok", normalized_showtimes=[show], seat_records=records)
    report = coverage(RunReport("full", True, show.starts_at, [result]), [cinema])
    assert report["totals"]["flagsOnly"] == 1
    assert report["totals"]["reportedCounts"] == 0 and report["totals"]["unknown"] == 0
    assert records[0]["listingStatus"] == "sold_out" and records[0]["vistaSoldOut"] is None
