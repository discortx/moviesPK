"""Coming soon (design.md M34): the chains' lists, the merge and the cautious TMDB match.
The pages in ``fixtures/upcoming`` are the real ones of 2027-01-01, cut to the list."""

from __future__ import annotations

from collections.abc import Callable
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

import httpx
import pytest

from moviespk_scraper.adapters import registry
from moviespk_scraper.adapters.base import RawMovie, RawUpcoming, RunContext
from moviespk_scraper.core.circuit_breaker import CinemaBudget
from moviespk_scraper.core.config import CinemaConfig, ConfigError, load_config
from moviespk_scraper.core.errors import SchemaDriftError
from moviespk_scraper.core.excalibur import _GET
from moviespk_scraper.core.http import ScraperHttpClient
from moviespk_scraper.core.logging import get_logger
from moviespk_scraper.pipeline.match import Matcher, MatchResult, upcoming_rank
from moviespk_scraper.pipeline.normalize import normalize_movie
from moviespk_scraper.pipeline.upcoming import merge, run_upcoming
from moviespk_scraper.runner import Services, report_upcoming, run_job
from moviespk_scraper.services.alerts import Alert
from moviespk_scraper.services.tmdb import TmdbCandidate, TmdbError, TmdbMovie

PAGES = Path(__file__).resolve().parents[1] / "fixtures" / "upcoming" / "2027-01-01"
NOW = datetime(2027, 1, 1, 12, tzinfo=UTC)
TODAY = date(2027, 1, 1)
CHAINS = {
    "cinepax": ("cinepax-packages-mall", "cinepax-upcoming.json"),
    "universal": ("universal-emporium-mall-lahore", "vista-coming-soon.html"),
    "nueplex": ("nueplex-dha-karachi", "nueplex-home.html"),
}


