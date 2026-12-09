"""When a full run fails the job: a cinema whose own site is down is a warning for its first
runs in a row; refusals, layout changes and our own errors always fail it."""

from __future__ import annotations

import io
from datetime import UTC, datetime

import pytest

from moviespk_scraper.cli import print_report
from moviespk_scraper.models.vocab import RunStatus
from moviespk_scraper.runner import SITE_DOWN_FAIL_AFTER, CinemaResult, RunReport


def _report(*results: CinemaResult) -> RunReport:
    return RunReport("full", False, datetime(2026, 12, 9, tzinfo=UTC), list(results))


def _down(cinema: str, streak: int, error_type: str = "RobotsUnavailableError") -> CinemaResult:
    status: RunStatus = "blocked" if error_type == "RobotsUnavailableError" else "failed"
    return CinemaResult(cinema, status, error="site down", error_type=error_type, streak=streak)


def test_all_ok_passes() -> None:
    assert _report(CinemaResult("a", "ok"), CinemaResult("b", "partial")).exit_code == 0


@pytest.mark.parametrize(
    "error_type", ["RobotsUnavailableError", "RetryableStatusError", "ConnectError", "ReadTimeout"]
)
def test_site_down_for_a_short_while_is_a_warning(error_type: str) -> None:
    report = _report(CinemaResult("a", "ok"), _down("cinestar", 1, error_type))
    assert report.results[1].warning
    assert report.exit_code == 0


def test_open_circuit_counts_as_down_only_when_not_a_refusal() -> None:
    failed = CinemaResult("a", "failed", error="x", error_type="CircuitOpenError", streak=1)
    blocked = CinemaResult("a", "blocked", error="x", error_type="CircuitOpenError", streak=1)
    assert failed.warning and not blocked.warning


def test_site_down_too_many_runs_in_a_row_fails() -> None:
    assert _report(_down("cinestar", SITE_DOWN_FAIL_AFTER - 1)).exit_code == 0
    assert _report(_down("cinestar", SITE_DOWN_FAIL_AFTER)).exit_code == 1


@pytest.mark.parametrize(
    ("status", "error_type"),
    [
        ("blocked", "RobotsDisallowedError"),  # the site refuses us: a person decides
        ("blocked", "BlockedError"),
        ("drift", "SchemaDriftError"),  # the layout changed: the adapter needs fixing
        ("failed", "RuntimeError"),  # a bug on our side
        ("failed", "ZeroResult"),  # the guard kept the data: worth a look
    ],
)
def test_anything_else_fails_at_once(status: RunStatus, error_type: str) -> None:
    result = CinemaResult("a", status, error="x", error_type=error_type, streak=1)
    assert not result.warning
    assert _report(result).exit_code == 1


def test_summary_lists_warnings_apart_from_failures() -> None:
    out = io.StringIO()
    print_report(
        _report(
            CinemaResult("a", "ok"),
            _down("cinestar-township", 1),
            CinemaResult("b", "drift", error="x", error_type="SchemaDriftError"),
        ),
        out,
    )
    assert (
        out.getvalue()
        .rstrip()
        .endswith("1 ok, 1 not ok (b), 1 warning: site down (cinestar-township)")
    )
