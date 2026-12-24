"""Group C: the schedules platform (The Arena, CineGold Plex). The payloads below copy the
shape of real answers captured on 2026-12-05 (titles and times as published)."""

from __future__ import annotations

import json
from datetime import UTC, date, datetime
from pathlib import Path
from urllib.parse import parse_qsl

import httpx
import pytest

from moviespk_scraper.adapters.schedules import parse_schedule
from moviespk_scraper.core.errors import RobotsDisallowedError, SchemaDriftError
from moviespk_scraper.core.http import ScraperHttpClient
from moviespk_scraper.core.offline import FixtureTransport, fixture_key

DAY = date(2026, 12, 5)
UA = "MoviesPKBot/1.0 (+https://example.test; test)"


def answer(status: str, html: str) -> str:
    return json.dumps({"status": status, "message": html})


ARENA = answer(
    "success",
    '<table class="showtimes-table"><thead><tr><th></th><th>Movie</th><th>Showtimes</th></tr>'
    '</thead><tbody><tr class="showtime-item"><td class="movie_img"><img src="/m/hexed.jpg" '
    'alt="Hexed"></td><td class="movie_description"><h3>Hexed- 3D English</h3></td>'
    '<td class="movie_times"><span>03:00 PM</span><span>05:00 PM</span></td></tr>'
    '<tr class="showtime-item"><td class="movie_img"><img src="/m/hg.jpg" '
    'alt="The Hunger Games: Sunrise On The Reaping"></td><td class="movie_description">'
    "<h3>The Hunger Games: Sunrise On The Reaping- 2D English</h3></td>"
    '<td class="movie_times"><span>07:00 PM</span><span>12:00 AM</span></td></tr></tbody></table>',
)


def arena_button(clock: str, title: str = "Click to Book Ticket") -> str:
    return (
        '<a class="showtime-btn" href="https://booking.thearena.com.pk/" target="_blank" '
        f'rel="noopener noreferrer" title="{title}">{clock}'
        '<small class="showtime-cta">Book Ticket &#8599;</small></a>'
    )


def arena_buttons(*buttons: str) -> str:
    """The Arena's layout since 2026-12-23: each time is a booking button."""
    return answer(
        "success",
        '<table class="showtimes-table"><thead><tr><th></th><th>Movie</th><th>Showtimes'
        '<div class="showtimes-subtext">Click any time below to book tickets</div></th></tr>'
        '</thead><tbody><tr class="showtime-item"><td class="movie_img">'
        '<img src="/m/avengers-doomsday.jpg" alt="Avengers: Doomsday"></td>'
        '<td class="movie_description"><h3>Avengers: Doomsday- 2D English</h3></td>'
        f'<td class="movie_times">{"".join(buttons)}<div class="movie-times-hint">'
        "Click any showtime above to reserve seats online</div></td></tr></tbody></table>",
    )


CINEGOLD = answer(
    "success",
    '<div class="row align-items-center movie-section"><div class="col-md-3 popup-title-main">'
    '<div class="show-popup-title"><p>Hexed <span class="watch-lang">3D English</span></p></div>'
    '</div><div class="col-md-9"><div class="show-popup-detail showtime-timings"><ul>'
    '<li><a href="http://cloud.erpb2b.net/x/login.aspx">02:45 pm</a></li>'
    '<li><a href="http://cloud.erpb2b.net/x/login.aspx">07:45 pm</a></li></ul></div></div></div>'
    '<div class="row align-items-center movie-section"><div class="col-md-3 popup-title-main">'
    '<div class="show-popup-title"><p>Inherit <span class="watch-lang">2D</span></p></div></div>'
    '<div class="col-md-9"><div class="show-popup-detail showtime-timings"><ul>'
    "<li><a>12:30 pm</a></li></ul></div></div></div>",
)


