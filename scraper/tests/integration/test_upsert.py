"""P1-10 integration: cinema sync and upsert against MongoDB (CI: mongo:7 service).

The fixture pipeline: Cinepax fixtures → adapter → normalize → validate → match (offline,
one manual alias to a TMDB id) → upsert. Real indexes come from scripts/create_indexes.js.
"""

from __future__ import annotations

import dataclasses
import hashlib
import json
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest

from moviespk_scraper.adapters.base import RunContext
from moviespk_scraper.adapters.registry import get_adapter
from moviespk_scraper.core.circuit_breaker import CinemaBudget
from moviespk_scraper.core.config import CinemaConfig, load_config
from moviespk_scraper.core.http import ScraperHttpClient
from moviespk_scraper.core.logging import get_logger
from moviespk_scraper.core.offline import FixtureTransport, captured_at
from moviespk_scraper.db import repositories as repo
from moviespk_scraper.db.client import DB
from moviespk_scraper.pipeline.ids import showtime_id
from moviespk_scraper.pipeline.match import (
    Alias,
    AliasTable,
    Matcher,
    MatchResult,
    refresh_schedule,
)
from moviespk_scraper.pipeline.normalize import (
    NormalizedMovie,
    NormalizedShowtime,
    normalize_movie,
    normalize_showtime,
)
from moviespk_scraper.pipeline.sync_cinemas import sync_cinemas
from moviespk_scraper.pipeline.upsert import upsert_cinema
from moviespk_scraper.pipeline.validate import validate
from moviespk_scraper.services.tmdb import TmdbMovie

pytestmark = pytest.mark.integration

ROOT = Path(__file__).resolve().parents[3]
FIXTURES = ROOT / "scraper" / "tests" / "fixtures"
#: Capture date per chain: Cinepax 2026-11-25, Vista (Universal, CineStar) 2026-11-28.
CAPTURES = {"cinepax": "2026-11-25", "vista": "2026-11-28"}
#: One film matched through a manual alias, so tmdbId-based ids are exercised.
ALIASES = AliasTable(manual=[Alias("resident evil", "manual", tmdb_id=1196970)])

Rows = tuple[CinemaConfig, list[NormalizedMovie], list[NormalizedShowtime], dict[str, MatchResult]]


def rows(cinema_id: str, *, seats_allowed: bool = False) -> tuple[Rows, datetime]:
    # Select the seat policy before parsing, since disabled listings omit counts.
    cinema = load_config().cinema(cinema_id).model_copy(update={"seats_allowed": seats_allowed})
    fixture = FIXTURES / cinema_id / CAPTURES[cinema.adapter]
    now = captured_at(fixture)
    assert now is not None
    with ScraperHttpClient("t", transport=FixtureTransport(fixture), sleep=lambda _s: None) as http:
        ctx = RunContext(
            http=http, job="full", now=now, log=get_logger(), budget=CinemaBudget(cinema_id)
        )
        adapter = get_adapter(cinema.adapter)
        movies = adapter.list_movies(ctx, cinema)
        shows = adapter.list_showtimes(ctx, cinema)
    checked = validate(
        [normalize_movie(m) for m in movies], [normalize_showtime(s) for s in shows], now=now
    )
    matcher = Matcher(None, ALIASES)
    matches = {m.title_key: matcher.match(m, cinema_id) for m in checked.movies}
    return (cinema, checked.movies, checked.showtimes, matches), now


def run_pipeline(db: DB, cinema_ids: list[str]) -> None:
    config = load_config()
    for cinema_id in cinema_ids:
        (cinema, movies, shows, matches), now = rows(cinema_id)
        sync_cinemas(db, config.cinemas, now)
        upsert_cinema(db, cinema, movies, shows, matches, now)


def snapshot(db: DB) -> str:
    out: dict[str, Any] = {}
    for name in ("cinemas", "movies", "showtimes", "movie_aliases"):
        docs = [
            {k: v for k, v in d.items() if k != "updatedAt"}
            for d in db[name].find({}).sort("_id", 1)
        ]
        out[name] = docs
    return hashlib.sha256(json.dumps(out, default=str, sort_keys=True).encode()).hexdigest()


