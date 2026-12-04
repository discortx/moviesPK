"""P2-02: seat status from the published count (plan §10.6; owner decision 2026-12-04: two
states, seats left → available, none left → sold out)."""

from __future__ import annotations

from datetime import UTC, datetime

import pytest

from moviespk_scraper.pipeline.seats import seat_status, seats_field

NOW = datetime(2026, 12, 4, 12, 0, tzinfo=UTC)


@pytest.mark.parametrize(
    ("available", "expected"),
    [
        (0, "sold_out"),
        (1, "available"),
        (30, "available"),  # the plan's "filling" range: two states only, never filling
        (194, "available"),
        (None, "unknown"),  # no count published
        (-1, "unknown"),  # nonsense count
        (True, "unknown"),  # a flag is not a count
        ("5", "unknown"),  # a string is not a count
        (2.5, "unknown"),
    ],
)
def test_mapping_table(available: object, expected: str) -> None:
    assert seat_status(available) == expected


def test_filling_is_never_produced() -> None:
    assert {seat_status(n) for n in range(0, 300)} == {"sold_out", "available"}


def test_not_allowed_is_always_unknown_never_sold_out() -> None:
    assert seats_field(False, 0, NOW) == {"status": "unknown"}
    assert seats_field(False, 40, NOW) == {"status": "unknown"}


def test_allowed_carries_the_run_time() -> None:
    assert seats_field(True, 0, NOW) == {"status": "sold_out", "asOf": NOW}
    assert seats_field(True, 12, NOW) == {"status": "available", "asOf": NOW}


def test_allowed_without_a_count_is_unknown_without_as_of() -> None:
    assert seats_field(True, None, NOW) == {"status": "unknown"}


def test_a_full_run_makes_no_seat_requests(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    """Plan P2-02 acceptance: seat data needs no request of its own. A full run of a Cinepax
    cinema (offline fixture) must never call fetch_seat_status, allowed or not."""
    from pathlib import Path

    from moviespk_scraper.adapters.cinepax import CinepaxAdapter
    from moviespk_scraper.cli import main

    def refuse(*_args: object, **_kwargs: object) -> object:
        raise AssertionError("fetch_seat_status was called")

    monkeypatch.setattr(CinepaxAdapter, "fetch_seat_status", refuse)
    monkeypatch.setenv("SCRAPER_USER_AGENT", "MoviesPKBot/1.0 (+https://example.test; test)")
    monkeypatch.delenv("MONGODB_URI_SCRAPER", raising=False)
    fixture = Path(__file__).resolve().parents[1] / "fixtures" / "cinepax-ocean-mall" / "2026-11-25"
    code = main(
        [
            "run",
            "--job",
            "full",
            "--cinema",
            "cinepax-ocean-mall",
            "--dry-run",
            "--offline",
            str(fixture),
        ]
    )
    assert code == 0, capsys.readouterr().out


def test_an_observation_is_posted_once_as_a_dated_digest() -> None:
    """The runner turns an adapter observation into a digest issue named after the cinema and
    the marker (post_digest skips titles that already exist, so it is posted once)."""
    from moviespk_scraper.core.config import load_config
    from moviespk_scraper.core.logging import get_logger
    from moviespk_scraper.runner import CinemaResult, Services, _report_health

    posted: list[tuple[str, str]] = []

    class Recorder:
        def raise_alert(self, alert: object, now: datetime) -> None: ...

        def resolve(self, cinema_id: str, now: datetime, types: tuple[str, ...] = ()) -> None: ...

        def post_digest(self, title: str, body: str) -> None:
            posted.append((title, body))

        def close_digests(self, created_before: datetime) -> None: ...

    cinema = load_config().cinema("cinestar-township-lahore")
    result = CinemaResult(cinema.id, "ok", observations=["link class sold-out (2x)"])
    _report_health(
        Services(alerter=Recorder()),
        "full",
        cinema,
        result,
        NOW,
        NOW,
        get_logger(),  # type: ignore[arg-type]
    )
    assert [t for t, _ in posted] == [
        "[digest] seat marker seen: cinestar-township-lahore: link class sold-out"
    ]
    assert "link class sold-out (2x)" in posted[0][1]
