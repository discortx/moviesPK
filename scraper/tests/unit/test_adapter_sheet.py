"""Group F: cinema-managed schedule sheet (research/schedule-feed-proposal.md).

The CSVs below are what Google's "Publish to the web" CSV link returns for the template's
two tabs. No real cinema keeps a sheet yet, so the cinema here is fictional.
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

import httpx
import pytest

from moviespk_scraper.adapters import registry
from moviespk_scraper.adapters.base import RawShowtime, RunContext
from moviespk_scraper.adapters.sheet import (
    COLUMNS,
    SheetAdapter,
    StaleSheetError,
    parse_branch,
    parse_schedule,
)
from moviespk_scraper.core.circuit_breaker import CinemaBudget
from moviespk_scraper.core.config import CinemaConfig, load_config
from moviespk_scraper.core.errors import BlockedError, SchemaDriftError, run_status_for
from moviespk_scraper.core.http import ScraperHttpClient
from moviespk_scraper.core.logging import get_logger

UA = "MoviesPKBot/1.0 (+https://example.test; test)"
CINEMA_ID = "example-cinema-peshawar"
KEY = "2PACX-1vExampleKey_0"
BRANCH = f"{KEY}:0:123"
#: 2026-12-25 12:00 PKT.
NOW = datetime(2026, 12, 25, 7, 0, tzinfo=UTC)
HEADER = ",".join(COLUMNS)
ABOUT = "key,value\nlast_updated,2026-12-24 18:00\n"


def schedule(*rows: str) -> str:
    return "\n".join([HEADER, *rows]) + "\n"


def row(
    date: str,
    time: str,
    title: str,
    *,
    hall: str = "Hall 1",
    cinema: str = CINEMA_ID,
    status: str = "on",
    url: str = "",
    fmt: str = "2D",
    lang: str = "Pashto",
) -> str:
    return f"{cinema},{date},{time},{title},{hall},{fmt},{lang},500,{url},{status}"


SAMPLE = schedule(
    row("2026-12-26", "15:00", "Example Film", cinema="EXAMPLE", lang="Urdu"),
    row("2026-12-26", "15:00", "Example Film"),
    row("2026-12-26", "18:30", "Example Film"),
    row("2026-12-26", "21:30", "Another Example", lang="Urdu"),
    row("2026-12-27", "00:30", "Another Example", lang="Urdu"),
    row("2026-12-27", "15:00", "Example Film", status="cancelled"),
    row("2026-12-26", "15:00", "Elsewhere", cinema="example-cinema-mardan"),
)


def sheet_cinema(**changes: Any) -> CinemaConfig:
    base = load_config().cinema("chalo-fortress-lahore").model_dump(mode="json")
    base.update(
        id=CINEMA_ID,
        chain="example",
        adapter="sheet",
        branch=BRANCH,
        fetch_mode="json",
        base_url="https://docs.google.com",
        booking_url_template=None,
        name="Example Cinema",
        city="lahore",
        enabled=False,
        robots_policy="permission_granted",
        permission_ref="docs/permissions/example-cinema-2026-12-20.md",
    )
    base.update(changes)
    return CinemaConfig.model_validate(base)


def run(
    schedule_csv: str,
    about_csv: str = ABOUT,
    *,
    now: datetime = NOW,
    status: int = 200,
    days: int = 14,
) -> tuple[list[str], list[RawShowtime]]:
    asked: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        asked.append(str(request.url))
        if request.url.path == "/robots.txt":
            raise AssertionError("permission_granted: robots.txt is not needed")
        body = about_csv if request.url.params.get("gid") == "123" else schedule_csv
        return httpx.Response(status, text=body, headers={"content-type": "text/csv"})

    cinema = sheet_cinema()
    transport = httpx.MockTransport(handler)
    with ScraperHttpClient(UA, transport=transport, sleep=lambda _s: None) as http:
        ctx = RunContext(
            http=http, job="full", now=now, log=get_logger(), budget=CinemaBudget(CINEMA_ID)
        )
        shows = SheetAdapter().list_showtimes(ctx, cinema, days=days)
    return asked, shows


# --- registry and config ---------------------------------------------------------------


def test_registered_as_a_plain_get_adapter() -> None:
    spec = registry.spec("sheet")
    assert spec.implemented and spec.fetch_mode == "json"


def test_a_sheet_cinema_needs_written_permission() -> None:
    with pytest.raises(ValueError, match="requires robots_policy 'permission_granted'"):
        sheet_cinema(robots_policy="respect", permission_ref=None)
    with pytest.raises(ValueError, match="requires permission_ref"):
        sheet_cinema(permission_ref=None)


def test_branch_format() -> None:
    assert parse_branch(BRANCH, CINEMA_ID) == (KEY, "0", "123")
    for bad in (None, "", KEY, f"{KEY}:0", f"{KEY}:x:1", "a/b:0:1"):
        with pytest.raises(SchemaDriftError, match="needs branch"):
            parse_branch(bad, CINEMA_ID)


# --- reading the sheet -----------------------------------------------------------------


def test_reads_this_cinemas_rows_from_two_published_tabs() -> None:
    asked, shows = run(SAMPLE)
    assert asked == [
        f"https://docs.google.com/spreadsheets/d/e/{KEY}/pub?gid=123&single=true&output=csv",
        f"https://docs.google.com/spreadsheets/d/e/{KEY}/pub?gid=0&single=true&output=csv",
    ]
    # EXAMPLE, the other cinema's row and the cancelled show are left out.
    assert [(s.starts_at.isoformat(), s.movie_title) for s in shows] == [
        ("2026-12-26T15:00:00", "Example Film"),
        ("2026-12-26T18:30:00", "Example Film"),
        ("2026-12-26T21:30:00", "Another Example"),
        ("2026-12-27T00:30:00", "Another Example"),  # the sheet already dates it the next day
    ]
    first = shows[0]
    assert (first.hall, first.format_text, first.language_text) == ("Hall 1", "2D", "Pashto")
    assert first.external_id == "2026-12-26T15:00|hall 1|example-film"
    assert first.booking_url is None and first.seats_available is None


def test_show_ids_are_stable_across_runs() -> None:
    _, a = run(SAMPLE)
    _, b = run(SAMPLE)
    assert [s.external_id for s in a] == [s.external_id for s in b]


def test_window_drops_past_shows_and_respects_days() -> None:
    sheet = schedule(
        row("2026-12-25", "09:00", "Gone"),  # 3 h before NOW: past the 2 h grace
        row("2026-12-25", "11:00", "Just started"),
        row("2026-12-28", "15:00", "Later"),
    )
    _, shows = run(sheet, days=2)
    assert [s.movie_title for s in shows] == ["Just started"]


def test_booking_link_only_https() -> None:
    _, shows = run(schedule(row("2026-12-26", "15:00", "A", url="https://tickets.example/a")))
    assert shows[0].booking_url == "https://tickets.example/a"
    with pytest.raises(SchemaDriftError, match="1 unusable rows of 1"):
        run(schedule(row("2026-12-26", "15:00", "A", url="http://tickets.example/a")))


def test_duplicates_kept_once_and_clashes_dropped() -> None:
    rows = [row("2026-12-26", f"1{i}:00", f"Film {i}") for i in range(8)]
    sheet = schedule(
        *rows,
        row("2026-12-26", "10:00", "Film 0"),  # exact duplicate: kept once
        row("2026-12-26", "11:00", "Other film"),  # clashes with Film 1 in Hall 1
    )
    shows, bad = parse_schedule(sheet, CINEMA_ID, "test")
    titles = [s.title for s in shows]
    assert titles.count("Film 0") == 1
    assert "Film 1" not in titles and "Other film" not in titles
    assert bad == 2


def test_a_few_bad_rows_are_skipped() -> None:
    good = [row("2026-12-26", f"1{i}:00", f"Film {i}") for i in range(9)]
    shows, bad = parse_schedule(
        schedule(*good, row("26/12/2026", "15:00", "Wrong date")), CINEMA_ID, "test"
    )
    assert len(shows) == 9 and bad == 1


@pytest.mark.parametrize(
    "bad_row",
    [
        row("26/12/2026", "15:00", "A"),  # not YYYY-MM-DD
        row("2026-12-32", "15:00", "A"),
        row("2026-12-26", "3:00 pm", "A"),  # not 24 h
        row("2026-12-26", "24:00", "A"),
        row("2026-12-26", "15:00", ""),  # no title
        row("2026-12-26", "15:00", "A", status="maybe"),
    ],
)
def test_too_many_bad_rows_is_drift(bad_row: str) -> None:
    with pytest.raises(SchemaDriftError, match="unusable rows"):
        parse_schedule(schedule(row("2026-12-26", "18:00", "B"), bad_row), CINEMA_ID, "test")


def test_changed_header_is_drift() -> None:
    with pytest.raises(SchemaDriftError, match="header"):
        run("date,time,film\n2026-12-26,15:00,A\n")


def test_html_instead_of_csv_is_drift() -> None:
    with pytest.raises(SchemaDriftError, match="HTML"):
        run("<!DOCTYPE html><html>Sign in</html>")


def test_no_rows_for_this_cinema_lists_nothing() -> None:
    _, shows = run(schedule(row("2026-12-26", "15:00", "A", cinema="EXAMPLE")))
    assert shows == []


# --- staleness and withdrawal ----------------------------------------------------------


@pytest.mark.parametrize(
    ("about", "message"),
    [
        ("key,value\nlast_updated,2026-12-16 18:00\n", "more than 8 days ago"),
        ("key,value\n", "no last_updated"),
        ("key,value\nlast_updated,24/12/2026\n", "is not YYYY-MM-DD"),
        ("key,value\nlast_updated,2027-01-05\n", "in the future"),
    ],
)
def test_stale_or_unreadable_last_updated_fails_the_run(about: str, message: str) -> None:
    with pytest.raises(StaleSheetError, match=message) as exc:
        run(SAMPLE, about)
    assert run_status_for(exc.value) == "failed"


def test_eight_days_is_still_fresh() -> None:
    _, shows = run(SAMPLE, "key,value\nlast_updated,2026-12-17 12:00\n")
    assert len(shows) == 4


@pytest.mark.parametrize("status", [401, 403, 404])
def test_unpublished_sheet_is_blocked(status: int) -> None:
    with pytest.raises(BlockedError, match="unpublished or withdrawn") as exc:
        run(SAMPLE, status=status)
    assert run_status_for(exc.value) == "blocked"


def test_server_error_is_drift_not_silence() -> None:
    with pytest.raises(SchemaDriftError, match="answered 500"):
        run(SAMPLE, status=500)