CINEPAX = ["cinepax-packages-mall", "cinepax-world-trade-center", "cinepax-ocean-mall"]
VISTA = ["universal-emporium-mall-lahore", "cinestar-township-lahore"]


# --- acceptance -------------------------------------------------------------------------


def test_running_the_fixture_pipeline_twice_is_identical(db: DB) -> None:
    run_pipeline(db, CINEPAX)
    first = snapshot(db)
    run_pipeline(db, CINEPAX)
    assert snapshot(db) == first
    assert db.showtimes.count_documents({}) == 19 + 12 + 33
    # Every cinema in cinemas.yml is synced (the count grows as cinemas are added).
    assert db.cinemas.count_documents({}) == len(load_config().cinemas)


def test_vista_fixture_pipeline_is_idempotent(db: DB) -> None:
    """First run of the Vista chain (P2-01): Universal and CineStar."""
    run_pipeline(db, VISTA)
    first = snapshot(db)
    run_pipeline(db, VISTA)
    assert snapshot(db) == first
    assert db.showtimes.count_documents({"cinemaId": VISTA[0]}) == 97
    assert db.showtimes.count_documents({"cinemaId": VISTA[1]}) == 20
    late = db.showtimes.find_one(
        {
            "cinemaId": VISTA[0],
            "movie.title": "Sanjog",
            "startsAt": datetime(2026, 11, 28, 19, 0, tzinfo=UTC),
        }
    )
    assert late is not None  # 2026-11-29 00:00 PKT, listed under the 28 Nov heading
    assert late["bookingUrl"].startswith("https://universalcinemas.com/Ticketing/")


def test_recreated_movie_with_same_tmdb_id_keeps_showtime_ids(db: DB) -> None:
    run_pipeline(db, ["cinepax-ocean-mall"])
    movie = db.movies.find_one({"tmdbId": 1196970})
    assert movie is not None and movie["matchStatus"] == "matched"
    ids_before = sorted(d["_id"] for d in db.showtimes.find({"movieId": movie["_id"]}))
    assert ids_before

    db.movies.delete_one({"_id": movie["_id"]})  # the movie is re-created next run
    run_pipeline(db, ["cinepax-ocean-mall"])
    recreated = db.movies.find_one({"tmdbId": 1196970})
    assert recreated is not None and recreated["_id"] != movie["_id"]
    ids_after = sorted(d["_id"] for d in db.showtimes.find({"movieId": recreated["_id"]}))
    assert ids_after == ids_before


def test_hall_missing_and_blank_are_stored_once_without_hall(db: DB) -> None:
    (cinema, movies, shows, matches), now = rows("cinepax-packages-mall")
    show = shows[0]
    for hall in ("", "  "):
        blank = dataclasses.replace(show, hall=hall.strip())
        upsert_cinema(db, cinema, movies, [blank], matches, now)
    docs = list(db.showtimes.find({"startsAt": show.starts_at, "cinemaId": cinema.id}))
    assert len(docs) == 1
    assert "hall" not in docs[0]


# --- documents --------------------------------------------------------------------------


def test_documents_have_the_planned_shape(db: DB) -> None:
    run_pipeline(db, ["cinepax-ocean-mall"])
    cinema = db.cinemas.find_one({"_id": "cinepax-ocean-mall"})
    assert cinema is not None
    assert cinema["location"] == {
        "type": "Point",
        "coordinates": [67.03598697114558, 24.82401989059472],
    }
    # YAML wins: the stored flag follows cinemas.yml, whatever it currently says.
    assert cinema["enabled"] is load_config().cinema("cinepax-ocean-mall").enabled
    assert cinema["health"] == {"status": "unknown"}
    assert "phone" not in cinema

    show = db.showtimes.find_one({"cinemaId": "cinepax-ocean-mall", "hall": "GOLD-1"})
    assert show is not None
    movie = db.movies.find_one({"_id": show["movieId"]})
    assert movie is not None
    key = str(movie["tmdbId"]) if "tmdbId" in movie else movie["localKey"]
    assert show["_id"] == showtime_id(
        "cinepax-ocean-mall", key, show["startsAt"], show.get("hall"), show["format"]
    )
    assert show["status"] == "active" and show["missCount"] == 0
    assert show["expireAt"] - show["startsAt"] == datetime(2026, 1, 8) - datetime(2026, 1, 1)
    assert show["cinema"] == {"name": "Cinepax Ocean Mall", "city": "karachi"}
    assert show["movie"]["slug"] == movie["slug"] and show["seats"] == {"status": "unknown"}
    assert show["bookingUrl"].startswith("https://web.cinepax.com/pages/booking.html?")
    assert movie["poster"] is None and movie["nowShowing"] is True
    assert movie["lastShowingAt"] >= show["startsAt"]