def test_arena_layout() -> None:
    shows = parse_schedule(ARENA, DAY, None, "arena")
    assert [(s.title, s.starts_at, s.format_text, s.language_text) for s in shows] == [
        ("Hexed", datetime(2026, 12, 5, 15, 0), "3D", "English"),
        ("Hexed", datetime(2026, 12, 5, 17, 0), "3D", "English"),
        ("The Hunger Games: Sunrise On The Reaping", datetime(2026, 12, 5, 19, 0), "2D", "English"),
        # "12:00 AM" under 5 Dec is the late-night show on 6 Dec
        ("The Hunger Games: Sunrise On The Reaping", datetime(2026, 12, 6, 0, 0), "2D", "English"),
    ]
    assert all(s.hall is None for s in shows)


def test_arena_booking_buttons() -> None:
    payload = arena_buttons(
        arena_button('<strong class="showtime-time">02:00 PM</strong>'),
        arena_button('<strong class="showtime-time">08:00 PM</strong>', "Sold Out"),
        arena_button('<strong class="showtime-time">02:00 AM</strong>'),
    )
    shows = parse_schedule(payload, DAY, None, "arena")
    assert [(s.title, s.starts_at, s.format_text, s.listing_status) for s in shows] == [
        ("Avengers: Doomsday", datetime(2026, 12, 5, 14, 0), "2D", None),
        ("Avengers: Doomsday", datetime(2026, 12, 5, 20, 0), "2D", "sold_out"),
        ("Avengers: Doomsday", datetime(2026, 12, 6, 2, 0), "2D", None),
    ]


def test_arena_button_without_a_time_is_drift() -> None:
    payload = arena_buttons(
        arena_button('<strong class="showtime-time">02:00 PM</strong>'), arena_button("")
    )
    with pytest.raises(SchemaDriftError, match="unreadable time"):
        parse_schedule(payload, DAY, None, "arena")


def test_cinegold_layout_with_lounge_as_hall() -> None:
    shows = parse_schedule(CINEGOLD, DAY, "Gold Lounge", "cinegold")
    assert [(s.title, s.starts_at, s.format_text, s.language_text, s.hall) for s in shows] == [
        ("Hexed", datetime(2026, 12, 5, 14, 45), "3D", "English", "Gold Lounge"),
        ("Hexed", datetime(2026, 12, 5, 19, 45), "3D", "English", "Gold Lounge"),
        ("Inherit", datetime(2026, 12, 5, 12, 30), "2D", None, "Gold Lounge"),
    ]


@pytest.mark.parametrize(
    "payload",
    [
        answer(
            "success",
            '<table class="showtimes-table"><tbody><tr><td colspan="3">No Schedule Available!'
            "</td></tr></tbody></table>",
        ),  # The Arena
        answer("warning", "<p>No Schedule Available!</p>"),  # CineGold Plex
    ],
)
def test_no_schedule_is_an_empty_day(payload: str) -> None:
    assert parse_schedule(payload, DAY, None, "x") == []


@pytest.mark.parametrize(
    ("payload", "reason"),
    [
        ("<html>maintenance</html>", "not JSON"),
        (json.dumps({"status": "success"}), "no status/message"),
        (answer("error", "<p>Something went wrong</p>"), "status 'error'"),
        (answer("warning", "<p>Try again later</p>"), "status 'warning'"),
        (answer("success", "<div class='new-layout'>Hexed 3PM</div>"), "neither known layout"),
        (
            answer(
                "success",
                '<table class="showtimes-table"><tr class="showtime-item"><td class="movie_img">'
                '<img alt="Hexed"></td><td class="movie_times"></td></tr></table>',
            ),
            "no title or no times",
        ),
        (
            answer(
                "success",
                '<div class="movie-section"><div class="show-popup-title"><p>Hexed</p></div>'
                '<div class="showtime-timings"><ul><li>15h00</li></ul></div></div>',
            ),
            "unreadable time",
        ),
    ],
)
def test_anything_unexpected_is_drift(payload: str, reason: str) -> None:
    with pytest.raises(SchemaDriftError, match=reason):
        parse_schedule(payload, DAY, None, "x")


