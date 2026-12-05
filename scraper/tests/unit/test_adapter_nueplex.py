"""Group D: Nueplex (Karachi). The payloads below copy the shape of real answers captured on
2026-12-05 (titles, halls and times as published)."""

from __future__ import annotations

import json
import os
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime
from pathlib import Path
from typing import ClassVar

import httpx
import pytest

from moviespk_scraper.adapters.base import RunContext
from moviespk_scraper.adapters.nueplex import (
    NueplexAdapter,
    parse_dates,
    parse_halls,
    parse_showtimes,
)
from moviespk_scraper.core.circuit_breaker import CinemaBudget
from moviespk_scraper.core.config import load_config
from moviespk_scraper.core.errors import SchemaDriftError
from moviespk_scraper.core.http import ScraperHttpClient
from moviespk_scraper.core.logging import get_logger
from moviespk_scraper.core.offline import FixtureTransport, captured_at

DAY = date(2026, 12, 6)
UA = "MoviesPKBot/1.0 (+https://example.test; test)"
HALLS = frozenset({"Cinema 3", "Cinema 4", "Royal Cinema"})


def show(n: str, time: str, title: str, *labels: str) -> str:
    spans = "".join(f'<span class="round alert label bg_blue">{x}</span>' for x in labels)
    return (
        '<li class="show-time-li"><div class="movie-shedule">'
        f'<span class="round alert label bg_grey num_show"> {n} Show </span>'
        f'<span class="time"> {time}<span class="ast text-danger"></span></span>'
        f'<h4 class="eq-height"><a href="javascript:;"> {title}</a></h4>{spans}</div></li>'
    )


def hall(name: str, *shows: str) -> str:
    return (
        f'<div class="small-12 left"><div class="cinema-heading"><h5>{name}</h5></div></div>'
        f'<div class="small-12"><ul class="mb-screen">{"".join(shows)}</ul></div>'
    )


def page(*halls: str) -> str:
    return f'<div id="show" class="schedule"><div class="row">{"".join(halls)}</div></div>'


DAY_PAGE = page(
    hall(
        "Cinema 4",
        show(
            "1st", "12:10 PM", "The Hunger Games: Sunrise on the Reaping", "Universal", "Digital 2D"
        ),
        show("2nd", "10:05 PM", "Violent Night 2", "Parental Guidance", "Digital 2D"),
        show(
            "3rd",
            "12:20 AM*",
            "The Surrender",
            "Adults Only",
            "*Mon 7th December 2026",
            "Digital 2D",
        ),
    ),
    hall(
        "Royal Cinema", show("1st", "11:55 PM", "Belkis (Urdu Dubbed)", "Adults Only", "Digital 3D")
    ),
)


def test_showtimes_layout() -> None:
    shows = parse_showtimes(DAY_PAGE, DAY, HALLS, "dha")
    assert [(s.title, s.starts_at, s.hall, s.format_text, s.rating) for s in shows] == [
        (
            "The Hunger Games: Sunrise on the Reaping",
            datetime(2026, 12, 6, 12, 10),
            "Cinema 4",
            "2D",
            "Universal",
        ),
        ("Violent Night 2", datetime(2026, 12, 6, 22, 5), "Cinema 4", "2D", "Parental Guidance"),
        # "12:20 AM*" under 6 Dec, labelled "*Mon 7th December 2026": the site's own date
        ("The Surrender", datetime(2026, 12, 7, 0, 20), "Cinema 4", "2D", "Adults Only"),
        (
            "Belkis (Urdu Dubbed)",
            datetime(2026, 12, 6, 23, 55),
            "Royal Cinema",
            "3D",
            "Adults Only",
        ),
    ]


def test_unlabelled_late_show_is_the_next_day() -> None:
    shows = parse_showtimes(
        page(hall("Cinema 3", show("1st", "01:00 AM", "Hexed"))), DAY, HALLS, "x"
    )
    assert shows[0].starts_at == datetime(2026, 12, 7, 1, 0)


def test_empty_day() -> None:
    assert parse_showtimes(page(), DAY, HALLS, "x") == []