def test_late_night_show_is_stored_on_its_utc_instant(db: DB) -> None:
    run_pipeline(db, ["cinepax-ocean-mall"])
    show = db.showtimes.find_one(
        {"cinemaId": "cinepax-ocean-mall", "movie.title": "Resident Evil", "hall": "GOLD-1"}
    )
    late = [
        d["startsAt"]
        for d in db.showtimes.find({"cinemaId": "cinepax-ocean-mall", "movieId": show["movieId"]})  # type: ignore[index]
    ]
    assert datetime(2026, 11, 27, 19, 15, tzinfo=UTC) in late  # 2026-11-28 00:15 PKT


def test_same_film_at_three_cinemas_is_one_movie(db: DB) -> None:
    run_pipeline(db, CINEPAX)
    belkis = list(db.movies.find({"title": "Belkis"}))
    assert len(belkis) == 1
    cinemas = db.showtimes.distinct("cinemaId", {"movieId": belkis[0]["_id"]})
    assert sorted(cinemas) == sorted(CINEPAX)


def test_disabled_or_removed_cinema_is_kept_disabled(db: DB) -> None:
    now = datetime(2026, 11, 25, tzinfo=UTC)
    db.cinemas.insert_one({"_id": "old-cinema", "name": "Old", "enabled": True})
    sync_cinemas(db, load_config().cinemas, now)
    old = db.cinemas.find_one({"_id": "old-cinema"})
    assert old is not None and old["enabled"] is False
    assert db.cinemas.count_documents({}) == len(load_config().cinemas) + 1  # + old-cinema


def test_matched_movie_is_never_downgraded(db: DB) -> None:
    run_pipeline(db, ["cinepax-ocean-mall"])
    (cinema, movies, shows, matches), now = rows("cinepax-ocean-mall")
    re_key = next(k for k in matches if k == "resident evil")
    matches[re_key] = MatchResult("provisional", re_key, local_key="F000003117", tmdb_failed=True)
    upsert_cinema(db, cinema, movies, shows, matches, now)
    movie = db.movies.find_one({"tmdbId": 1196970})
    assert movie is not None and movie["matchStatus"] == "matched"


# --- the 7-day TMDB refresh (§10.4 step 8, audit F-002) ------------------------------------


class FakeTmdb:
    """The refresh calls ``movie_details`` only; other titles search and find nothing."""

    def __init__(self, title: str = "Resident Evil: Requiem") -> None:
        self.title = title
        self.calls = 0

    def search_movie(self, title: str, year: int | None = None) -> list[Any]:
        return []  # the fixture's other titles: not found, as offline

    def movie_details(self, tmdb_id: int) -> TmdbMovie:
        self.calls += 1
        return TmdbMovie(
            tmdb_id=tmdb_id,
            title=self.title,
            original_title=self.title,
            overview="A synopsis from TMDB.",
            runtime_min=110,
            genres=("Horror",),
            release_date=None,
            poster_path=None,
            backdrop_path=None,
        )


def rerun(db: DB, tmdb: FakeTmdb, now: datetime, aliases: AliasTable = ALIASES) -> None:
    """One cinema's upsert with a matcher that can refresh, as a real run builds it."""
    (cinema, movies, shows, _), _ = rows("cinepax-ocean-mall")
    due = refresh_schedule(repo.tmdb_refresh_times(db), now)
    matcher = Matcher(tmdb, aliases, refresh_due=due)  # type: ignore[arg-type]
    matches = {m.title_key: matcher.match(m, cinema.id) for m in movies}
    upsert_cinema(db, cinema, movies, shows, matches, now)