# --- the shared client: POST under the same rules as GET ------------------------------


def test_post_form_sends_the_form_and_obeys_robots() -> None:
    seen: list[tuple[str, str, bytes]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append((request.method, request.url.path, request.content))
        if request.url.path == "/robots.txt":
            return httpx.Response(200, text="User-agent: *\nDisallow: /private\n")
        return httpx.Response(200, text=ARENA)

    with ScraperHttpClient(UA, transport=httpx.MockTransport(handler), sleep=lambda _s: None) as h:
        resp = h.post_form(
            "https://site.test/api/get_schedules", {"branchId": "1"}, min_delay_ms=1500
        )
        assert resp.status_code == 200
        with pytest.raises(RobotsDisallowedError):
            h.post_form("https://site.test/private/x", {"a": "1"}, min_delay_ms=1500)
    assert seen[0][1] == "/robots.txt"  # robots first, as for GET
    assert seen[1] == ("POST", "/api/get_schedules", b"branchId=1")
    assert all(path != "/private/x" for _, path, _ in seen)  # never sent


def test_offline_fixtures_match_post_by_form(tmp_path: Path) -> None:
    url = "https://site.test/api/get_schedules"
    (tmp_path / "a.json").write_text(ARENA, encoding="utf-8")
    (tmp_path / "b.json").write_text(answer("warning", "<p>No Schedule Available!</p>"), "utf-8")
    manifest = {
        "cinema_id": "x",
        "captured_at": "2026-12-05T10:00:00Z",
        "responses": [
            {
                "url": url,
                "status": 200,
                "method": "POST",
                "headers": {},
                "form": {"showDate": "2026-12-05", "branchId": "1"},
                "body": "a.json",
            },
            {
                "url": url,
                "status": 200,
                "method": "POST",
                "headers": {},
                "form": {"branchId": "1", "showDate": "2026-12-06"},
                "body": "b.json",
            },
        ],
    }
    (tmp_path / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
    assert fixture_key("POST", url, {"b": "2", "a": "1"}) == fixture_key(
        "POST", url, {"a": "1", "b": "2"}
    )
    with ScraperHttpClient(UA, transport=FixtureTransport(tmp_path), sleep=lambda _s: None) as h:
        day1 = h.post_form(url, {"branchId": "1", "showDate": "2026-12-05"}, min_delay_ms=1500)
        day2 = h.post_form(url, {"branchId": "1", "showDate": "2026-12-06"}, min_delay_ms=1500)
    assert "Hexed" in day1.text and "No Schedule" in day2.text


# --- captured fixtures (2026-12-05): output equals the snapshot ----------------------------

import os  # noqa: E402

from moviespk_scraper.adapters.base import RawShowtime, RunContext  # noqa: E402
from moviespk_scraper.adapters.schedules import (  # noqa: E402
    EMPTY_DAYS_STOP,
    FETCH_DAYS,
    SchedulesAdapter,
)
from moviespk_scraper.core.circuit_breaker import CinemaBudget  # noqa: E402
from moviespk_scraper.core.config import load_config  # noqa: E402
from moviespk_scraper.core.logging import get_logger  # noqa: E402
from moviespk_scraper.core.offline import captured_at  # noqa: E402

TESTS = Path(__file__).resolve().parents[1]
CAPTURED = "2026-12-05"
CINEMAS = {
    # cinema id → requests per run (7 days x lounges, the Arena has none)
    "arena-bahria-town-islamabad": 7,
    "arena-bahria-orchard-lahore": 7,
    "arena-bahria-town-tower-karachi": 7,
    "cinegold-bahria-town-islamabad": 14,
    "cinegold-bahria-town-lahore": 14,
    "cinegold-bahria-town-karachi": 21,
}


@pytest.mark.parametrize("cinema_id", list(CINEMAS))
def test_fixture_output_equals_snapshot(cinema_id: str) -> None:
    fixture = TESTS / "fixtures" / cinema_id / CAPTURED
    now = captured_at(fixture)
    assert now is not None
    cinema = load_config().cinema(cinema_id).model_copy(update={"enabled": True})
    transport = FixtureTransport(fixture)
    with ScraperHttpClient(UA, transport=transport, sleep=lambda _s: None) as http:
        ctx = RunContext(
            http=http, job="full", now=now, log=get_logger(), budget=CinemaBudget(cinema_id)
        )
        adapter = SchedulesAdapter(fetch_days=7)  # the fixtures hold 7 days of answers
        shows = adapter.list_showtimes(ctx, cinema)
        movies = adapter.list_movies(ctx, cinema)
    posts = [u for u in transport.requested if u.endswith("/api/get_schedules")]
    assert len(posts) == CINEMAS[cinema_id]  # one request per day (and lounge), no more
    actual = {
        "movies": [{"title": m.title, "languages": list(m.languages)} for m in movies],
        "showtimes": [
            {
                "movie_title": s.movie_title,
                "starts_at": s.starts_at.isoformat(),
                "hall": s.hall,
                "format_text": s.format_text,
                "language_text": s.language_text,
                "booking_url": s.booking_url,
            }
            for s in shows
        ],
    }
    path = TESTS / "snapshots" / "schedules" / f"{cinema_id}.json"
    if os.environ.get("UPDATE_SNAPSHOTS") == "1":
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes((json.dumps(actual, indent=2, ensure_ascii=False) + "\n").encode())
    assert actual == json.loads(path.read_text(encoding="utf-8"))


def _run_against(shows_on: set[str], days: int = 14) -> tuple[list[str], list[RawShowtime]]:
    """Run the adapter against a site with shows on the given dates; return the dates asked
    for and the showtimes listed."""
    asked: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/robots.txt":
            return httpx.Response(404)
        day = dict(parse_qsl(request.content.decode()))["showDate"]
        asked.append(day)
        empty = answer("success", "No Schedule Available!")
        return httpx.Response(200, text=ARENA if day in shows_on else empty)

    cinema = load_config().cinema("arena-bahria-town-islamabad")
    now = datetime(2026, 12, 16, 7, 0, tzinfo=UTC)  # 12:00 PKT
    with ScraperHttpClient(UA, transport=httpx.MockTransport(handler), sleep=lambda _s: None) as h:
        ctx = RunContext(
            http=h, job="full", now=now, log=get_logger(), budget=CinemaBudget(cinema.id)
        )
        shows = SchedulesAdapter().list_showtimes(ctx, cinema, days=days)
    return asked, shows


def dec(day: int) -> str:
    return f"2026-12-{day:02d}"


def test_fetching_stops_after_three_empty_days() -> None:
    """The Arena on 2026-12-16 published 16-24 Dec: 25, 26 and 27 are asked, then no more."""
    asked, shows = _run_against({dec(d) for d in range(16, 25)})
    assert EMPTY_DAYS_STOP == 3
    assert asked == [dec(d) for d in range(16, 28)]
    assert max(s.starts_at.date() for s in shows) >= date(2026, 12, 24)


def test_a_gap_shorter_than_the_stop_is_crossed() -> None:
    asked, shows = _run_against({dec(16), dec(17), dec(20)})  # 18 and 19 empty
    assert asked == [dec(d) for d in range(16, 24)]  # 21, 22, 23 empty: stop
    assert any(s.starts_at.date() == date(2026, 12, 20) for s in shows)


def test_at_most_the_run_range_is_fetched_and_listed() -> None:
    asked, shows = _run_against({dec(d) for d in range(16, 32)}, days=7)
    assert len(asked) == FETCH_DAYS == 15  # today to today + 14
    assert max(s.starts_at.date() for s in shows) <= date(2026, 12, 23)  # today + 7