def site(body: str, status: int = 200) -> Callable[[httpx.Request], httpx.Response]:
    def answer(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/robots.txt":
            return httpx.Response(404)
        if request.url.path == "/branch":
            return httpx.Response(200, json={}, headers={"set-cookie": "PHPSESSID=abc; path=/"})
        if request.url.host == "nueplex.com":
            assert request.headers["cookie"] == "PHPSESSID=abc"
        return httpx.Response(status, text=body)

    return answer


def client(handler: Callable[[httpx.Request], httpx.Response]) -> ScraperHttpClient:
    return ScraperHttpClient(
        "MoviesPKBot/1.0 (+test)",
        transport=httpx.MockTransport(handler),
        sleep=lambda _s: None,
    )


def listed(chain: str, body: str | None = None, status: int = 200) -> list[RawUpcoming]:
    cinema_id, page = CHAINS[chain]
    cinema = load_config().cinema(cinema_id)
    text = (PAGES / page).read_text(encoding="utf-8") if body is None else body
    with client(site(text, status)) as http:
        budget = CinemaBudget(cinema_id, clock=lambda: 0.0)
        ctx = RunContext(http=http, job="full", now=NOW, log=get_logger(), budget=budget)
        return registry.get_adapter(cinema.adapter).list_upcoming(ctx, cinema)  # type: ignore[attr-defined]


@pytest.mark.parametrize(("chain", "count"), [("cinepax", 13), ("universal", 13), ("nueplex", 34)])
def test_reads_each_real_list(chain: str, count: int) -> None:
    found = {(u.movie.title, u.release_date) for u in listed(chain)}
    assert len(found) == count
    assert ("Bunker", date(2027, 1, 22 if chain == "nueplex" else 15)) in found


def test_nueplex_details_and_undated_movie() -> None:
    found = {u.movie.title: u.movie for u in listed("nueplex")}
    assert "Not Alone" not in found  # the site gives no date for it
    assert found["Bunker"].genres == ("Drama, Thriller",)
    assert found["Ice Age: Boiling Point (Urdu dubbed)"].languages == ("Urdu Dubbed",)
    assert (found["Bunker"].synopsis or "").endswith("…")


@pytest.mark.parametrize("chain", list(CHAINS))
def test_a_changed_page_is_drift(chain: str) -> None:
    for body, status in (("<html><body>new site</body></html>", 200), ("", 404)):
        with pytest.raises(SchemaDriftError):
            listed(chain, body, status)


def test_a_list_without_one_readable_date_is_drift() -> None:
    page = (PAGES / "vista-coming-soon.html").read_text(encoding="utf-8")
    with pytest.raises(SchemaDriftError, match="without a date"):
        listed("universal", page.replace("2027", "MMXXVII"))
    page = (PAGES / "cinepax-upcoming.json").read_text(encoding="utf-8")
    with pytest.raises(SchemaDriftError, match="without a release date"):
        listed("cinepax", page.replace('"releaseDate"', '"opening"'))
    assert listed("cinepax", "[]") == []


def test_merge_joins_dubs_and_drops_impossible_dates() -> None:
    def raw(title: str, day: date, *languages: str) -> RawUpcoming:
        return RawUpcoming(RawMovie(title=title, languages=languages, release_date=day), day)

    merged = merge(
        [
            raw("Ice Age: Boiling Point", date(2027, 2, 12), "English"),
            raw("Ice Age: Boiling Point (Urdu dubbed)", date(2027, 2, 5), "Urdu Dubbed"),
            raw("Saraab (Pakistani)", TODAY, "Urdu"),
            raw("Last Week", date(2026, 12, 25)),
            raw("Typing Mistake", date(2072, 1, 8)),
        ],
        TODAY,
    )
    assert [(m.movie.title, m.release_date, m.movie.languages) for m in merged] == [
        ("Ice Age: Boiling Point", date(2027, 2, 5), ("en", "ur")),
        ("Saraab", TODAY, ("ur",)),
    ]
    assert merged[0].movie.year is None  # every chain then makes the same local key


# --- the TMDB match -----------------------------------------------------------------------


def candidate(tmdb_id: int, title: str, released: date | None) -> TmdbCandidate:
    return TmdbCandidate(tmdb_id=tmdb_id, title=title, original_title=None, release_date=released)


class FakeTmdb:
    def __init__(self, *candidates: TmdbCandidate, fail: bool = False) -> None:
        self.candidates, self.fail, self.searches = candidates, fail, 0

    def search_movie(self, query: str, year: int | None = None) -> list[TmdbCandidate]:
        self.searches += 1
        if self.fail:
            raise TmdbError("down")
        return [
            c
            for c in self.candidates
            if year is None or (c.release_date is not None and c.release_date.year == year)
        ]

    def movie_details(self, tmdb_id: int) -> TmdbMovie:
        c = next(c for c in self.candidates if c.tmdb_id == tmdb_id)
        return TmdbMovie(
            tmdb_id=tmdb_id,
            title=c.title,
            original_title=None,
            overview=None,
            runtime_min=None,
            genres=(),
            release_date=c.release_date,
            poster_path="/p.jpg",
            backdrop_path=None,
        )


def match(title: str, announced: date, *candidates: TmdbCandidate) -> MatchResult:
    movie = normalize_movie(RawMovie(title=title))
    return Matcher(FakeTmdb(*candidates)).match_upcoming(movie, announced)  # type: ignore[arg-type]


def test_takes_the_film_of_that_name_released_about_then() -> None:
    found = match(
        "Bunker",
        date(2027, 1, 15),
        candidate(1, "Bunker", date(2011, 5, 1)),
        candidate(2, "Bunker", date(2026, 9, 5)),
        candidate(3, "Bunker Hill", date(2027, 1, 10)),
    )
    assert (found.status, found.tmdb_id, found.new_alias_source) == ("matched", 2, "auto")


@pytest.mark.parametrize(
    "other",
    [
        candidate(1, "Bunker", date(2011, 5, 1)),  # an older film of the same name
        candidate(1, "Bunker", date(2028, 1, 1)),
        candidate(1, "Bunker Heist", date(2026, 9, 1)),  # another film, months away
        candidate(1, "Bunker Heist", None),
        candidate(1, "Something Else", date(2027, 1, 15)),
    ],
)
def test_a_doubtful_match_is_no_match(other: TmdbCandidate) -> None:
    found = match("Bunker", date(2027, 1, 15), other)
    assert (found.status, found.tmdb_id, found.new_alias_source) == ("unmatched", None, None)


def test_a_film_without_a_tmdb_date_matches_by_its_exact_name() -> None:
    movie = normalize_movie(RawMovie(title="Saraab (Pakistani)"))
    assert upcoming_rank(movie, candidate(1, "Saraab", None), TODAY) is not None


def test_tmdb_down_is_unmatched_and_asked_again() -> None:
    tmdb = FakeTmdb(fail=True)
    matcher = Matcher(tmdb)  # type: ignore[arg-type]
    movie = normalize_movie(RawMovie(title="Bunker"))
    for n in (1, 2):
        found = matcher.match_upcoming(movie, TODAY)
        assert found.status == "unmatched" and found.tmdb_failed and tmdb.searches == n


# --- the step -----------------------------------------------------------------------------


def chain_cinemas() -> list[CinemaConfig]:
    return [load_config().cinema(cinema_id) for cinema_id, _ in CHAINS.values()]


def test_one_chain_failing_does_not_stop_the_others() -> None:
    def sites(request: httpx.Request) -> httpx.Response:
        if request.url.host == "universalcinemas.com":
            return httpx.Response(200, text="<html></html>")
        page = "nueplex-home.html" if request.url.host == "nueplex.com" else CHAINS["cinepax"][1]
        return site((PAGES / page).read_text(encoding="utf-8"))(request)

    with client(sites) as http:
        results = run_upcoming(
            http,
            chain_cinemas(),
            matcher=Matcher(None),
            db=None,
            images=None,
            now=NOW,
            clock=lambda: 0.0,
            log=get_logger(),
        )
    assert [(r.chain, r.error_type) for r in results] == [
        ("cinepax", None),
        ("universal", "SchemaDriftError"),
        ("nueplex", None),
    ]
    assert len(results[0].movies) == 12  # Whispers of Sindhura is listed once per language

    raised: list[Alert] = []
    resolved: list[str] = []

    class Recorder:
        def raise_alert(self, alert: Alert, now: datetime) -> None:
            raised.append(alert)

        def resolve(self, cinema_id: str, now: datetime, types: Any = ()) -> None:
            resolved.append(cinema_id)

    report_upcoming(Recorder(), results, NOW)  # type: ignore[arg-type]
    assert [a.title for a in raised] == ["[alert] coming-soon-universal: upcoming"]
    assert resolved == ["coming-soon-cinepax", "coming-soon-nueplex"]


def test_a_failed_list_never_fails_the_job(monkeypatch: pytest.MonkeyPatch) -> None:
    from moviespk_scraper import runner

    def ok(ctx: RunContext, cinema: CinemaConfig, services: Services) -> runner.CinemaResult:
        return runner.CinemaResult(cinema.id, "ok")

    monkeypatch.setitem(runner.JOB_STEPS, "full", ok)
    with client(site("", 404)) as http:
        report = run_job(http, "full", chain_cinemas(), dry_run=True, clock=lambda: 0.0, now=NOW)
    assert [u.error_type for u in report.upcoming] == ["SchemaDriftError"] * 3
    assert report.exit_code == 0


# --- configuration -------------------------------------------------------------------------


def test_one_cinema_per_chain_asks_and_the_engine_may_fetch_it() -> None:
    asking = [c for c in load_config().cinemas if c.upcoming_path is not None]
    assert sorted(c.chain for c in asking) == ["cinepax", "cue", "nueplex", "universal"]
    assert all(c.enabled for c in asking)
    for c in asking:
        assert _GET.fullmatch(f"{c.base_url.rstrip('/')}{c.upcoming_path}")
    assert not _GET.fullmatch("https://web.cinepax.com/api/upcoming?x=1")
    assert not _GET.fullmatch("https://web.cinepax.com/api/movies")


def test_config_refuses_two_per_chain_and_a_path_without_evidence(tmp_path: Path) -> None:
    from moviespk_scraper.core.config import CONFIG_DIR

    for name in ("cities.yml", "aliases.yml", "cinemas.yml"):
        (tmp_path / name).write_text((CONFIG_DIR / name).read_text("utf-8"), encoding="utf-8")
    cinemas = tmp_path / "cinemas.yml"
    text = cinemas.read_text("utf-8")
    line = "- id: nueplex-askari-iv-karachi\n"
    cinemas.write_text(text.replace(line, line + "  upcoming_path: /\n"), encoding="utf-8")
    with pytest.raises(ConfigError, match="more than one 'nueplex'"):
        load_config(tmp_path)
    cinemas.write_text(
        text.replace("upcoming_path: /api/upcoming", "upcoming_path: /api/other"), encoding="utf-8"
    )
    with pytest.raises(ConfigError, match="requires an evidence endpoint"):
        load_config(tmp_path)