def test_alias_matched_movies_are_refreshed_every_7_days(db: DB) -> None:
    run_pipeline(db, ["cinepax-ocean-mall"])  # no TMDB: matched by alias, cinema fields only
    stored = db.movies.find_one({"tmdbId": 1196970})
    assert stored is not None and "tmdbRefreshedAt" not in stored
    (_, _, _, _), now = rows("cinepax-ocean-mall")

    tmdb = FakeTmdb()
    rerun(db, tmdb, now)  # never refreshed: due
    stored = db.movies.find_one({"tmdbId": 1196970})
    assert stored is not None and tmdb.calls == 1
    assert stored["title"] == "Resident Evil: Requiem"
    assert stored["synopsis"] == "A synopsis from TMDB."
    refreshed_at = repo.tmdb_refresh_times(db)[1196970]
    assert refreshed_at is not None and abs(refreshed_at - now) < timedelta(seconds=1)

    rerun(db, tmdb, now + timedelta(days=6))  # fresh: the alias is enough
    assert tmdb.calls == 1
    rerun(db, tmdb, now + timedelta(days=7))  # due again
    assert tmdb.calls == 2

    # The purge (§11.3.5) removes the TMDB fields; the film shows again: they come back.
    db.movies.update_one(
        {"tmdbId": 1196970},
        {"$set": {"genres": []}, "$unset": {"synopsis": "", "tmdbRefreshedAt": ""}},
    )
    rerun(db, tmdb, now + timedelta(days=8))
    stored = db.movies.find_one({"tmdbId": 1196970})
    assert stored is not None and tmdb.calls == 3
    assert stored["synopsis"] == "A synopsis from TMDB." and stored["genres"] == ["horror"]


def test_a_corrected_alias_replaces_the_old_films_data(db: DB) -> None:
    run_pipeline(db, ["cinepax-ocean-mall"])
    (_, _, _, _), now = rows("cinepax-ocean-mall")
    rerun(db, FakeTmdb(), now)
    old_art = {"key": "movies/x/poster-1", "width": 780, "height": 1170}
    db.movies.update_one(
        {"tmdbId": 1196970}, {"$set": {"poster": old_art, "backdrop": {"key": "old"}}}
    )
    assert 1196970 not in repo.tmdb_ids_missing_art(db)
    # The owner corrects the alias to another film: no stored movie has that tmdbId yet.
    corrected = AliasTable(manual=[Alias("resident evil", "manual", tmdb_id=42)])
    tmdb = FakeTmdb("The Right Film")
    rerun(db, tmdb, now + timedelta(hours=1), corrected)
    assert tmdb.calls == 1
    stored = db.movies.find_one({"tmdbId": 42})
    assert stored is not None and stored["title"] == "The Right Film"
    # Not the old film's art: asked for again, daily until it has some.
    assert stored["poster"] is None and "backdrop" not in stored
    assert repo.tmdb_ids_missing_art(db) == {42}


# --- P2-02: seats from the listing ---------------------------------------------------------


def test_seats_follow_the_count_only_when_allowed(db: DB) -> None:
    (seated, movies, shows, matches), now = rows("cinepax-ocean-mall", seats_allowed=True)
    sync_cinemas(db, load_config().cinemas, now)
    # One zero observation, to exercise both states; every count in the fixture is above 0.
    shows = [dataclasses.replace(shows[0], seats_available=0), *shows[1:]]
    cinema = seated.model_copy(update={"seats_allowed": False})

    upsert_cinema(db, seated, movies, shows, matches, now)
    docs = {d["_id"]: d for d in db.showtimes.find({"cinemaId": "cinepax-ocean-mall"})}
    states = [d["seats"]["status"] for d in docs.values()]
    assert states.count("unknown") == 1 and states.count("available") == len(docs) - 1
    assert all(d["seats"]["asOf"] == now for d in docs.values())
    assert sorted(d["seats"]["available"] for d in docs.values()) == sorted(
        s.seats_available for s in shows
    )

    # Turned off again: every show back to unknown, and nothing but `seats` changes.
    upsert_cinema(db, cinema, movies, shows, matches, now)
    after = {d["_id"]: d for d in db.showtimes.find({"cinemaId": "cinepax-ocean-mall"})}
    assert {d["seats"]["status"] for d in after.values()} == {"unknown"}
    strip = lambda d: {k: v for k, v in d.items() if k != "seats"}  # noqa: E731
    assert {k: strip(v) for k, v in after.items()} == {k: strip(v) for k, v in docs.items()}
