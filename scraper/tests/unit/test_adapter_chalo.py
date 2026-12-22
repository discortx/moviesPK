"""Group E: Chalo Cinemas (docs/cinema-investigation/chalo.md).

The captured fixture (2026-12-19 19:24 UTC = 2026-12-20 00:24 PKT) holds nine requests: the
robots.txt and 20-27 Dec for Fortress (branch 1); 25, 26 and 27 Dec were empty, so the
adapter stopped there. The small pages below copy the site's markup (titles, ids and times
as published on 2026-12-20).

Snapshots: ``tests/snapshots/chalo/``. After an intended parser change, regenerate with
``UPDATE_SNAPSHOTS=1 pytest tests/unit/test_adapter_chalo.py`` and review the diff.
"""

from __future__ import annotations

import json
import os
from datetime import UTC, date, datetime
from pathlib import Path

import httpx
import pytest

from moviespk_scraper.adapters import registry
from moviespk_scraper.adapters.base import RawShowtime, RunContext, ShowRef
from moviespk_scraper.adapters.chalo import EMPTY_DAYS_STOP, FETCH_DAYS, ChaloAdapter, parse_day
from moviespk_scraper.cli import main
from moviespk_scraper.core.circuit_breaker import CinemaBudget
from moviespk_scraper.core.config import load_config
from moviespk_scraper.core.errors import SchemaDriftError
from moviespk_scraper.core.http import ScraperHttpClient
from moviespk_scraper.core.logging import get_logger
from moviespk_scraper.core.offline import FixtureTransport, captured_at

TESTS = Path(__file__).resolve().parents[1]
CINEMA_ID = "chalo-fortress-lahore"
FIXTURE = TESTS / "fixtures" / CINEMA_ID / "2026-12-19"
UA = "MoviesPKBot/1.0 (+https://example.test; test)"
DAY = date(2026, 12, 20)


def page(cards: str, *, branch: str = "1", active: str | None = "2026-12-20") -> str:
    def pill(d: str) -> str:
        cls = "date-pill active" if d == active else "date-pill "
        return f'<a href="javascript:;" class="{cls}" data-date="{d}"><span>x</span></a>'

    options = "".join(
        f'<option value="{v}" {"selected" if v == branch else ""}>{n}</option>'
        for v, n in (("1", "Fortress Square Mall"), ("4", "Central Park"))
    )
    pills = "".join(pill(f"2026-12-{d}") for d in range(20, 27))
    return (
        f'<html><body><select id="branchSel" class="filter-select">{options}</select>'
        f'<div class="date-pills">{pills}</div><div class="movies-grid">{cards}</div></body></html>'
    )


def card(title: str, genres: str, *shows: tuple[str, str]) -> str:
    badges = "".join(
        f"<a href=\"javascript:void(0);\" onclick=\"openBookingModal('{title}', '{t}', "
        f'\'{i}\')" class="showtime-badge">{t}</a>'
        for t, i in shows
    )
    return (
        f'<div class="movie-card"><div class="movie-info"><h3 class="movie-title">{title}</h3>'
        f'<div class="movie-genres">{genres}</div><div class="card-showtimes">{badges}</div>'
        "</div></div>"
    )


AVENGERS = card(
    "Avengers: Doomsday",
    "2D • Urdu",
    ("12:30 am", "50002"),
    ("11:00 am", "49997"),
    ("10:00 pm", "50001"),
)
EMPTY = page(
    "<p>No movies found for this date. Please select another date or branch.</p>",
)


# --- parsing one day ------------------------------------------------------------------


def test_a_day_parses_titles_times_ids_and_format() -> None:
    shows = parse_day(page(AVENGERS), DAY, "1", "x")
    assert [(s.title, s.starts_at, s.show_id, s.format_text) for s in shows] == [
        # "12:30 am" under 20 Dec is the last show of that evening: 21 Dec 00:30
        ("Avengers: Doomsday", datetime(2026, 12, 21, 0, 30), "50002", "2D"),
        ("Avengers: Doomsday", datetime(2026, 12, 20, 11, 0), "49997", "2D"),
        ("Avengers: Doomsday", datetime(2026, 12, 20, 22, 0), "50001", "2D"),
    ]


def test_the_no_films_message_is_an_empty_day() -> None:
    assert parse_day(EMPTY, DAY, "1", "x") == []


def test_a_date_beyond_the_pill_strip_has_no_active_pill() -> None:
    """2027-01-01 answered with its film but no active pill (the strip covers 7 days)."""
    shows = parse_day(
        page(card("Dar-e-Nijaat", "2D • Urdu", ("07:00 pm", "50101")), active=None),
        date(2027, 1, 1),
        "1",
        "x",
    )
    assert [(s.title, s.starts_at) for s in shows] == [
        ("Dar-e-Nijaat", datetime(2027, 1, 1, 19, 0))
    ]