def test_halls_and_dates() -> None:
    branch = json.dumps(
        {
            "movieCinema": [
                {"cinemaId": "5", "cinema": "Cinema 3"},
                {"cinemaId": "7", "cinema": "Royal Cinema"},
            ]
        }
    )
    assert parse_halls(branch, "x") == {"Cinema 3", "Royal Cinema"}
    home = (
        '<select name="date" id="dateShowTime"><option value="2026-Dec-06"> 06-Dec-2026 </option>'
        '<option value="2026-Dec-05"> 05-Dec-2026 </option>'
        '<option value="2026-Dec-18"> 18-Dec-2026 </option></select>'
    )
    assert parse_dates(home, "x") == [date(2026, 12, 5), date(2026, 12, 6), date(2026, 12, 18)]


@pytest.mark.parametrize(
    ("call", "reason"),
    [
        (lambda: parse_halls("<html>error</html>", "x"), "not JSON"),
        (lambda: parse_halls(json.dumps({"movieCinema": []}), "x"), "no halls"),
        (
            # the homepage as a visitor sees it before choosing a branch
            lambda: parse_dates(
                '<select id="dateShowTime"><option>Select Date</option></select>', "x"
            ),
            "lists no dates",
        ),
        (lambda: parse_showtimes("<div>maintenance</div>", DAY, HALLS, "x"), "no div#show"),
        (
            # Askari IV's hall under DHA: the session was mixed up, never published
            lambda: parse_showtimes(
                page(hall("Cinema 10", show("1st", "02:45 PM", "Hexed"))), DAY, HALLS, "x"
            ),
            "not one of this branch's",
        ),
        (
            lambda: parse_showtimes(page(show("1st", "02:45 PM", "Hexed")), DAY, HALLS, "x"),
            "before any hall heading",
        ),
        (
            lambda: parse_showtimes(
                page(hall("Cinema 3", show("1st", "", "Hexed"))), DAY, HALLS, "x"
            ),
            "no title or no time",
        ),
        (
            lambda: parse_showtimes(
                page(hall("Cinema 3", show("1st", "15h00", "Hexed"))), DAY, HALLS, "x"
            ),
            "unreadable time",
        ),
        (
            lambda: parse_showtimes(
                page(
                    hall("Cinema 3", show("1st", "12:20 AM*", "Hexed", "*Fri 11th December 2026"))
                ),
                DAY,
                HALLS,
                "x",
            ),
            "is dated 2026-12-11",
        ),
    ],
)
def test_anything_unexpected_is_drift(call, reason: str) -> None:  # type: ignore[no-untyped-def]
    with pytest.raises(SchemaDriftError, match=reason):
        call()


# --- one session per cinema, also when cinemas run in parallel ---------------------------


class FakeNueplex:
    """A server that, like the real one, remembers each session's branch."""

    HALLS: ClassVar[dict[str, str]] = {"1": "Royal Cinema", "2": "Cinema 10"}

    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.sessions: dict[str, str | None] = {}
        self.sent: list[tuple[str, str | None]] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        if request.url.path == "/robots.txt":
            return httpx.Response(404)
        cookie = request.headers.get("cookie")
        with self.lock:
            self.sent.append((request.url.path, cookie))
            headers = {}
            sid = cookie.split("=", 1)[1] if cookie else None
            if sid not in self.sessions:
                sid = f"s{len(self.sessions) + 1}"
                self.sessions[sid] = None
                headers["set-cookie"] = f"PHPSESSID={sid}; path=/; HttpOnly"
            if request.url.path == "/branch":
                self.sessions[sid] = request.content.decode().split("=", 1)[1]
            branch = self.sessions[sid]
        time.sleep(0.01)  # let the other cinema's requests interleave
        if request.url.path == "/branch":
            halls = [{"cinemaId": "1", "cinema": self.HALLS[branch or ""]}]
            return httpx.Response(200, headers=headers, json={"movieCinema": halls})
        if request.url.path == "/":
            dates = '<option value="2026-Dec-06">x</option>' if branch else ""
            return httpx.Response(
                200,
                headers={**headers, "etag": '"same-for-everyone"'},
                text=f'<select id="dateShowTime"><option>Select Date</option>{dates}</select>',
            )
        name = self.HALLS.get(branch or "", "none")
        return httpx.Response(
            200, headers=headers, text=page(hall(name, show("1st", "09:00 PM", "Hexed")))
        )