def test_an_apostrophe_in_a_title_is_unescaped() -> None:
    html = page(
        '<div class="movie-card"><h3 class="movie-title">Babil\'in Laneti</h3>'
        '<div class="movie-genres">3D</div><a class="showtime-badge" '
        "onclick=\"openBookingModal('Babil\\'in Laneti', '04:00 pm', '7')\">x</a></div>"
    )
    [show] = parse_day(html, DAY, "1", "x")
    assert (show.title, show.format_text) == ("Babil'in Laneti", "3D")


def test_unknown_format_label_gives_no_format() -> None:
    [show] = parse_day(page(card("X", "Urdu", ("01:00 pm", "1"))), DAY, "1", "x")
    assert show.format_text is None


@pytest.mark.parametrize(
    ("html", "reason"),
    [
        ("<html><body>maintenance</body></html>", "no branch selector"),
        (page(AVENGERS, branch="4"), "shows branch"),  # the site fell back to another branch
        (page(AVENGERS, active="2026-12-21"), "shows date"),
        (page("<div>new layout</div>"), "neither films nor the no-films message"),
        (page('<div class="movie-card"><h3 class="movie-title">X</h3></div>'), "no title"),
        (
            page(
                '<div class="movie-card"><h3 class="movie-title">X</h3>'
                '<a class="showtime-badge" onclick="book(1)">1 pm</a></div>'
            ),
            "without a show id",
        ),
        (page(card("X", "2D", ("15h00", "1"))), "unreadable time"),
        (
            page(
                '<div class="movie-card"><h3 class="movie-title">X</h3><a class="showtime-badge" '
                "onclick=\"openBookingModal('Y', '01:00 pm', '1')\">x</a></div>"
            ),
            "is labelled",
        ),
    ],
)
def test_anything_unexpected_is_drift(html: str, reason: str) -> None:
    with pytest.raises(SchemaDriftError, match=reason):
        parse_day(html, DAY, "1", "x")


# --- the captured fixture ---------------------------------------------------------------


def run_fixture(days: int = 7) -> tuple[list[RawShowtime], list[str], FixtureTransport]:
    now = captured_at(FIXTURE)
    assert now is not None
    cinema = load_config().cinema(CINEMA_ID)
    transport = FixtureTransport(FIXTURE)
    with ScraperHttpClient(UA, transport=transport, sleep=lambda _s: None) as http:
        ctx = RunContext(
            http=http, job="full", now=now, log=get_logger(), budget=CinemaBudget(CINEMA_ID)
        )
        adapter = ChaloAdapter()
        shows = adapter.list_showtimes(ctx, cinema, days=days)
        movies = [m.title for m in adapter.list_movies(ctx, cinema)]
    return shows, movies, transport


def test_fixture_output_equals_snapshot() -> None:
    shows, movies, transport = run_fixture()
    gets = [u for u in transport.requested if "/showtimes?" in u]
    # 20-24 Dec have shows; 25, 26, 27 are empty → stop after EMPTY_DAYS_STOP days.
    assert len(gets) == 8
    actual = {
        "movies": movies,
        "showtimes": [
            {
                "movie_title": s.movie_title,
                "starts_at": s.starts_at.isoformat(),
                "external_id": s.external_id,
                "format_text": s.format_text,
                "language_text": s.language_text,
                "hall": s.hall,
                "booking_url": s.booking_url,
                "seats_available": s.seats_available,
            }
            for s in shows
        ],
    }
    path = TESTS / "snapshots" / "chalo" / f"{CINEMA_ID}.json"
    if os.environ.get("UPDATE_SNAPSHOTS") == "1":
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes((json.dumps(actual, indent=2, ensure_ascii=False) + "\n").encode())
    assert actual == json.loads(path.read_text(encoding="utf-8"))


def test_fixture_counts_and_shape() -> None:
    shows, movies, _ = run_fixture()
    assert movies == ["Avengers: Doomsday", "Dune: Part Three"]
    assert len(shows) == 55  # 11 a day, 20-24 Dec
    assert len({s.external_id for s in shows}) == 55
    assert all(s.seats_available is None and s.seats_total is None for s in shows)  # unknown
    assert all(s.language_text is None for s in shows)  # the site's "Urdu" tag is not used
    assert {s.format_text for s in shows} == {"2D"}
    assert {s.booking_url for s in shows} == {"https://www.chalocinemas.com/showtimes?branch=1"}


def test_fixture_late_night_shows_land_on_the_next_day() -> None:
    shows, _, _ = run_fixture()
    late = sorted(s.starts_at for s in shows if s.starts_at.hour < 6)
    # each day's "12:30 am" belongs to that evening: 21-25 Dec 00:30
    assert late == [datetime(2026, 12, d, 0, 30) for d in range(21, 26)]