def test_parallel_cinemas_keep_their_own_sessions() -> None:
    server = FakeNueplex()
    config = load_config()
    now = datetime.fromisoformat("2026-12-06T05:00:00+00:00")
    ids = ["nueplex-dha-karachi", "nueplex-askari-iv-karachi"] * 3
    with ScraperHttpClient(
        UA, transport=httpx.MockTransport(server), sleep=lambda _s: None
    ) as http:

        def run(cinema_id: str) -> set[str | None]:
            cinema = config.cinema(cinema_id).model_copy(update={"enabled": True})
            ctx = RunContext(
                http=http, job="full", now=now, log=get_logger(), budget=CinemaBudget(cinema_id)
            )
            return {s.hall for s in NueplexAdapter().list_showtimes(ctx, cinema)}

        with ThreadPoolExecutor(max_workers=3) as pool:  # as runner.MAX_PARALLEL_CINEMAS
            halls = list(pool.map(run, ids))
        assert not list(http._client.cookies.jar)  # the shared client kept no nueplex cookie
    assert halls == [{"Royal Cinema"}, {"Cinema 10"}] * 3  # each got its own branch
    first = [c for path, c in server.sent if path == "/branch"]
    assert first == [None] * 6  # every cinema starts as a new visitor


def test_session_cookie_never_follows_a_redirect_to_another_host() -> None:
    seen: list[tuple[str, str | None]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append((request.url.host, request.headers.get("cookie")))
        if request.url.path == "/robots.txt":
            return httpx.Response(404)
        if request.url.host == "nueplex.test":
            return httpx.Response(302, headers={"location": "https://elsewhere.test/x"})
        return httpx.Response(200, text="ok")

    with ScraperHttpClient(UA, transport=httpx.MockTransport(handler), sleep=lambda _s: None) as h:
        h.get("https://nueplex.test/", headers={"Cookie": "PHPSESSID=s1"}, min_delay_ms=1500)
    assert ("nueplex.test", "PHPSESSID=s1") in seen
    assert ("elsewhere.test", None) in seen
    assert all(c is None for host, c in seen if host == "elsewhere.test")


def test_branch_answer_without_a_session_is_drift() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/robots.txt":
            return httpx.Response(404)
        return httpx.Response(200, json={"movieCinema": [{"cinemaId": "1", "cinema": "Cinema 3"}]})

    cinema = load_config().cinema("nueplex-dha-karachi").model_copy(update={"enabled": True})
    now = datetime.fromisoformat("2026-12-06T05:00:00+00:00")
    with ScraperHttpClient(UA, transport=httpx.MockTransport(handler), sleep=lambda _s: None) as h:
        ctx = RunContext(http=h, job="full", now=now, log=get_logger(), budget=CinemaBudget("x"))
        with pytest.raises(SchemaDriftError, match="opened no session"):
            NueplexAdapter().list_showtimes(ctx, cinema)


# --- captured fixtures (2026-12-05): output equals the snapshot ----------------------------

TESTS = Path(__file__).resolve().parents[1]
CAPTURED = "2026-12-05"
CINEMAS = ["nueplex-dha-karachi", "nueplex-askari-iv-karachi"]


@pytest.mark.parametrize("cinema_id", CINEMAS)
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
        adapter = NueplexAdapter()
        shows = adapter.list_showtimes(ctx, cinema)
        movies = adapter.list_movies(ctx, cinema)
    site = [u for u in transport.requested if not u.endswith("/robots.txt")]
    # branch, homepage, then one request per listed date in the 7-day window (5 and 6 Dec)
    assert len(site) == 4
    actual = {
        "movies": [{"title": m.title, "rating": m.rating} for m in movies],
        "showtimes": [
            {
                "movie_title": s.movie_title,
                "starts_at": s.starts_at.isoformat(),
                "hall": s.hall,
                "format_text": s.format_text,
                "booking_url": s.booking_url,
            }
            for s in shows
        ],
    }
    path = TESTS / "snapshots" / "nueplex" / f"{cinema_id}.json"
    if os.environ.get("UPDATE_SNAPSHOTS") == "1":
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes((json.dumps(actual, indent=2, ensure_ascii=False) + "\n").encode())
    assert actual == json.loads(path.read_text(encoding="utf-8"))