def test_days_window_limits_the_listing() -> None:
    shows, _, _ = run_fixture(days=1)
    assert max(s.starts_at for s in shows) <= datetime(2026, 12, 22, 0, 30)
    assert min(s.starts_at.date() for s in shows) == date(2026, 12, 20)


# --- fetching behaviour against a fake site ------------------------------------------------


def _run_against(
    shows_on: set[str], *, now: datetime, days: int = 14
) -> tuple[list[str], list[RawShowtime]]:
    asked, shows, _ = _run_with_context(shows_on, now=now, days=days)
    return asked, shows


def _run_with_context(
    shows_on: set[str], *, now: datetime, days: int = 14
) -> tuple[list[str], list[RawShowtime], RunContext]:
    asked: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/robots.txt":
            return httpx.Response(404)
        day = request.url.params["date"]
        asked.append(day)
        body = (
            page(
                card("X", "2D", ("11:00 am", f"1{day[-2:]}"), ("12:30 am", f"2{day[-2:]}")),
                active=None,
            )
            if day in shows_on
            else EMPTY.replace('class="date-pill active"', 'class="date-pill "')
        )
        return httpx.Response(200, text=body)

    cinema = load_config().cinema(CINEMA_ID)
    with ScraperHttpClient(UA, transport=httpx.MockTransport(handler), sleep=lambda _s: None) as h:
        ctx = RunContext(
            http=h, job="full", now=now, log=get_logger(), budget=CinemaBudget(cinema.id)
        )
        shows = ChaloAdapter().list_showtimes(ctx, cinema, days=days)
    return asked, shows, ctx


NOON_PKT = datetime(2026, 12, 20, 7, 0, tzinfo=UTC)


def dec(d: int) -> str:
    return f"2026-12-{d:02d}"


def test_fetching_stops_after_three_empty_days() -> None:
    asked, _ = _run_against({dec(d) for d in range(20, 25)}, now=NOON_PKT)
    assert EMPTY_DAYS_STOP == 3
    assert asked == [dec(d) for d in range(20, 28)]


def test_at_most_the_run_range_is_fetched() -> None:
    asked, shows = _run_against({dec(d) for d in range(20, 32)}, now=NOON_PKT, days=7)
    assert len(asked) == FETCH_DAYS == 15
    assert max(s.starts_at.date() for s in shows) <= date(2026, 12, 27)


def test_shows_already_over_are_left_out() -> None:
    """At 14:00 PKT the 11:00 show (3 h ago) is gone; the 00:30 late show is kept."""
    _, shows = _run_against({dec(20)}, now=datetime(2026, 12, 20, 9, 0, tzinfo=UTC))
    assert [s.starts_at for s in shows] == [datetime(2026, 12, 21, 0, 30)]


def test_no_movies_on_every_day_confirms_an_empty_listing() -> None:
    """Central Park, 2026-12-21/22: the site says "No movies found" for each day."""
    asked, shows, ctx = _run_with_context(set(), now=NOON_PKT)
    assert shows == [] and len(asked) == EMPTY_DAYS_STOP
    assert ctx.listing_confirmed_empty


def test_a_day_with_shows_is_not_a_confirmed_empty_listing() -> None:
    _, _, ctx = _run_with_context({dec(20)}, now=NOON_PKT)
    assert not ctx.listing_confirmed_empty


def test_a_non_200_answer_is_drift() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(404 if request.url.path == "/robots.txt" else 500)

    cinema = load_config().cinema(CINEMA_ID)
    with ScraperHttpClient(UA, transport=httpx.MockTransport(handler), sleep=lambda _s: None) as h:
        ctx = RunContext(
            http=h, job="full", now=NOON_PKT, log=get_logger(), budget=CinemaBudget(cinema.id)
        )
        with pytest.raises(SchemaDriftError, match="answered 500"):
            ChaloAdapter().list_showtimes(ctx, cinema)


def test_seat_status_is_never_published() -> None:
    assert ChaloAdapter().fetch_seat_status(None, None, ShowRef("x")) is None  # type: ignore[arg-type]


def test_registry_builds_the_chalo_adapter() -> None:
    spec = registry.spec("chalo")
    assert spec.fetch_mode == "html"
    assert isinstance(registry.get_adapter("chalo"), ChaloAdapter)


def test_cinema_scans_only_public_listing_and_respects_robots() -> None:
    cinema = load_config().cinema(CINEMA_ID)
    assert (cinema.enabled, cinema.seats_allowed, cinema.robots_policy) == (True, True, "respect")
    assert cinema.seat_path == "/showtimes"


def test_cli_offline_dry_run(capsys: pytest.CaptureFixture[str]) -> None:
    code = main(
        ["run", "--job", "full", "--cinema", CINEMA_ID, "--dry-run", "--offline", str(FIXTURE)]
    )
    assert code == 0
    assert f"[ok] {CINEMA_ID}: 2 movies" in capsys.readouterr().out
